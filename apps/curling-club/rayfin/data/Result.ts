import { date, entity, int, role, set, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', {
  policy: (claims, item) => claims.sub.eq(item.reporterSub),
})
export class Result {
  @uuid()
  id!: string;

  @uuid()
  pairingId!: string;

  @uuid()
  tournamentId!: string;

  @text({ min: 1, max: 120 })
  reporterSub!: string;

  @set('a', 'b', 'draw')
  outcome!: 'a' | 'b' | 'draw';

  @int({ optional: true })
  scoreA?: number;

  @int({ optional: true })
  scoreB?: number;

  @date()
  at!: Date;
}
