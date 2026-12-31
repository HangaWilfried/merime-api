#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/5d173a2c7f49b529243d11154e0cf515606d14f407db61d06256c47b96a4fe61/contract';
import endContract from '../../snapshots/5d173a2c7f49b529243d11154e0cf515606d14f407db61d06256c47b96a4fe61/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/5ec8ef684e29c97755ccb57249d49426e59f9739f959a79bfc84be9486d4b2e0/contract';
import startContract from '../../snapshots/5ec8ef684e29c97755ccb57249d49426e59f9739f959a79bfc84be9486d4b2e0/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'users',
        column: col('city', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'users',
        column: col('email', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'users',
        column: col('neighborhood', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
