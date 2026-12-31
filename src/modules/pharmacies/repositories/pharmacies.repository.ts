import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service.js';
import type {
  DayOfWeekValue,
  PharmacyDocumentTypeValue,
  ScheduleTypeValue,
} from '../dto/create-pharmacy.dto.js';
import type {
  PharmacyDocumentStatusValue,
  PharmacyRoleValue,
  PharmacyStatusValue,
} from '../dto/pharmacy-response.dto.js';
import type { CreatedPharmacyRecord } from '../mappers/pharmacy.mapper.js';

export interface CreatePharmacyScheduleInput {
  type: ScheduleTypeValue;
  dayOfWeek: DayOfWeekValue;
  openTime: string;
  closeTime: string;
}

export interface CreatePharmacyDocumentInput {
  type: PharmacyDocumentTypeValue;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  storageKey: string;
}

export interface CreatePharmacyInput {
  ownerUserId: string;
  name: string;
  city: string;
  neighborhood: string;
  counterPhone: string;
  landmark: string;
  latitude: number | null;
  longitude: number | null;
  pharmacistName: string;
  onpcNumber: string;
  schedules: CreatePharmacyScheduleInput[];
  documents: CreatePharmacyDocumentInput[];
}

export interface UserPharmacySummary {
  id: string;
  name: string;
  city: string;
  neighborhood: string;
  status: PharmacyStatusValue;
  role: PharmacyRoleValue;
}

export interface PendingPharmacySummary {
  id: string;
  name: string;
  city: string;
  neighborhood: string;
  counterPhone: string;
  status: PharmacyStatusValue;
  createdAt: Date;
}

export interface PharmacyDossierRecord {
  id: string;
  name: string;
  city: string;
  neighborhood: string;
  counterPhone: string;
  landmark: string;
  latitude: number | null;
  longitude: number | null;
  pharmacistName: string;
  onpcNumber: string;
  status: PharmacyStatusValue;
  createdAt: Date;
  documents: Array<{
    id: string;
    type: PharmacyDocumentTypeValue;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    storageKey: string;
    status: PharmacyDocumentStatusValue;
  }>;
}

export interface UpdatePharmacyVerificationInput {
  pharmacyId: string;
  adminUserId: string;
  nextStatus: PharmacyStatusValue;
  auditAction: string;
  auditMetadata?: Record<string, string | null>;
}

export type UpdatePharmacyVerificationResult =
  | { kind: 'ok'; id: string; status: PharmacyStatusValue }
  | { kind: 'not-found' }
  | { kind: 'invalid-status' };

export interface AdminPharmacyStats {
  pendingCount: number;
  activeCount: number;
  suspendedCount: number;
  recentPending: Array<{
    id: string;
    name: string;
    city: string;
    neighborhood: string;
    status: PharmacyStatusValue;
    createdAt: Date;
  }>;
}

export interface AdminPharmaciesFilter {
  search?: string;
  status?: PharmacyStatusValue;
  city?: string;
  neighborhood?: string;
}

export interface AdminPharmaciesResult {
  items: PendingPharmacySummary[];
  cities: string[];
  neighborhoods: string[];
}

export interface AdminPharmacyDetailRecord {
  id: string;
  name: string;
  city: string;
  neighborhood: string;
  landmark: string;
  counterPhone: string;
  pharmacistName: string;
  onpcNumber: string;
  status: PharmacyStatusValue;
  createdAt: Date;
  membersCount: number;
  verifiedAt: Date | null;
  suspendedAt: Date | null;
  suspensionReasonCode: string | null;
  suspensionCustomReason: string | null;
  documents: Array<{
    id: string;
    type: PharmacyDocumentTypeValue;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    status: PharmacyDocumentStatusValue;
  }>;
}

export interface PharmacyMembershipRecord {
  pharmacyId: string;
  pharmacyStatus: PharmacyStatusValue;
  role: PharmacyRoleValue;
}

export interface PharmacyWorkspaceRecord {
  pharmacy: UserPharmacySummary;
  schedules: Array<{
    type: ScheduleTypeValue;
    dayOfWeek: DayOfWeekValue;
    openTime: string;
    closeTime: string;
  }>;
  membersCount: number;
}

export interface PharmacyDossierViewRecord {
  id: string;
  name: string;
  city: string;
  neighborhood: string;
  pharmacistName: string;
  onpcNumber: string;
  status: PharmacyStatusValue;
  createdAt: Date;
  verifiedAt: Date | null;
  actionRequiredMessage: string | null;
  documents: Array<{
    id: string;
    type: PharmacyDocumentTypeValue;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    status: PharmacyDocumentStatusValue;
  }>;
}

