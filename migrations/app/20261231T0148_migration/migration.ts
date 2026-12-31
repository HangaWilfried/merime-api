#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/30ab431d18d54f595d4e2bd90a199066a6119ef90c1a12458ca54f913c5fbc76/contract';
import startContract from '../../snapshots/30ab431d18d54f595d4e2bd90a199066a6119ef90c1a12458ca54f913c5fbc76/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/cadf7e46e2a276f980ebbb51478ea13b81df1a4bcdcf5d35ca56448c807da7c2/contract';
import endContract from '../../snapshots/cadf7e46e2a276f980ebbb51478ea13b81df1a4bcdcf5d35ca56448c807da7c2/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'medicines',
        column: col('isActive', 'bool', {
          notNull: true,
          default: lit(true),
          codecRef: { codecId: 'pg/bool@1' },
        }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
