import { boolean, date, entity, role, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', {
  policy: (claims, item) => claims.sub.eq(item.confirmerSub),
})
export class Confirm {
  @uuid()
  id!: string;

  @uuid()
  resultId!: string;

  @uuid()
  tournamentId!: string;

  @text({ min: 1, max: 120 })
  confirmerSub!: string;

  @boolean()
  agrees!: boolean;

  @date()
  at!: Date;
}
