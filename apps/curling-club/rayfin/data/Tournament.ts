import { entity, int, role, set, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', {
  policy: (claims, item) => claims.sub.eq(item.organiserSub),
})
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.organiserSub),
  exclude: ['organiserSub'],
})
@role('authenticated', 'delete', {
  policy: (claims, item) => claims.sub.eq(item.organiserSub),
})
export class Tournament {
  @uuid()
  id!: string;

  @text({ min: 3, max: 60 })
  name!: string;

  @text({ min: 1, max: 30 })
  game!: string;

  @int()
  rounds!: number;

  @text({ min: 1, max: 120 })
  organiserSub!: string;

  @set('signup', 'running', 'finished')
  status!: 'signup' | 'running' | 'finished';
}
