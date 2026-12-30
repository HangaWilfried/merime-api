#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/5ec8ef684e29c97755ccb57249d49426e59f9739f959a79bfc84be9486d4b2e0/contract';
import endContract from '../../snapshots/5ec8ef684e29c97755ccb57249d49426e59f9739f959a79bfc84be9486d4b2e0/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/94c070fa3387eed51153c87398c1d3b47c713e17f346f2e8e7c21d2c76b63360/contract';
import startContract from '../../snapshots/94c070fa3387eed51153c87398c1d3b47c713e17f346f2e8e7c21d2c76b63360/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'PlatformRole',
        members: ['USER', 'ADMIN'],
      }),
      this.addColumn({
        schema: 'public',
        table: 'users',
        column: col('platformRole', '"PlatformRole"', {
          notNull: true,
          default: lit('USER'),
          codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'PlatformRole' } },
        }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
