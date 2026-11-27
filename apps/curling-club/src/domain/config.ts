export const RULES_CONFIG = {
  /** Scoring weights (Rule 2) */
  pointsWin: 1,
  pointsDraw: 0.5,
  pointsLoss: 0,
  pointsBye: 1,

  /** Elo rating parameters (Rule 3) */
  eloDivisor: 400,
  kFactorNew: 40,
  kFactorEstablished: 20,
  kFactorThresholdGames: 10,

  /** Upset threshold: actual score exceeds expected score by more than 0.30 */
  upsetDeltaThreshold: 0.3,

  /** Overdue threshold in hours for an unplayed/unreported board in the active round */
  overdueHours: 24,

  /** Rating bounds for new entrants */
  minRating: 600,
  maxRating: 2800,
  defaultRating: 1350,
} as const;