export interface PharmaciesRepository {
  createPharmacy(input: CreatePharmacyInput): Promise<CreatedPharmacyRecord>;
  findPharmaciesByUserId(userId: string): Promise<UserPharmacySummary[]>;
  findPharmacyMembership(
    pharmacyId: string,
    userId: string,
  ): Promise<PharmacyMembershipRecord | null>;
  findPharmacyWorkspaceById(
    pharmacyId: string,
    userId: string,
  ): Promise<PharmacyWorkspaceRecord | null>;
  findPharmacyDossierViewById(
    pharmacyId: string,
  ): Promise<PharmacyDossierViewRecord | null>;
  upsertPharmacyDocument(input: {
    pharmacyId: string;
    actorUserId: string;
    document: CreatePharmacyDocumentInput;
  }): Promise<{
    dossier: PharmacyDossierViewRecord;
    previousStorageKey: string | null;
  } | null>;
  reviewPharmacyDocument(input: {
    pharmacyId: string;
    documentId: string;
    adminUserId: string;
    status: 'APPROVED' | 'REJECTED';
    reason?: string;
  }): Promise<
    | { kind: 'ok'; id: string; status: PharmacyDocumentStatusValue }
    | { kind: 'not-found' }
  >;
  findPharmacySchedules(
    pharmacyId: string,
  ): Promise<Array<CreatePharmacyScheduleInput & { id: string }>>;
  replacePharmacySchedules(input: {
    pharmacyId: string;
    actorUserId: string;
    schedules: CreatePharmacyScheduleInput[];
  }): Promise<Array<CreatePharmacyScheduleInput & { id: string }>>;
  findPharmacyTeam(
    pharmacyId: string,
    currentUserId: string,
  ): Promise<{
    pharmacyName: string;
    currentUserRole: PharmacyRoleValue;
    members: Array<{
      id: string;
      userId: string;
      name: string;
      phone: string;
      role: PharmacyRoleValue;
      isCurrentUser: boolean;
      createdAt: Date;
    }>;
  } | null>;
  addPharmacyMember(input: {
    pharmacyId: string;
    actorUserId: string;
    phone: string;
    role: PharmacyRoleValue;
  }): Promise<
    | { kind: 'ok'; memberId: string }
    | { kind: 'user-not-found' }
    | { kind: 'already-member' }
  >;
  updatePharmacyMemberRole(input: {
    pharmacyId: string;
    memberId: string;
    actorUserId: string;
    role: PharmacyRoleValue;
  }): Promise<
    | { kind: 'ok' }
    | { kind: 'not-found' }
    | { kind: 'owner-protected' }
  >;
  removePharmacyMember(input: {
    pharmacyId: string;
    memberId: string;
    actorUserId: string;
  }): Promise<
    | { kind: 'ok' }
    | { kind: 'not-found' }
    | { kind: 'owner-protected' }
  >;
  findAdminPharmacyStats(): Promise<AdminPharmacyStats>;
  findPendingPharmacies(): Promise<PendingPharmacySummary[]>;
  findAdminPharmacies(
    filter: AdminPharmaciesFilter,
  ): Promise<AdminPharmaciesResult>;
  findPharmacyDossierById(id: string): Promise<PharmacyDossierRecord | null>;
  findAdminPharmacyDetailById(
    id: string,
  ): Promise<AdminPharmacyDetailRecord | null>;
  updatePharmacyVerificationStatus(
    input: UpdatePharmacyVerificationInput,
  ): Promise<UpdatePharmacyVerificationResult>;
  updateAdminPharmacySuspension(input: {
    pharmacyId: string;
    adminUserId: string;
    nextStatus: 'ACTIVE' | 'SUSPENDED';
    auditAction: 'PHARMACY_SUSPENDED' | 'PHARMACY_REACTIVATED';
    auditMetadata?: Record<string, string | null>;
  }): Promise<UpdatePharmacyVerificationResult>;
}

export const PHARMACIES_REPOSITORY = Symbol('PHARMACIES_REPOSITORY');

