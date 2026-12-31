#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/3c2d87ad78195e3e246336ac6bfe2b61300448751a47bd1c81a7c25fcdb239a2/contract';
import endContract from '../../snapshots/3c2d87ad78195e3e246336ac6bfe2b61300448751a47bd1c81a7c25fcdb239a2/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/5d173a2c7f49b529243d11154e0cf515606d14f407db61d06256c47b96a4fe61/contract';
import startContract from '../../snapshots/5d173a2c7f49b529243d11154e0cf515606d14f407db61d06256c47b96a4fe61/contract.json' with { type: 'json' };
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
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'DayOfWeek',
        members: ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'],
      }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'PharmacyDocumentStatus',
        members: ['PENDING', 'APPROVED', 'REJECTED'],
      }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'PharmacyDocumentType',
        members: [
          'EXERCISE_AUTHORIZATION',
          'ONPC_ATTESTATION',
          'PROFESSIONAL_INSURANCE',
          'ONPC_RECEIPT',
          'OPENING_CONFORMITY',
          'RCCM_NIU',
        ],
      }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'PharmacyRole',
        members: ['OWNER', 'PHARMACIST', 'STAFF'],
      }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'PharmacyStatus',
        members: ['PENDING_VERIFICATION', 'ACTION_REQUIRED', 'ACTIVE', 'REJECTED', 'SUSPENDED'],
      }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'ScheduleType',
        members: ['REGULAR', 'GUARD'],
      }),
      this.createTable({
        schema: 'public',
        table: 'audit_logs',
        columns: [
          col('action', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('actorId', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('createdAt', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('entityId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('entityType', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('metadata', 'jsonb', { codecRef: { codecId: 'pg/jsonb@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'pharmacies',
        columns: [
          col('city', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('counterPhone', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('landmark', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('latitude', 'float8', { codecRef: { codecId: 'pg/float8@1' } }),
          col('longitude', 'float8', { codecRef: { codecId: 'pg/float8@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('neighborhood', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('onpcNumber', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('pharmacistName', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('status', '"PharmacyStatus"', {
            notNull: true,
            default: lit('PENDING_VERIFICATION'),
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'PharmacyStatus' } },
          }),
          col('updatedAt', 'timestamp(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'pharmacy_documents',
        columns: [
          col('createdAt', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('fileName', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('mimeType', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('pharmacyId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('sizeBytes', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('status', '"PharmacyDocumentStatus"', {
            notNull: true,
            default: lit('PENDING'),
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'PharmacyDocumentStatus' } },
          }),
          col('storageKey', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('type', '"PharmacyDocumentType"', {
            notNull: true,
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'PharmacyDocumentType' } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'pharmacy_members',
        columns: [
          col('createdAt', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('pharmacyId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('role', '"PharmacyRole"', {
            notNull: true,
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'PharmacyRole' } },
          }),
          col('userId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'pharmacy_schedules',
        columns: [
          col('closeTime', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('dayOfWeek', '"DayOfWeek"', {
            notNull: true,
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'DayOfWeek' } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('openTime', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('pharmacyId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('type', '"ScheduleType"', {
            notNull: true,
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'ScheduleType' } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createIndex({
        schema: 'public',
        table: 'audit_logs',
        index: 'audit_logs_actorId_idx',
        columns: ['actorId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'audit_logs',
        index: 'audit_logs_entityType_entityId_idx',
        columns: ['entityType', 'entityId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'pharmacies',
        index: 'pharmacies_city_neighborhood_idx',
        columns: ['city', 'neighborhood'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'pharmacies',
        index: 'pharmacies_onpcNumber_key',
        columns: ['onpcNumber'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'pharmacies',
        index: 'pharmacies_status_idx',
        columns: ['status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'pharmacy_documents',
        index: 'pharmacy_documents_pharmacyId_idx',
        columns: ['pharmacyId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'pharmacy_documents',
        index: 'pharmacy_documents_pharmacyId_type_key',
        columns: ['pharmacyId', 'type'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'pharmacy_members',
        index: 'pharmacy_members_pharmacyId_userId_key',
        columns: ['pharmacyId', 'userId'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'pharmacy_members',
        index: 'pharmacy_members_userId_idx',
        columns: ['userId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'pharmacy_schedules',
        index: 'pharmacy_schedules_pharmacyId_type_idx',
        columns: ['pharmacyId', 'type'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'audit_logs',
        foreignKey: {
          name: 'audit_logs_actorId_fkey',
          columns: ['actorId'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'setNull',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'pharmacy_documents',
        foreignKey: {
          name: 'pharmacy_documents_pharmacyId_fkey',
          columns: ['pharmacyId'],
          references: { schema: 'public', table: 'pharmacies', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'pharmacy_members',
        foreignKey: {
          name: 'pharmacy_members_pharmacyId_fkey',
          columns: ['pharmacyId'],
          references: { schema: 'public', table: 'pharmacies', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'pharmacy_members',
        foreignKey: {
          name: 'pharmacy_members_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'pharmacy_schedules',
        foreignKey: {
          name: 'pharmacy_schedules_pharmacyId_fkey',
          columns: ['pharmacyId'],
          references: { schema: 'public', table: 'pharmacies', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
