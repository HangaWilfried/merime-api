#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/30ab431d18d54f595d4e2bd90a199066a6119ef90c1a12458ca54f913c5fbc76/contract';
import endContract from '../../snapshots/30ab431d18d54f595d4e2bd90a199066a6119ef90c1a12458ca54f913c5fbc76/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/909af2b3553070d4864ef70b043e9977067119db04092dc182682810ec0f0109/contract';
import startContract from '../../snapshots/909af2b3553070d4864ef70b043e9977067119db04092dc182682810ec0f0109/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  col,
  fn,
  lit,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'medicines',
        columns: [
          col('brandName', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('dci', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('dosage', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('form', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('laboratory', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('packaging', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('requiresPrescription', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('updatedAt', 'timestamp(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createIndex({
        schema: 'public',
        table: 'medicines',
        index: 'medicines_brandName_idx',
        columns: ['brandName'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'medicines',
        index: 'medicines_dci_idx',
        columns: ['dci'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'medicines',
        index: 'medicines_requiresPrescription_idx',
        columns: ['requiresPrescription'],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
