import { entity, int, role, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', {
  policy: (claims, item) => claims.sub.eq(item.organiserSub),
})
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.organiserSub),
  exclude: ['organiserSub', 'tournamentId'],
})
@role('authenticated', 'delete', {
  policy: (claims, item) => claims.sub.eq(item.organiserSub),
})
export class Pairing {
  @uuid()
  id!: string;

  @uuid()
  tournamentId!: string;

  @text({ min: 1, max: 120 })
  organiserSub!: string;

  @int()
  round!: number;

  @int()
  board!: number;

  @text({ min: 1, max: 120 })
  sideASub!: string;

  @text({ max: 120, optional: true })
  sideBSub?: string;

  @text({ max: 200, optional: true })
  reason?: string;
}
