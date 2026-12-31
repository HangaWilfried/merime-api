#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/3c2d87ad78195e3e246336ac6bfe2b61300448751a47bd1c81a7c25fcdb239a2/contract';
import startContract from '../../snapshots/3c2d87ad78195e3e246336ac6bfe2b61300448751a47bd1c81a7c25fcdb239a2/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/909af2b3553070d4864ef70b043e9977067119db04092dc182682810ec0f0109/contract';
import endContract from '../../snapshots/909af2b3553070d4864ef70b043e9977067119db04092dc182682810ec0f0109/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'users',
        column: col('avatarStorageKey', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
