import { boolean, entity, int, role, text, uuid } from '@microsoft/rayfin-core';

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
export class Entrant {
  @uuid()
  id!: string;

  @uuid()
  tournamentId!: string;

  @text({ min: 1, max: 120 })
  organiserSub!: string;

  @text({ min: 1, max: 120 })
  personSub!: string;

  @text({ min: 1, max: 100 })
  personName!: string;

  @int()
  startRating!: number;

  @boolean()
  withdrawn!: boolean;
}
