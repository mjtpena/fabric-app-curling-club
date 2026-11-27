import { useMemo } from 'react';
import { useReducedMotion, useThemeColors } from '@x10/shared/ui';

import type { ResolvedPairing, StandingRow, TournamentState } from '../domain/rules';
import { boardLetter } from '../domain/rules';

export type HouseLens = 'rating' | 'points' | 'buchholz' | 'ghosts' | 'upsets';
export type HouseRole = 'player' | 'organiser';

interface HouseStageProps {
  state: TournamentState;
  lens: HouseLens;
  role: HouseRole;
  actorSub: string;
  focusSub: string | null;
  focusPairingId: string | null;
  onSelectPlayer: (sub: string | null) => void;
  onSelectPairing: (pairingId: string | null) => void;
}

// Deterministic muted winter handle colours (no red+green pairing)
const HANDLE_COLORS = [
  '#3b6998', // slate cobalt
  '#9e4b4b', // muted curling crimson
  '#b57d32', // warm brass
  '#5d6d7e', // pewter blue
  '#7a527a', // winter plum
  '#457b8c', // fjord blue
  '#8c5a3c', // cedar bronze
];

function hashSub(sub: string): number {
  let h = 2166136261;
  for (let i = 0; i < sub.length; i++) {
    h ^= sub.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function stoneCoords(rankIndex: number, total: number, cx: number, cy: number, maxR: number, seedAngle: number): { x: number; y: number } {
  if (rankIndex === 0) return { x: cx, y: cy };
  const t = rankIndex / Math.max(1, total - 1);
  // Keep #2..#N distributed cleanly from 4-foot ring out to 12-foot ring
  const r = 42 + t * (maxR - 42);
  const goldenAngle = 2.399963229728653;
  const angle = seedAngle + rankIndex * goldenAngle;
  return {
    x: cx + Math.cos(angle) * r,
    y: cy + Math.sin(angle) * r,
  };
}

export function HouseStage({
  state,
  lens,
  role,
  actorSub,
  focusSub,
  focusPairingId,
  onSelectPlayer,
  onSelectPairing,
}: HouseStageProps) {
  const reducedMotion = useReducedMotion();
  const colors = useThemeColors();
  const isDark = colors.dark;

  const activeRows = useMemo(() => state.standings.filter((s) => !s.entrant.withdrawn), [state.standings]);

  // Order stones by the active lens
  const ordered = useMemo(() => {
    const list = [...activeRows];
    if (lens === 'rating' || lens === 'ghosts') {
      list.sort((a, b) => b.rating - a.rating || a.entrant.personSub.localeCompare(b.entrant.personSub));
    } else if (lens === 'points') {
      list.sort((a, b) => b.points - a.points || b.buchholzCut1 - a.buchholzCut1 || b.rating - a.rating);
    } else if (lens === 'buchholz') {
      list.sort((a, b) => b.buchholzCut1 - a.buchholzCut1 || b.sonnebornBerger - a.sonnebornBerger || b.points - a.points);
    } else if (lens === 'upsets') {
      list.sort((a, b) => b.upsetCount - a.upsetCount || b.ratingDelta - a.ratingDelta || b.rating - a.rating);
    }
    return list;
  }, [activeRows, lens]);

  const cx = 360;
  const cy = 270;
  const maxR = 192;

  const positions = useMemo(() => {
    const map = new Map<string, { x: number; y: number; idx: number; row: StandingRow }>();
    ordered.forEach((row, idx) => {
      const pos = stoneCoords(idx, ordered.length, cx, cy, maxR, -Math.PI / 2);
      map.set(row.entrant.personSub, { ...pos, idx, row });
    });
    return map;
  }, [ordered]);

  const currentRoundPairings = useMemo(
    () =>
      state.resolvedPairings
        .filter((rp) => rp.pairing.round === state.currentRound)
        .sort((a, b) => a.pairing.board - b.pairing.board),
    [state.resolvedPairings, state.currentRound],
  );

  const focusedPairing: ResolvedPairing | null = useMemo(() => {
    if (focusPairingId) {
      return state.resolvedPairings.find((rp) => rp.pairing.id === focusPairingId) ?? null;
    }
    if (focusSub) {
      return (
        currentRoundPairings.find(
          (rp) => rp.pairing.sideASub === focusSub || rp.pairing.sideBSub === focusSub,
        ) ?? null
      );
    }
    return null;
  }, [focusPairingId, focusSub, state.resolvedPairings, currentRoundPairings]);

  // Palette tuned for both daylight ice and evening rink
  const iceBg = isDark ? '#0f1722' : '#edf2f7';
  const iceSheen = isDark ? '#182434' : '#f8fafc';
  const ring12Fill = isDark ? 'rgba(71, 108, 155, 0.28)' : 'rgba(71, 108, 155, 0.16)';
  const ring12Stroke = isDark ? 'rgba(130, 168, 214, 0.45)' : 'rgba(56, 89, 130, 0.38)';
  const ring8Fill = isDark ? 'rgba(15, 23, 34, 0.86)' : 'rgba(248, 250, 252, 0.92)';
  const ring4Fill = isDark ? 'rgba(158, 75, 75, 0.30)' : 'rgba(158, 75, 75, 0.17)';
  const ring4Stroke = isDark ? 'rgba(206, 118, 118, 0.48)' : 'rgba(148, 66, 66, 0.36)';
  const buttonFill = isDark ? '#e2e8f0' : '#ffffff';
  const lineStroke = isDark ? 'rgba(148, 163, 184, 0.24)' : 'rgba(71, 85, 105, 0.22)';
  const hogStroke = isDark ? 'rgba(180, 92, 92, 0.38)' : 'rgba(158, 75, 75, 0.34)';
  const textPrimary = isDark ? '#e2e8f0' : '#1e293b';
  const textMuted = isDark ? '#94a3b8' : '#64748b';
  const graniteRim = isDark ? '#cbd5e1' : '#475569';
  const graniteBody = isDark ? '#334155' : '#e2e8f0';
  const chalkStroke = isDark ? '#f8fafc' : '#334155';

  const transitionStyle = reducedMotion
    ? undefined
    : { transition: 'transform 520ms cubic-bezier(0.22, 1, 0.36, 1), opacity 240ms ease' };

  return (
    <div
      className="relative flex h-full w-full items-center justify-center overflow-hidden select-none w-[calc(100%-var(--side-w,0px))]"
      data-testid="house-stage"
    >
      <svg
        viewBox="0 0 720 600"
        className="h-full max-h-[82vh] w-full max-w-[820px]"
        role="img"
        aria-label={`Curling house showing ${activeRows.length} active players ranked by ${lens}`}
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            onSelectPlayer(null);
            onSelectPairing(null);
          }
        }}
      >
        <defs>
          {/* Fine ice pebble texture */}
          <pattern id="ice-pebble" width="18" height="18" patternUnits="userSpaceOnUse">
            <circle cx="4" cy="5" r="0.9" fill={isDark ? '#94a3b8' : '#64748b'} opacity={isDark ? 0.12 : 0.14} />
            <circle cx="13" cy="11" r="0.7" fill={isDark ? '#cbd5e1' : '#94a3b8'} opacity={isDark ? 0.1 : 0.16} />
            <circle cx="9" cy="16" r="0.6" fill={isDark ? '#e2e8f0' : '#ffffff'} opacity={0.18} />
          </pattern>

          <radialGradient id="ice-radial" cx="50%" cy="45%" r="55%">
            <stop offset="0%" stopColor={iceSheen} />
            <stop offset="100%" stopColor={iceBg} />
          </radialGradient>

          <filter id="stone-shadow" x="-25%" y="-25%" width="150%" height="150%">
            <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#000000" floodOpacity={isDark ? 0.45 : 0.22} />
          </filter>
        </defs>

        {/* Sheet base */}
        <rect x="44" y="24" width="632" height="552" rx="22" fill="url(#ice-radial)" stroke={lineStroke} strokeWidth="1.5" />
        <rect x="44" y="24" width="632" height="552" rx="22" fill="url(#ice-pebble)" />

        {/* Back line & Hog line */}
        <line x1="64" y1="74" x2="656" y2="74" stroke={lineStroke} strokeWidth="1.2" strokeDasharray="4 4" />
        <text x="646" y="68" textAnchor="end" fill={textMuted} fontSize="10" fontFamily="monospace">
          BACK LINE
        </text>

        <line x1="64" y1="484" x2="656" y2="484" stroke={hogStroke} strokeWidth="2.5" />
        <text x="646" y="478" textAnchor="end" fill={textMuted} fontSize="10" fontFamily="monospace">
          HOG LINE
        </text>

        {/* Centre line & Tee line */}
        <line x1={cx} y1="24" x2={cx} y2="510" stroke={lineStroke} strokeWidth="1.2" />
        <line x1="64" y1={cy} x2="656" y2={cy} stroke={lineStroke} strokeWidth="1.2" />

        {/* Concentric House Rings: 12ft, 8ft, 4ft, Button */}
        <circle cx={cx} cy={cy} r="196" fill={ring12Fill} stroke={ring12Stroke} strokeWidth="1.5" />
        <circle cx={cx} cy={cy} r="136" fill={ring8Fill} stroke={lineStroke} strokeWidth="1.2" />
        <circle cx={cx} cy={cy} r="76" fill={ring4Fill} stroke={ring4Stroke} strokeWidth="1.5" />
        <circle cx={cx} cy={cy} r="18" fill={buttonFill} stroke={ring12Stroke} strokeWidth="1.5" />

        {/* Ring labels */}
        <text x={cx + 196} y={cy - 6} textAnchor="end" fill={textMuted} fontSize="9.5" fontFamily="monospace">
          12 FT
        </text>
        <text x={cx + 136} y={cy - 6} textAnchor="end" fill={textMuted} fontSize="9.5" fontFamily="monospace">
          8 FT
        </text>
        <text x={cx + 76} y={cy - 6} textAnchor="end" fill={textMuted} fontSize="9.5" fontFamily="monospace">
          4 FT
        </text>

        {/* Round-by-round ghost trails (in ghosts lens) */}
        {lens === 'ghosts' &&
          ordered.map((row) => {
            const cur = positions.get(row.entrant.personSub);
            if (!cur) return null;
            const r1Rank = row.roundRanks[1];
            if (!r1Rank) return null;
            const prev = stoneCoords(
              Math.min(r1Rank - 1, ordered.length - 1),
              ordered.length,
              cx,
              cy,
              maxR,
              -Math.PI / 2,
            );
            return (
              <g key={`ghost-${row.entrant.personSub}`} opacity={0.55}>
                <line
                  x1={prev.x}
                  y1={prev.y}
                  x2={cur.x}
                  y2={cur.y}
                  stroke={ring12Stroke}
                  strokeWidth="1.5"
                  strokeDasharray="3 3"
                />
                <circle cx={prev.x} cy={prev.y} r="11" fill="none" stroke={ring12Stroke} strokeWidth="1.2" strokeDasharray="2 2" />
              </g>
            );
          })}

        {/* Current round pairing lines */}
        {currentRoundPairings.map((rp) => {
          if (!rp.pairing.sideBSub) return null;
          const posA = positions.get(rp.pairing.sideASub);
          const posB = positions.get(rp.pairing.sideBSub);
          if (!posA || !posB) return null;
          const isFocused = focusedPairing?.pairing.id === rp.pairing.id;
          const isMyPairing =
            role === 'player' && (rp.pairing.sideASub === actorSub || rp.pairing.sideBSub === actorSub);
          const isOverdue = role === 'organiser' && (rp.status === 'open' || rp.status === 'disputed');
          const highlight = isFocused || isMyPairing || isOverdue;
          return (
            <g key={`pair-line-${rp.pairing.id}`}>
              <line
                x1={posA.x}
                y1={posA.y}
                x2={posB.x}
                y2={posB.y}
                stroke={
                  isFocused
                    ? '#3b6998'
                    : rp.status === 'pending'
                      ? '#b57d32'
                      : rp.status === 'disputed'
                        ? '#9e4b4b'
                        : lineStroke
                }
                strokeWidth={highlight ? 2.2 : 1.1}
                strokeDasharray={rp.status === 'confirmed' ? undefined : '5 4'}
                opacity={highlight ? 0.92 : 0.45}
              />
            </g>
          );
        })}

        {/* Granite stones */}
        {ordered.map((row, idx) => {
          const pos = positions.get(row.entrant.personSub)!;
          const sub = row.entrant.personSub;
          const handleColor = HANDLE_COLORS[hashSub(sub) % HANDLE_COLORS.length];
          const isFocused =
            focusSub === sub ||
            (focusedPairing != null &&
              (focusedPairing.pairing.sideASub === sub || focusedPairing.pairing.sideBSub === sub));
          const isMe = role === 'player' && sub === actorSub;
          const hasUpset = row.upsetCount > 0;
          const dim =
            (focusSub != null || focusPairingId != null) && !isFocused
              ? 0.35
              : lens === 'upsets' && !hasUpset
                ? 0.42
                : 1;

          const metricText =
            lens === 'rating' || lens === 'ghosts'
              ? `${Math.round(row.rating)}`
              : lens === 'points'
                ? `${row.points.toFixed(1)}pt`
                : lens === 'buchholz'
                  ? `BH ${row.buchholzCut1.toFixed(1)}`
                  : hasUpset
                    ? `${row.upsetCount}× upset`
                    : `${Math.round(row.rating)}`;

          return (
            <g
              key={sub}
              data-testid={`stone-${sub}`}
              style={{
                transform: `translate(${pos.x}px, ${pos.y}px)`,
                opacity: dim,
                cursor: 'pointer',
                ...transitionStyle,
              }}
              onClick={(e) => {
                e.stopPropagation();
                onSelectPlayer(focusSub === sub ? null : sub);
              }}
              role="button"
              tabIndex={0}
              aria-label={`${row.entrant.personName}, rank ${idx + 1}, ${row.points.toFixed(1)} points, rating ${Math.round(row.rating)}`}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectPlayer(focusSub === sub ? null : sub);
                }
              }}
            >
              {/* Chalk mark for upsets */}
              {hasUpset && (
                <g opacity={lens === 'upsets' ? 0.95 : 0.6}>
                  <path
                    d="M -22 -14 L -15 -7 M -15 -14 L -22 -7"
                    stroke={chalkStroke}
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </g>
              )}

              {/* Focus / Player ring */}
              {(isFocused || isMe) && (
                <circle
                  cx={0}
                  cy={0}
                  r={22}
                  fill="none"
                  stroke={isMe ? '#b57d32' : '#3b6998'}
                  strokeWidth="2.5"
                  strokeDasharray={isMe && !isFocused ? '4 2' : undefined}
                />
              )}

              {/* Granite stone body */}
              <circle
                cx={0}
                cy={0}
                r={17}
                fill={graniteBody}
                stroke={graniteRim}
                strokeWidth="2"
                filter="url(#stone-shadow)"
              />
              {/* Inner striking band */}
              <circle cx={0} cy={0} r={12.5} fill="none" stroke={handleColor} strokeWidth="2.2" opacity={0.85} />
              {/* Coloured handle */}
              <rect x={-5} y={-10} width={10} height={6} rx={3} fill={handleColor} />
              {/* Player initials */}
              <text
                x={0}
                y={5}
                textAnchor="middle"
                fill={textPrimary}
                fontSize="8.5"
                fontWeight="700"
                fontFamily="system-ui, sans-serif"
              >
                {initials(row.entrant.personName)}
              </text>

              {/* Compact label pill below stone */}
              <text
                x={0}
                y={28}
                textAnchor="middle"
                fill={textPrimary}
                fontSize="9.5"
                fontWeight={isFocused || idx === 0 ? '700' : '500'}
                fontFamily="system-ui, sans-serif"
              >
                {row.entrant.personName.split(' ')[0]} · {metricText}
              </text>
            </g>
          );
        })}

        {/* Board chips (A-F + BYE) at the foot of the sheet */}
        <g transform="translate(72, 514)">
          <text x="0" y="10" fill={textMuted} fontSize="10" fontFamily="monospace">
            ROUND {state.currentRound} BOARDS
          </text>
          {currentRoundPairings.map((rp, idx) => {
            const x = idx * 84;
            const isSelected = focusedPairing?.pairing.id === rp.pairing.id;
            const label = rp.pairing.sideBSub ? `Board ${boardLetter(rp.pairing.board)}` : 'Bye';
            const dotColor =
              rp.status === 'confirmed'
                ? '#3b6998'
                : rp.status === 'pending'
                  ? '#b57d32'
                  : rp.status === 'disputed'
                    ? '#9e4b4b'
                    : rp.status === 'bye'
                      ? '#64748b'
                      : textMuted;
            return (
              <g
                key={rp.pairing.id}
                transform={`translate(${x}, 18)`}
                style={{ cursor: 'pointer' }}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectPairing(isSelected ? null : rp.pairing.id);
                }}
                role="button"
                tabIndex={0}
                aria-label={`${label} (${rp.status})`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectPairing(isSelected ? null : rp.pairing.id);
                  }
                }}
              >
                <rect
                  x={0}
                  y={0}
                  width={76}
                  height={28}
                  rx={8}
                  fill={isSelected ? (isDark ? '#1e293b' : '#dce6f2') : isDark ? '#141e2c' : '#ffffff'}
                  stroke={isSelected ? '#3b6998' : lineStroke}
                  strokeWidth={isSelected ? 1.8 : 1}
                />
                <circle cx={12} cy={14} r={3.5} fill={dotColor} />
                <text
                  x={22}
                  y={17.5}
                  fill={textPrimary}
                  fontSize="10.5"
                  fontWeight="600"
                  fontFamily="monospace"
                >
                  {label}
                </text>
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
}