@Injectable()
export class PrismaPharmaciesRepository implements PharmaciesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async createPharmacy(
    input: CreatePharmacyInput,
  ): Promise<CreatedPharmacyRecord> {
    return this.prisma.db.transaction(async (tx) => {
      const pharmacy = await tx.orm.public.Pharmacy.create({
        name: input.name,
        city: input.city,
        neighborhood: input.neighborhood,
        counterPhone: input.counterPhone,
        landmark: input.landmark,
        latitude: input.latitude,
        longitude: input.longitude,
        pharmacistName: input.pharmacistName,
        onpcNumber: input.onpcNumber,
        status: 'PENDING_VERIFICATION',
      });

      const member = await tx.orm.public.PharmacyMember.create({
        pharmacyId: pharmacy.id,
        userId: input.ownerUserId,
        role: 'OWNER',
      });

      const schedules: CreatedPharmacyRecord['schedules'] = [];
      for (const schedule of input.schedules) {
        const createdSchedule = await tx.orm.public.PharmacySchedule.create({
          pharmacyId: pharmacy.id,
          type: schedule.type,
          dayOfWeek: schedule.dayOfWeek,
          openTime: schedule.openTime,
          closeTime: schedule.closeTime,
        });
        schedules.push({
          id: createdSchedule.id,
          type: createdSchedule.type as ScheduleTypeValue,
          dayOfWeek: createdSchedule.dayOfWeek as DayOfWeekValue,
          openTime: createdSchedule.openTime,
          closeTime: createdSchedule.closeTime,
        });
      }

      const documents: CreatedPharmacyRecord['documents'] = [];
      for (const document of input.documents) {
        const createdDocument = await tx.orm.public.PharmacyDocument.create({
          pharmacyId: pharmacy.id,
          type: document.type,
          fileName: document.fileName,
          mimeType: document.mimeType,
          sizeBytes: document.sizeBytes,
          storageKey: document.storageKey,
          status: 'PENDING',
        });
        documents.push({
          id: createdDocument.id,
          type: createdDocument.type as PharmacyDocumentTypeValue,
          fileName: createdDocument.fileName,
          mimeType: createdDocument.mimeType,
          sizeBytes: createdDocument.sizeBytes,
          status: createdDocument.status as PharmacyDocumentStatusValue,
        });
      }

      await tx.orm.public.AuditLog.create({
        actorId: input.ownerUserId,
        action: 'PHARMACY_SUBMITTED',
        entityType: 'Pharmacy',
        entityId: pharmacy.id,
        metadata: {
          status: pharmacy.status,
          documentTypes: input.documents.map((doc) => doc.type),
        },
      });

      return {
        id: pharmacy.id,
        name: pharmacy.name,
        city: pharmacy.city,
        neighborhood: pharmacy.neighborhood,
        counterPhone: pharmacy.counterPhone,
        landmark: pharmacy.landmark,
        latitude: pharmacy.latitude,
        longitude: pharmacy.longitude,
        pharmacistName: pharmacy.pharmacistName,
        onpcNumber: pharmacy.onpcNumber,
        status: pharmacy.status as PharmacyStatusValue,
        memberRole: member.role as PharmacyRoleValue,
        createdAt: pharmacy.createdAt,
        schedules,
        documents,
      };
    });
  }

  async findPharmaciesByUserId(userId: string): Promise<UserPharmacySummary[]> {
    const memberships = await this.prisma.db.orm.public.PharmacyMember.where({
      userId,
    })
      .include('pharmacy')
      .all();

    return memberships.map((membership) => ({
      id: membership.pharmacy.id,
      name: membership.pharmacy.name,
      city: membership.pharmacy.city,
      neighborhood: membership.pharmacy.neighborhood,
      status: membership.pharmacy.status as PharmacyStatusValue,
      role: membership.role as PharmacyRoleValue,
    }));
  }

  async findAdminPharmacyStats(): Promise<AdminPharmacyStats> {
    const [pendingAgg, activeAgg, suspendedAgg, recentPending] =
      await Promise.all([
        this.prisma.db.orm.public.Pharmacy.where({
          status: 'PENDING_VERIFICATION',
        }).aggregate((agg) => ({ count: agg.count() })),
        this.prisma.db.orm.public.Pharmacy.where({
          status: 'ACTIVE',
        }).aggregate((agg) => ({ count: agg.count() })),
        this.prisma.db.orm.public.Pharmacy.where({
          status: 'SUSPENDED',
        }).aggregate((agg) => ({ count: agg.count() })),
        this.prisma.db.orm.public.Pharmacy.where({
          status: 'PENDING_VERIFICATION',
        })
          .orderBy((p) => p.createdAt.desc())
          .limit(5)
          .all(),
      ]);

    return {
      pendingCount: pendingAgg.count,
      activeCount: activeAgg.count,
      suspendedCount: suspendedAgg.count,
      recentPending: recentPending.map((pharmacy) => ({
        id: pharmacy.id,
        name: pharmacy.name,
        city: pharmacy.city,
        neighborhood: pharmacy.neighborhood,
        status: pharmacy.status as PharmacyStatusValue,
        createdAt: pharmacy.createdAt,
      })),
    };
  }

  async findPendingPharmacies(): Promise<PendingPharmacySummary[]> {
    const pharmacies = await this.prisma.db.orm.public.Pharmacy.where((p) =>
      p.status.in(['PENDING_VERIFICATION', 'ACTION_REQUIRED']),
    )
      .orderBy((p) => p.createdAt.desc())
      .all();

    return pharmacies.map((pharmacy) => ({
      id: pharmacy.id,
      name: pharmacy.name,
      city: pharmacy.city,
      neighborhood: pharmacy.neighborhood,
      counterPhone: pharmacy.counterPhone,
      status: pharmacy.status as PharmacyStatusValue,
      createdAt: pharmacy.createdAt,
    }));
  }

  async findAdminPharmacies(
    filter: AdminPharmaciesFilter,
  ): Promise<AdminPharmaciesResult> {
    const allPharmacies = await this.prisma.db.orm.public.Pharmacy.where((p) =>
      p.status.in(['ACTIVE', 'SUSPENDED']),
    )
      .orderBy((p) => p.createdAt.desc())
      .all();

    const cities = Array.from(new Set(allPharmacies.map((p) => p.city))).sort();
    const neighborhoods = Array.from(
      new Set(
        allPharmacies
          .filter((p) => !filter.city || p.city === filter.city)
          .map((p) => p.neighborhood),
      ),
    ).sort();

    const normalizedSearch = filter.search?.trim().toLowerCase() ?? '';

    const filtered = allPharmacies.filter((pharmacy) => {
      if (filter.status && pharmacy.status !== filter.status) {
        return false;
      }
      if (filter.city && pharmacy.city !== filter.city) {
        return false;
      }
      if (filter.neighborhood && pharmacy.neighborhood !== filter.neighborhood) {
        return false;
      }
      if (normalizedSearch.length > 0) {
        const haystack =
          `${pharmacy.name} ${pharmacy.city} ${pharmacy.neighborhood} ${pharmacy.counterPhone}`.toLowerCase();
        if (!haystack.includes(normalizedSearch)) {
          return false;
        }
      }
      return true;
    });

    return {
      items: filtered.map((pharmacy) => ({
        id: pharmacy.id,
        name: pharmacy.name,
        city: pharmacy.city,
        neighborhood: pharmacy.neighborhood,
        counterPhone: pharmacy.counterPhone,
        status: pharmacy.status as PharmacyStatusValue,
        createdAt: pharmacy.createdAt,
      })),
      cities,
      neighborhoods,
    };
  }

  async findPharmacyDossierById(
    id: string,
  ): Promise<PharmacyDossierRecord | null> {
    const [pharmacy, documents] = await Promise.all([
      this.prisma.db.orm.public.Pharmacy.where({ id }).first(),
      this.prisma.db.orm.public.PharmacyDocument.where({
        pharmacyId: id,
      }).all(),
    ]);

    if (!pharmacy) {
      return null;
    }

    return {
      id: pharmacy.id,
      name: pharmacy.name,
      city: pharmacy.city,
      neighborhood: pharmacy.neighborhood,
      counterPhone: pharmacy.counterPhone,
      landmark: pharmacy.landmark,
      latitude: pharmacy.latitude,
      longitude: pharmacy.longitude,
      pharmacistName: pharmacy.pharmacistName,
      onpcNumber: pharmacy.onpcNumber,
      status: pharmacy.status as PharmacyStatusValue,
      createdAt: pharmacy.createdAt,
      documents: documents.map((doc) => ({
        id: doc.id,
        type: doc.type as PharmacyDocumentTypeValue,
        fileName: doc.fileName,
        mimeType: doc.mimeType,
        sizeBytes: doc.sizeBytes,
        storageKey: doc.storageKey,
        status: doc.status as PharmacyDocumentStatusValue,
      })),
    };
  }

  async updatePharmacyVerificationStatus(
    input: UpdatePharmacyVerificationInput,
  ): Promise<UpdatePharmacyVerificationResult> {
    return this.prisma.db.transaction(async (tx) => {
      const pharmacy = await tx.orm.public.Pharmacy.where({
        id: input.pharmacyId,
      }).first();

      if (!pharmacy) {
        return { kind: 'not-found' };
      }

      if (
        pharmacy.status !== 'PENDING_VERIFICATION' &&
        pharmacy.status !== 'ACTION_REQUIRED'
      ) {
        return { kind: 'invalid-status' };
      }

      await tx.orm.public.Pharmacy.where({
        id: input.pharmacyId,
      }).updateFirst({
        status: input.nextStatus,
      });

      if (input.nextStatus === 'ACTIVE') {
        await tx.orm.public.PharmacyDocument.where({
          pharmacyId: input.pharmacyId,
        }).updateAll({
          status: 'APPROVED',
        });
      } else if (
        input.nextStatus === 'ACTION_REQUIRED' &&
        typeof input.auditMetadata?.documentType === 'string' &&
        input.auditMetadata.documentType.length > 0
      ) {
        await tx.orm.public.PharmacyDocument.where({
          pharmacyId: input.pharmacyId,
          type: input.auditMetadata.documentType as PharmacyDocumentTypeValue,
        }).updateAll({
          status: 'REJECTED',
        });
      } else if (input.nextStatus === 'REJECTED') {
        await tx.orm.public.PharmacyDocument.where({
          pharmacyId: input.pharmacyId,
          status: 'PENDING',
        }).updateAll({
          status: 'REJECTED',
        });
      }

      await tx.orm.public.AuditLog.create({
        actorId: input.adminUserId,
        action: input.auditAction,
        entityType: 'Pharmacy',
        entityId: input.pharmacyId,
        metadata: input.auditMetadata ?? {},
      });

      return {
        kind: 'ok',
        id: input.pharmacyId,
        status: input.nextStatus,
      };
    });
  }

  async findAdminPharmacyDetailById(
    id: string,
  ): Promise<AdminPharmacyDetailRecord | null> {
    const [pharmacy, membersAgg, auditLogs, documents] = await Promise.all([
      this.prisma.db.orm.public.Pharmacy.where({ id }).first(),
      this.prisma.db.orm.public.PharmacyMember.where({
        pharmacyId: id,
      }).aggregate((agg) => ({ count: agg.count() })),
      this.prisma.db.orm.public.AuditLog.where({
        entityType: 'Pharmacy',
        entityId: id,
      })
        .orderBy((a) => a.createdAt.desc())
        .all(),
      this.prisma.db.orm.public.PharmacyDocument.where({
        pharmacyId: id,
      }).all(),
    ]);

    if (!pharmacy) {
      return null;
    }

    const approvedLog = auditLogs.find((a) => a.action === 'PHARMACY_APPROVED');
    const suspendedLog =
      pharmacy.status === 'SUSPENDED'
        ? auditLogs.find((a) => a.action === 'PHARMACY_SUSPENDED')
        : undefined;
    const suspensionMeta =
      suspendedLog &&
      typeof suspendedLog.metadata === 'object' &&
      suspendedLog.metadata !== null &&
      !Array.isArray(suspendedLog.metadata)
        ? (suspendedLog.metadata as Record<string, unknown>)
        : null;

    return {
      id: pharmacy.id,
      name: pharmacy.name,
      city: pharmacy.city,
      neighborhood: pharmacy.neighborhood,
      landmark: pharmacy.landmark,
      counterPhone: pharmacy.counterPhone,
      pharmacistName: pharmacy.pharmacistName,
      onpcNumber: pharmacy.onpcNumber,
      status: pharmacy.status as PharmacyStatusValue,
      createdAt: pharmacy.createdAt,
      membersCount: membersAgg.count,
      verifiedAt: approvedLog?.createdAt ?? null,
      suspendedAt: suspendedLog?.createdAt ?? null,
      suspensionReasonCode:
        typeof suspensionMeta?.reasonCode === 'string'
          ? suspensionMeta.reasonCode
          : null,
      suspensionCustomReason:
        typeof suspensionMeta?.customReason === 'string'
          ? suspensionMeta.customReason
          : null,
      documents: documents.map((doc) => ({
        id: doc.id,
        type: doc.type as PharmacyDocumentTypeValue,
        fileName: doc.fileName,
        mimeType: doc.mimeType,
        sizeBytes: doc.sizeBytes,
        status: doc.status as PharmacyDocumentStatusValue,
      })),
    };
  }

  async updateAdminPharmacySuspension(input: {
    pharmacyId: string;
    adminUserId: string;
    nextStatus: 'ACTIVE' | 'SUSPENDED';
    auditAction: 'PHARMACY_SUSPENDED' | 'PHARMACY_REACTIVATED';
    auditMetadata?: Record<string, string | null>;
  }): Promise<UpdatePharmacyVerificationResult> {
    return this.prisma.db.transaction(async (tx) => {
      const pharmacy = await tx.orm.public.Pharmacy.where({
        id: input.pharmacyId,
      }).first();

      if (!pharmacy) {
        return { kind: 'not-found' };
      }

      const expectedCurrent =
        input.nextStatus === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED';
      if (pharmacy.status !== expectedCurrent) {
        return { kind: 'invalid-status' };
      }

      await tx.orm.public.Pharmacy.where({
        id: input.pharmacyId,
      }).updateFirst({
        status: input.nextStatus,
      });

      await tx.orm.public.AuditLog.create({
        actorId: input.adminUserId,
        action: input.auditAction,
        entityType: 'Pharmacy',
        entityId: input.pharmacyId,
        metadata: input.auditMetadata ?? {},
      });

      return {
        kind: 'ok',
        id: input.pharmacyId,
        status: input.nextStatus as PharmacyStatusValue,
      };
    });
  }

  async findPharmacyMembership(
    pharmacyId: string,
    userId: string,
  ): Promise<PharmacyMembershipRecord | null> {
    const member = await this.prisma.db.orm.public.PharmacyMember.where({
      pharmacyId,
      userId,
    })
      .include('pharmacy')
      .first();

    if (!member) {
      return null;
    }

    return {
      pharmacyId: member.pharmacy.id,
      pharmacyStatus: member.pharmacy.status as PharmacyStatusValue,
      role: member.role as PharmacyRoleValue,
    };
  }

  async findPharmacyWorkspaceById(
    pharmacyId: string,
    userId: string,
  ): Promise<PharmacyWorkspaceRecord | null> {
    const [member, schedules, membersAgg] = await Promise.all([
      this.prisma.db.orm.public.PharmacyMember.where({
        pharmacyId,
        userId,
      })
        .include('pharmacy')
        .first(),
      this.prisma.db.orm.public.PharmacySchedule.where({
        pharmacyId,
      }).all(),
      this.prisma.db.orm.public.PharmacyMember.where({
        pharmacyId,
      }).aggregate((agg) => ({ count: agg.count() })),
    ]);

    if (!member) {
      return null;
    }

    return {
      pharmacy: {
        id: member.pharmacy.id,
        name: member.pharmacy.name,
        city: member.pharmacy.city,
        neighborhood: member.pharmacy.neighborhood,
        status: member.pharmacy.status as PharmacyStatusValue,
        role: member.role as PharmacyRoleValue,
      },
      schedules: schedules.map((s) => ({
        type: s.type as ScheduleTypeValue,
        dayOfWeek: s.dayOfWeek as DayOfWeekValue,
        openTime: s.openTime,
        closeTime: s.closeTime,
      })),
      membersCount: membersAgg.count,
    };
  }

  async findPharmacyDossierViewById(
    pharmacyId: string,
  ): Promise<PharmacyDossierViewRecord | null> {
    const [pharmacy, documents, auditLogs] = await Promise.all([
      this.prisma.db.orm.public.Pharmacy.where({ id: pharmacyId }).first(),
      this.prisma.db.orm.public.PharmacyDocument.where({ pharmacyId }).all(),
      this.prisma.db.orm.public.AuditLog.where({
        entityType: 'Pharmacy',
        entityId: pharmacyId,
      })
        .orderBy((a) => a.createdAt.desc())
        .all(),
    ]);

    if (!pharmacy) {
      return null;
    }

    const approvedLog = auditLogs.find((a) => a.action === 'PHARMACY_APPROVED');
    const actionLog =
      pharmacy.status === 'ACTION_REQUIRED' || pharmacy.status === 'REJECTED'
        ? auditLogs.find(
            (a) =>
              a.action === 'PHARMACY_ACTION_REQUIRED' ||
              a.action === 'PHARMACY_REJECTED',
          )
        : undefined;
    const actionMeta =
      actionLog?.metadata &&
      typeof actionLog.metadata === 'object' &&
      !Array.isArray(actionLog.metadata)
        ? (actionLog.metadata as Record<string, unknown>)
        : null;
    const actionRequiredMessage =
      typeof actionMeta?.message === 'string'
        ? actionMeta.message
        : typeof actionMeta?.customReason === 'string'
          ? actionMeta.customReason
          : typeof actionMeta?.reasonCode === 'string'
            ? actionMeta.reasonCode
            : null;

    return {
      id: pharmacy.id,
      name: pharmacy.name,
      city: pharmacy.city,
      neighborhood: pharmacy.neighborhood,
      pharmacistName: pharmacy.pharmacistName,
      onpcNumber: pharmacy.onpcNumber,
      status: pharmacy.status as PharmacyStatusValue,
      createdAt: pharmacy.createdAt,
      verifiedAt: approvedLog?.createdAt ?? null,
      actionRequiredMessage,
      documents: documents.map((doc) => ({
        id: doc.id,
        type: doc.type as PharmacyDocumentTypeValue,
        fileName: doc.fileName,
        mimeType: doc.mimeType,
        sizeBytes: doc.sizeBytes,
        status: doc.status as PharmacyDocumentStatusValue,
      })),
    };
  }

  async upsertPharmacyDocument(input: {
    pharmacyId: string;
    actorUserId: string;
    document: CreatePharmacyDocumentInput;
  }): Promise<{
    dossier: PharmacyDossierViewRecord;
    previousStorageKey: string | null;
  } | null> {
    const previousStorageKey = await this.prisma.db.transaction(async (tx) => {
      const pharmacy = await tx.orm.public.Pharmacy.where({
        id: input.pharmacyId,
      }).first();

      if (!pharmacy) {
        return undefined;
      }

      const existing = await tx.orm.public.PharmacyDocument.where({
        pharmacyId: input.pharmacyId,
        type: input.document.type,
      }).first();

      let replacedKey: string | null = null;
      if (existing) {
        if (existing.storageKey !== input.document.storageKey) {
          replacedKey = existing.storageKey;
        }
        await tx.orm.public.PharmacyDocument.where({ id: existing.id }).updateFirst({
          fileName: input.document.fileName,
          mimeType: input.document.mimeType,
          sizeBytes: input.document.sizeBytes,
          storageKey: input.document.storageKey,
          status: 'PENDING',
        });
      } else {
        await tx.orm.public.PharmacyDocument.create({
          pharmacyId: input.pharmacyId,
          type: input.document.type,
          fileName: input.document.fileName,
          mimeType: input.document.mimeType,
          sizeBytes: input.document.sizeBytes,
          storageKey: input.document.storageKey,
          status: 'PENDING',
        });
      }

      if (
        pharmacy.status === 'ACTION_REQUIRED' ||
        pharmacy.status === 'REJECTED'
      ) {
        await tx.orm.public.Pharmacy.where({ id: input.pharmacyId }).updateFirst({
          status: 'PENDING_VERIFICATION',
        });
      }

      await tx.orm.public.AuditLog.create({
        actorId: input.actorUserId,
        action: 'PHARMACY_DOCUMENT_UPDATED',
        entityType: 'Pharmacy',
        entityId: input.pharmacyId,
        metadata: {
          type: input.document.type,
          fileName: input.document.fileName,
        },
      });

      return replacedKey;
    });

    if (previousStorageKey === undefined) {
      return null;
    }

    const dossier = await this.findPharmacyDossierViewById(input.pharmacyId);
    if (!dossier) {
      return null;
    }

    return {
      dossier,
      previousStorageKey,
    };
  }

  async reviewPharmacyDocument(input: {
    pharmacyId: string;
    documentId: string;
    adminUserId: string;
    status: 'APPROVED' | 'REJECTED';
    reason?: string;
  }): Promise<
    | { kind: 'ok'; id: string; status: PharmacyDocumentStatusValue }
    | { kind: 'not-found' }
  > {
    return this.prisma.db.transaction(async (tx) => {
      const document = await tx.orm.public.PharmacyDocument.where({
        id: input.documentId,
        pharmacyId: input.pharmacyId,
      }).first();

      if (!document) {
        return { kind: 'not-found' };
      }

      await tx.orm.public.PharmacyDocument.where({ id: document.id }).updateFirst({
        status: input.status,
      });

      await tx.orm.public.AuditLog.create({
        actorId: input.adminUserId,
        action:
          input.status === 'APPROVED'
            ? 'PHARMACY_DOCUMENT_APPROVED'
            : 'PHARMACY_DOCUMENT_REJECTED',
        entityType: 'Pharmacy',
        entityId: input.pharmacyId,
        metadata: {
          documentId: document.id,
          type: document.type,
          reason: input.reason ?? null,
        },
      });

      return {
        kind: 'ok',
        id: document.id,
        status: input.status as PharmacyDocumentStatusValue,
      };
    });
  }

  async findPharmacySchedules(
    pharmacyId: string,
  ): Promise<Array<CreatePharmacyScheduleInput & { id: string }>> {
    const schedules = await this.prisma.db.orm.public.PharmacySchedule.where({
      pharmacyId,
    }).all();

    return schedules.map((s) => ({
      id: s.id,
      type: s.type as ScheduleTypeValue,
      dayOfWeek: s.dayOfWeek as DayOfWeekValue,
      openTime: s.openTime,
      closeTime: s.closeTime,
    }));
  }

  async replacePharmacySchedules(input: {
    pharmacyId: string;
    actorUserId: string;
    schedules: CreatePharmacyScheduleInput[];
  }): Promise<Array<CreatePharmacyScheduleInput & { id: string }>> {
    return this.prisma.db.transaction(async (tx) => {
      await tx.orm.public.PharmacySchedule.where({
        pharmacyId: input.pharmacyId,
      }).deleteAll();

      const created: Array<CreatePharmacyScheduleInput & { id: string }> = [];
      for (const slot of input.schedules) {
        const record = await tx.orm.public.PharmacySchedule.create({
          pharmacyId: input.pharmacyId,
          type: slot.type,
          dayOfWeek: slot.dayOfWeek,
          openTime: slot.openTime,
          closeTime: slot.closeTime,
        });
        created.push({
          id: record.id,
          type: record.type as ScheduleTypeValue,
          dayOfWeek: record.dayOfWeek as DayOfWeekValue,
          openTime: record.openTime,
          closeTime: record.closeTime,
        });
      }

      await tx.orm.public.AuditLog.create({
        actorId: input.actorUserId,
        action: 'PHARMACY_SCHEDULES_UPDATED',
        entityType: 'Pharmacy',
        entityId: input.pharmacyId,
        metadata: { count: created.length },
      });

      return created;
    });
  }

  async findPharmacyTeam(
    pharmacyId: string,
    currentUserId: string,
  ): Promise<{
    pharmacyName: string;
    currentUserRole: PharmacyRoleValue;
    members: Array<{
      id: string;
      userId: string;
      name: string;
      phone: string;
      role: PharmacyRoleValue;
      isCurrentUser: boolean;
      createdAt: Date;
    }>;
  } | null> {
    const [pharmacy, memberships] = await Promise.all([
      this.prisma.db.orm.public.Pharmacy.where({ id: pharmacyId }).first(),
      this.prisma.db.orm.public.PharmacyMember.where({ pharmacyId })
        .include('user')
        .orderBy((m) => m.createdAt.asc())
        .all(),
    ]);

    if (!pharmacy) {
      return null;
    }

    const currentMember = memberships.find((m) => m.userId === currentUserId);
    if (!currentMember) {
      return null;
    }

    return {
      pharmacyName: pharmacy.name,
      currentUserRole: currentMember.role as PharmacyRoleValue,
      members: memberships.map((m) => ({
        id: m.id,
        userId: m.userId,
        name: m.user.name,
        phone: m.user.phone,
        role: m.role as PharmacyRoleValue,
        isCurrentUser: m.userId === currentUserId,
        createdAt: m.createdAt,
      })),
    };
  }

  async addPharmacyMember(input: {
    pharmacyId: string;
    actorUserId: string;
    phone: string;
    role: PharmacyRoleValue;
  }): Promise<
    | { kind: 'ok'; memberId: string }
    | { kind: 'user-not-found' }
    | { kind: 'already-member' }
  > {
    return this.prisma.db.transaction(async (tx) => {
      const user = await tx.orm.public.User.where({
        phone: input.phone,
      }).first();

      if (!user) {
        return { kind: 'user-not-found' };
      }

      const existing = await tx.orm.public.PharmacyMember.where({
        pharmacyId: input.pharmacyId,
        userId: user.id,
      }).first();

      if (existing) {
        return { kind: 'already-member' };
      }

      const created = await tx.orm.public.PharmacyMember.create({
        pharmacyId: input.pharmacyId,
        userId: user.id,
        role: input.role,
      });

      await tx.orm.public.AuditLog.create({
        actorId: input.actorUserId,
        action: 'PHARMACY_MEMBER_ADDED',
        entityType: 'Pharmacy',
        entityId: input.pharmacyId,
        metadata: {
          memberId: created.id,
          userId: user.id,
          role: input.role,
        },
      });

      return { kind: 'ok', memberId: created.id };
    });
  }

  async updatePharmacyMemberRole(input: {
    pharmacyId: string;
    memberId: string;
    actorUserId: string;
    role: PharmacyRoleValue;
  }): Promise<
    | { kind: 'ok' }
    | { kind: 'not-found' }
    | { kind: 'owner-protected' }
  > {
    return this.prisma.db.transaction(async (tx) => {
      const member = await tx.orm.public.PharmacyMember.where({
        id: input.memberId,
        pharmacyId: input.pharmacyId,
      }).first();

      if (!member) {
        return { kind: 'not-found' };
      }

      if (member.role === 'OWNER' || member.userId === input.actorUserId) {
        return { kind: 'owner-protected' };
      }

      await tx.orm.public.PharmacyMember.where({ id: member.id }).updateFirst({
        role: input.role,
      });

      await tx.orm.public.AuditLog.create({
        actorId: input.actorUserId,
        action: 'PHARMACY_MEMBER_ROLE_UPDATED',
        entityType: 'Pharmacy',
        entityId: input.pharmacyId,
        metadata: {
          memberId: member.id,
          role: input.role,
        },
      });

      return { kind: 'ok' };
    });
  }

  async removePharmacyMember(input: {
    pharmacyId: string;
    memberId: string;
    actorUserId: string;
  }): Promise<
    | { kind: 'ok' }
    | { kind: 'not-found' }
    | { kind: 'owner-protected' }
  > {
    return this.prisma.db.transaction(async (tx) => {
      const member = await tx.orm.public.PharmacyMember.where({
        id: input.memberId,
        pharmacyId: input.pharmacyId,
      }).first();

      if (!member) {
        return { kind: 'not-found' };
      }

      if (member.role === 'OWNER' || member.userId === input.actorUserId) {
        return { kind: 'owner-protected' };
      }

      await tx.orm.public.PharmacyMember.where({ id: member.id }).deleteFirst();

      await tx.orm.public.AuditLog.create({
        actorId: input.actorUserId,
        action: 'PHARMACY_MEMBER_REMOVED',
        entityType: 'Pharmacy',
        entityId: input.pharmacyId,
        metadata: {
          memberId: member.id,
          userId: member.userId,
        },
      });

      return { kind: 'ok' };
    });
  }
}
