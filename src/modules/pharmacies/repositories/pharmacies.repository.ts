import { randomInt } from 'node:crypto';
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
import type { ReservationStatusValue } from '../dto/pharmacy-reservation.dto.js';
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
  productsCount: number;
  lowStockAlertsCount: number;
  pendingConfirmationsCount?: number;
  readyPickupsCount?: number;
  pendingReservations?: Array<{
    id: string;
    medicineLabel: string;
    patientName: string;
    quantity: number;
    totalPriceFcfa: number;
    status: 'PENDING_CONFIRMATION' | 'READY_FOR_PICKUP';
    pickupCode: string | null;
    expiresAt: Date;
  }>;
}

export interface PharmacyReservationRecord {
  id: string;
  pharmacyId: string;
  inventoryItemId: string;
  medicineName: string;
  packaging: string;
  requiresPrescription: boolean;
  patientName: string;
  patientPhone: string | null;
  pickupCode: string;
  quantity: number;
  unitPriceFcfa: number;
  totalPriceFcfa: number;
  status: ReservationStatusValue;
  expiresAt: Date;
  confirmedAt: Date | null;
  dispensedAt: Date | null;
  createdAt: Date;
}

export interface PharmacyInventoryRecord {
  id: string;
  pharmacyId: string;
  medicineId: string;
  brandName: string;
  dci: string;
  dosage: string;
  form: string;
  laboratory: string;
  packaging: string;
  requiresPrescription: boolean;
  internalRef: string | null;
  priceFcfa: number;
  quantityOnHand: number;
  quantityReserved: number;
  lowStockThreshold: number;
  updatedAt: Date;
}

export interface CatalogMedicineOptionRecord {
  id: string;
  brandName: string;
  dci: string;
  dosage: string;
  form: string;
  laboratory: string;
  packaging: string;
  requiresPrescription: boolean;
  alreadyInInventory: boolean;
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
  findPharmacyInventory(pharmacyId: string): Promise<PharmacyInventoryRecord[]>;
  findPharmacyInventoryItemById(
    pharmacyId: string,
    itemId: string,
  ): Promise<PharmacyInventoryRecord | null>;
  searchCentralCatalogForPharmacy(
    pharmacyId: string,
    query: string,
  ): Promise<CatalogMedicineOptionRecord[]>;
  addPharmacyInventoryItem(input: {
    pharmacyId: string;
    actorUserId: string;
    medicineId: string;
    priceFcfa: number;
    quantityOnHand: number;
    lowStockThreshold: number;
    internalRef: string | null;
  }): Promise<
    | { kind: 'ok'; item: PharmacyInventoryRecord }
    | { kind: 'medicine-not-found' }
    | { kind: 'already-exists' }
  >;
  updatePharmacyInventoryItem(input: {
    pharmacyId: string;
    itemId: string;
    actorUserId: string;
    priceFcfa?: number;
    quantityOnHand?: number;
    lowStockThreshold?: number;
    internalRef?: string | null;
  }): Promise<
    | { kind: 'ok'; item: PharmacyInventoryRecord }
    | { kind: 'not-found' }
    | { kind: 'below-reserved'; quantityReserved: number }
  >;
  removePharmacyInventoryItem(input: {
    pharmacyId: string;
    itemId: string;
    actorUserId: string;
  }): Promise<
    | { kind: 'ok' }
    | { kind: 'not-found' }
    | { kind: 'has-reserved'; quantityReserved: number }
  >;
  findPharmacyReservations(
    pharmacyId: string,
  ): Promise<PharmacyReservationRecord[]>;
  findPharmacyReservationByPickupCode(
    pharmacyId: string,
    pickupCode: string,
  ): Promise<PharmacyReservationRecord | null>;
  createCounterReservation(input: {
    pharmacyId: string;
    actorUserId: string;
    inventoryItemId: string;
    patientName: string;
    patientPhone: string | null;
    quantity: number;
    notes: string | null;
  }): Promise<
    | { kind: 'ok'; reservation: PharmacyReservationRecord }
    | { kind: 'item-not-found' }
    | { kind: 'insufficient-stock'; quantityAvailable: number }
  >;
  confirmPharmacyReservation(input: {
    pharmacyId: string;
    reservationId: string;
    actorUserId: string;
  }): Promise<
    | { kind: 'ok'; reservation: PharmacyReservationRecord }
    | { kind: 'not-found' }
    | { kind: 'invalid-status' }
    | { kind: 'expired' }
  >;
  markPharmacyReservationUnavailable(input: {
    pharmacyId: string;
    reservationId: string;
    actorUserId: string;
  }): Promise<
    | { kind: 'ok'; reservation: PharmacyReservationRecord }
    | { kind: 'not-found' }
    | { kind: 'invalid-status' }
  >;
  completePharmacyPickup(input: {
    pharmacyId: string;
    pickupCode: string;
    actorUserId: string;
  }): Promise<
    | { kind: 'ok'; reservation: PharmacyReservationRecord }
    | { kind: 'not-found' }
    | { kind: 'expired' }
    | { kind: 'already-completed' }
    | { kind: 'invalid-status' }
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
    const [member, schedules, membersAgg, inventoryItems, activeReservations] =
      await Promise.all([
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
        this.prisma.db.orm.public.PharmacyInventoryItem.where({
          pharmacyId,
        }).all(),
        this.prisma.db.orm.public.Reservation.where({ pharmacyId })
          .where((r) => r.status.in(['PENDING', 'READY']))
          .include('inventoryItem', (item) => item.include('medicine'))
          .orderBy((r) => r.createdAt.desc())
          .all(),
      ]);

    if (!member) {
      return null;
    }

    const now = new Date();
    const validActive = activeReservations.filter((r) => r.expiresAt > now);
    const pendingList = validActive.filter((r) => r.status === 'PENDING');
    const readyList = validActive.filter((r) => r.status === 'READY');

    const lowStockAlertsCount = inventoryItems.filter((item) => {
      const available = Math.max(0, item.quantityOnHand - item.quantityReserved);
      return available <= item.lowStockThreshold;
    }).length;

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
      productsCount: inventoryItems.length,
      lowStockAlertsCount,
      pendingConfirmationsCount: pendingList.length,
      readyPickupsCount: readyList.length,
      pendingReservations: pendingList.slice(0, 5).map((r) => ({
        id: r.id,
        medicineLabel: r.inventoryItem?.medicine.brandName ?? '',
        patientName: r.patientName,
        quantity: r.quantity,
        totalPriceFcfa: r.totalPriceFcfa,
        status: 'PENDING_CONFIRMATION' as const,
        pickupCode: r.pickupCode,
        expiresAt: r.expiresAt,
      })),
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

  async findPharmacyInventory(
    pharmacyId: string,
  ): Promise<PharmacyInventoryRecord[]> {
    const items = await this.prisma.db.orm.public.PharmacyInventoryItem.where({
      pharmacyId,
    })
      .include('medicine')
      .orderBy((item) => item.updatedAt.desc())
      .all();

    return items.map((item) => ({
      id: item.id,
      pharmacyId: item.pharmacyId,
      medicineId: item.medicineId,
      brandName: item.medicine.brandName,
      dci: item.medicine.dci,
      dosage: item.medicine.dosage,
      form: item.medicine.form,
      laboratory: item.medicine.laboratory,
      packaging: item.medicine.packaging,
      requiresPrescription: item.medicine.requiresPrescription,
      internalRef: item.internalRef,
      priceFcfa: item.priceFcfa,
      quantityOnHand: item.quantityOnHand,
      quantityReserved: item.quantityReserved,
      lowStockThreshold: item.lowStockThreshold,
      updatedAt: item.updatedAt,
    }));
  }

  async findPharmacyInventoryItemById(
    pharmacyId: string,
    itemId: string,
  ): Promise<PharmacyInventoryRecord | null> {
    const item = await this.prisma.db.orm.public.PharmacyInventoryItem.where({
      id: itemId,
      pharmacyId,
    })
      .include('medicine')
      .first();

    if (!item) {
      return null;
    }

    return {
      id: item.id,
      pharmacyId: item.pharmacyId,
      medicineId: item.medicineId,
      brandName: item.medicine.brandName,
      dci: item.medicine.dci,
      dosage: item.medicine.dosage,
      form: item.medicine.form,
      laboratory: item.medicine.laboratory,
      packaging: item.medicine.packaging,
      requiresPrescription: item.medicine.requiresPrescription,
      internalRef: item.internalRef,
      priceFcfa: item.priceFcfa,
      quantityOnHand: item.quantityOnHand,
      quantityReserved: item.quantityReserved,
      lowStockThreshold: item.lowStockThreshold,
      updatedAt: item.updatedAt,
    };
  }

  async searchCentralCatalogForPharmacy(
    pharmacyId: string,
    query: string,
  ): Promise<CatalogMedicineOptionRecord[]> {
    const [medicines, existing] = await Promise.all([
      this.prisma.db.orm.public.Medicine.where({ isActive: true })
        .orderBy((m) => m.brandName.asc())
        .all(),
      this.prisma.db.orm.public.PharmacyInventoryItem.where({
        pharmacyId,
      }).all(),
    ]);

    const existingIds = new Set(existing.map((e) => e.medicineId));
    const needle = query.trim().toLowerCase();
    const filtered = needle
      ? medicines.filter(
          (m) =>
            m.brandName.toLowerCase().includes(needle) ||
            m.dci.toLowerCase().includes(needle) ||
            m.laboratory.toLowerCase().includes(needle),
        )
      : medicines;

    return filtered.slice(0, 25).map((m) => ({
      id: m.id,
      brandName: m.brandName,
      dci: m.dci,
      dosage: m.dosage,
      form: m.form,
      laboratory: m.laboratory,
      packaging: m.packaging,
      requiresPrescription: m.requiresPrescription,
      alreadyInInventory: existingIds.has(m.id),
    }));
  }

  async addPharmacyInventoryItem(input: {
    pharmacyId: string;
    actorUserId: string;
    medicineId: string;
    priceFcfa: number;
    quantityOnHand: number;
    lowStockThreshold: number;
    internalRef: string | null;
  }): Promise<
    | { kind: 'ok'; item: PharmacyInventoryRecord }
    | { kind: 'medicine-not-found' }
    | { kind: 'already-exists' }
  > {
    return this.prisma.db.transaction(async (tx) => {
      const medicine = await tx.orm.public.Medicine.where({
        id: input.medicineId,
        isActive: true,
      }).first();

      if (!medicine) {
        return { kind: 'medicine-not-found' };
      }

      const existing = await tx.orm.public.PharmacyInventoryItem.where({
        pharmacyId: input.pharmacyId,
        medicineId: input.medicineId,
      }).first();

      if (existing) {
        return { kind: 'already-exists' };
      }

      const created = await tx.orm.public.PharmacyInventoryItem.create({
        pharmacyId: input.pharmacyId,
        medicineId: input.medicineId,
        internalRef: input.internalRef,
        priceFcfa: input.priceFcfa,
        quantityOnHand: input.quantityOnHand,
        quantityReserved: 0,
        lowStockThreshold: input.lowStockThreshold,
      });

      await tx.orm.public.StockMovement.create({
        inventoryItemId: created.id,
        actorId: input.actorUserId,
        type: 'INITIAL',
        quantityDelta: input.quantityOnHand,
        quantityAfter: input.quantityOnHand,
        note: 'Initialisation du stock',
      });

      await tx.orm.public.AuditLog.create({
        actorId: input.actorUserId,
        action: 'PHARMACY_INVENTORY_ADDED',
        entityType: 'Pharmacy',
        entityId: input.pharmacyId,
        metadata: {
          inventoryItemId: created.id,
          medicineId: input.medicineId,
        },
      });

      return {
        kind: 'ok',
        item: {
          id: created.id,
          pharmacyId: created.pharmacyId,
          medicineId: created.medicineId,
          brandName: medicine.brandName,
          dci: medicine.dci,
          dosage: medicine.dosage,
          form: medicine.form,
          laboratory: medicine.laboratory,
          packaging: medicine.packaging,
          requiresPrescription: medicine.requiresPrescription,
          internalRef: created.internalRef,
          priceFcfa: created.priceFcfa,
          quantityOnHand: created.quantityOnHand,
          quantityReserved: created.quantityReserved,
          lowStockThreshold: created.lowStockThreshold,
          updatedAt: created.updatedAt,
        },
      };
    });
  }

  async updatePharmacyInventoryItem(input: {
    pharmacyId: string;
    itemId: string;
    actorUserId: string;
    priceFcfa?: number;
    quantityOnHand?: number;
    lowStockThreshold?: number;
    internalRef?: string | null;
  }): Promise<
    | { kind: 'ok'; item: PharmacyInventoryRecord }
    | { kind: 'not-found' }
    | { kind: 'below-reserved'; quantityReserved: number }
  > {
    return this.prisma.db.transaction(async (tx) => {
      const existing = await tx.orm.public.PharmacyInventoryItem.where({
        id: input.itemId,
        pharmacyId: input.pharmacyId,
      })
        .include('medicine')
        .first();

      if (!existing) {
        return { kind: 'not-found' };
      }

      const nextQty = input.quantityOnHand ?? existing.quantityOnHand;
      if (nextQty < existing.quantityReserved) {
        return {
          kind: 'below-reserved',
          quantityReserved: existing.quantityReserved,
        };
      }

      const nextPrice = input.priceFcfa ?? existing.priceFcfa;
      const nextThreshold =
        input.lowStockThreshold ?? existing.lowStockThreshold;
      const nextRef =
        input.internalRef !== undefined ? input.internalRef : existing.internalRef;

      const updated = await tx.orm.public.PharmacyInventoryItem.where({
        id: existing.id,
      }).updateFirst({
        priceFcfa: nextPrice,
        quantityOnHand: nextQty,
        lowStockThreshold: nextThreshold,
        internalRef: nextRef,
      });

      const delta = nextQty - existing.quantityOnHand;
      if (delta !== 0) {
        await tx.orm.public.StockMovement.create({
          inventoryItemId: existing.id,
          actorId: input.actorUserId,
          type: 'ADJUSTMENT',
          quantityDelta: delta,
          quantityAfter: nextQty,
          note: 'Ajustement manuel',
        });
      }

      await tx.orm.public.AuditLog.create({
        actorId: input.actorUserId,
        action: 'PHARMACY_INVENTORY_UPDATED',
        entityType: 'Pharmacy',
        entityId: input.pharmacyId,
        metadata: {
          inventoryItemId: existing.id,
          quantityDelta: delta,
        },
      });

      return {
        kind: 'ok',
        item: {
          id: existing.id,
          pharmacyId: existing.pharmacyId,
          medicineId: existing.medicineId,
          brandName: existing.medicine.brandName,
          dci: existing.medicine.dci,
          dosage: existing.medicine.dosage,
          form: existing.medicine.form,
          laboratory: existing.medicine.laboratory,
          packaging: existing.medicine.packaging,
          requiresPrescription: existing.medicine.requiresPrescription,
          internalRef: nextRef,
          priceFcfa: nextPrice,
          quantityOnHand: nextQty,
          quantityReserved: existing.quantityReserved,
          lowStockThreshold: nextThreshold,
          updatedAt: updated?.updatedAt ?? new Date(),
        },
      };
    });
  }

  async removePharmacyInventoryItem(input: {
    pharmacyId: string;
    itemId: string;
    actorUserId: string;
  }): Promise<
    | { kind: 'ok' }
    | { kind: 'not-found' }
    | { kind: 'has-reserved'; quantityReserved: number }
  > {
    return this.prisma.db.transaction(async (tx) => {
      const existing = await tx.orm.public.PharmacyInventoryItem.where({
        id: input.itemId,
        pharmacyId: input.pharmacyId,
      }).first();

      if (!existing) {
        return { kind: 'not-found' };
      }

      if (existing.quantityReserved > 0) {
        return {
          kind: 'has-reserved',
          quantityReserved: existing.quantityReserved,
        };
      }

      await tx.orm.public.PharmacyInventoryItem.where({
        id: existing.id,
      }).deleteFirst();

      await tx.orm.public.AuditLog.create({
        actorId: input.actorUserId,
        action: 'PHARMACY_INVENTORY_REMOVED',
        entityType: 'Pharmacy',
        entityId: input.pharmacyId,
        metadata: {
          inventoryItemId: existing.id,
          medicineId: existing.medicineId,
        },
      });

      return { kind: 'ok' };
    });
  }

  private async expireOverdueReservationsForPharmacy(
    pharmacyId: string,
    now: Date,
  ): Promise<void> {
    await this.prisma.db.transaction(async (tx) => {
      const overdue = await tx.orm.public.Reservation.where({ pharmacyId })
        .where((r) => r.status.in(['PENDING', 'READY']))
        .where((r) => r.expiresAt.lte(now))
        .all();

      for (const reservation of overdue) {
        await tx.orm.public.Reservation.where({
          id: reservation.id,
        }).updateFirst({
          status: 'EXPIRED',
          releasedAt: now,
        });

        const item = await tx.orm.public.PharmacyInventoryItem.where({
          id: reservation.inventoryItemId,
        }).first();

        if (item) {
          const nextReserved = Math.max(
            0,
            item.quantityReserved - reservation.quantity,
          );
          await tx.orm.public.PharmacyInventoryItem.where({
            id: item.id,
          }).updateFirst({
            quantityReserved: nextReserved,
          });

          await tx.orm.public.StockMovement.create({
            inventoryItemId: item.id,
            type: 'RESERVATION_RELEASE',
            quantityDelta: reservation.quantity,
            quantityAfter: Math.max(0, item.quantityOnHand - nextReserved),
            note: `Expiration réservation ${reservation.pickupCode}`,
          });
        }
      }
    });
  }

  async findPharmacyReservations(
    pharmacyId: string,
  ): Promise<PharmacyReservationRecord[]> {
    const now = new Date();
    await this.expireOverdueReservationsForPharmacy(pharmacyId, now);

    const rows = await this.prisma.db.orm.public.Reservation.where({
      pharmacyId,
    })
      .include('inventoryItem', (item) => item.include('medicine'))
      .orderBy((r) => r.createdAt.desc())
      .all();

    return rows.map(mapReservationRow);
  }

  async findPharmacyReservationByPickupCode(
    pharmacyId: string,
    pickupCode: string,
  ): Promise<PharmacyReservationRecord | null> {
    const now = new Date();
    await this.expireOverdueReservationsForPharmacy(pharmacyId, now);
    const normalized = normalizePickupCode(pickupCode);

    const row = await this.prisma.db.orm.public.Reservation.where({
      pharmacyId,
      pickupCode: normalized,
    })
      .include('inventoryItem', (item) => item.include('medicine'))
      .orderBy((r) => r.createdAt.desc())
      .first();

    return row ? mapReservationRow(row) : null;
  }

  async createCounterReservation(input: {
    pharmacyId: string;
    actorUserId: string;
    inventoryItemId: string;
    patientName: string;
    patientPhone: string | null;
    quantity: number;
    notes: string | null;
  }): Promise<
    | { kind: 'ok'; reservation: PharmacyReservationRecord }
    | { kind: 'item-not-found' }
    | { kind: 'insufficient-stock'; quantityAvailable: number }
  > {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 2 * 60 * 60 * 1000);

    return this.prisma.db.transaction(async (tx) => {
      const item = await tx.orm.public.PharmacyInventoryItem.where({
        id: input.inventoryItemId,
        pharmacyId: input.pharmacyId,
      })
        .include('medicine')
        .first();

      if (!item) {
        return { kind: 'item-not-found' };
      }

      const available = Math.max(0, item.quantityOnHand - item.quantityReserved);
      if (available < input.quantity) {
        return {
          kind: 'insufficient-stock',
          quantityAvailable: available,
        };
      }

      const nextReserved = item.quantityReserved + input.quantity;
      await tx.orm.public.PharmacyInventoryItem.where({
        id: item.id,
      }).updateFirst({
        quantityReserved: nextReserved,
      });

      const pickupCode = await generateUniquePickupCode(tx, input.pharmacyId);
      const totalPriceFcfa = item.priceFcfa * input.quantity;

      const created = await tx.orm.public.Reservation.create({
        pharmacyId: input.pharmacyId,
        inventoryItemId: item.id,
        createdByUserId: input.actorUserId,
        confirmedByUserId: input.actorUserId,
        patientName: input.patientName,
        patientPhone: input.patientPhone,
        pickupCode,
        quantity: input.quantity,
        unitPriceFcfa: item.priceFcfa,
        totalPriceFcfa,
        status: 'READY',
        confirmedAt: now,
        expiresAt,
        notes: input.notes,
      });

      await tx.orm.public.StockMovement.create({
        inventoryItemId: item.id,
        actorId: input.actorUserId,
        type: 'RESERVATION_HOLD',
        quantityDelta: -input.quantity,
        quantityAfter: Math.max(0, item.quantityOnHand - nextReserved),
        note: `Réservation comptoir ${pickupCode}`,
      });

      await tx.orm.public.AuditLog.create({
        actorId: input.actorUserId,
        action: 'PHARMACY_RESERVATION_CREATED',
        entityType: 'Pharmacy',
        entityId: input.pharmacyId,
        metadata: {
          reservationId: created.id,
          pickupCode,
          quantity: input.quantity,
        },
      });

      return {
        kind: 'ok',
        reservation: {
          id: created.id,
          pharmacyId: created.pharmacyId,
          inventoryItemId: created.inventoryItemId,
          medicineName: item.medicine.brandName,
          packaging: item.medicine.packaging,
          requiresPrescription: item.medicine.requiresPrescription,
          patientName: created.patientName,
          patientPhone: created.patientPhone,
          pickupCode: created.pickupCode,
          quantity: created.quantity,
          unitPriceFcfa: created.unitPriceFcfa,
          totalPriceFcfa: created.totalPriceFcfa,
          status: created.status as ReservationStatusValue,
          expiresAt: created.expiresAt,
          confirmedAt: created.confirmedAt,
          dispensedAt: created.dispensedAt,
          createdAt: created.createdAt,
        },
      };
    });
  }

  async confirmPharmacyReservation(input: {
    pharmacyId: string;
    reservationId: string;
    actorUserId: string;
  }): Promise<
    | { kind: 'ok'; reservation: PharmacyReservationRecord }
    | { kind: 'not-found' }
    | { kind: 'invalid-status' }
    | { kind: 'expired' }
  > {
    const now = new Date();
    return this.prisma.db.transaction(async (tx) => {
      const existing = await tx.orm.public.Reservation.where({
        id: input.reservationId,
        pharmacyId: input.pharmacyId,
      })
        .include('inventoryItem', (item) => item.include('medicine'))
        .first();

      if (!existing) {
        return { kind: 'not-found' };
      }

      if (existing.status !== 'PENDING') {
        return { kind: 'invalid-status' };
      }

      if (existing.expiresAt <= now) {
        await tx.orm.public.Reservation.where({
          id: existing.id,
        }).updateFirst({
          status: 'EXPIRED',
          releasedAt: now,
        });

        const nextReserved = Math.max(
          0,
          (existing.inventoryItem?.quantityReserved ?? 0) - existing.quantity,
        );
        await tx.orm.public.PharmacyInventoryItem.where({
          id: existing.inventoryItemId,
        }).updateFirst({
          quantityReserved: nextReserved,
        });

        await tx.orm.public.StockMovement.create({
          inventoryItemId: existing.inventoryItemId,
          type: 'RESERVATION_RELEASE',
          quantityDelta: existing.quantity,
          quantityAfter: Math.max(
            0,
            (existing.inventoryItem?.quantityOnHand ?? 0) - nextReserved,
          ),
          note: `Expiration réservation ${existing.pickupCode}`,
        });

        return { kind: 'expired' };
      }

      const updated = await tx.orm.public.Reservation.where({
        id: existing.id,
      }).updateFirst({
        status: 'READY',
        confirmedAt: now,
        confirmedByUserId: input.actorUserId,
      });

      await tx.orm.public.AuditLog.create({
        actorId: input.actorUserId,
        action: 'PHARMACY_RESERVATION_CONFIRMED',
        entityType: 'Pharmacy',
        entityId: input.pharmacyId,
        metadata: {
          reservationId: existing.id,
          pickupCode: existing.pickupCode,
        },
      });

      return {
        kind: 'ok',
        reservation: mapReservationRow({
          ...existing,
          status: updated?.status ?? 'READY',
          confirmedAt: updated?.confirmedAt ?? now,
        }),
      };
    });
  }

  async markPharmacyReservationUnavailable(input: {
    pharmacyId: string;
    reservationId: string;
    actorUserId: string;
  }): Promise<
    | { kind: 'ok'; reservation: PharmacyReservationRecord }
    | { kind: 'not-found' }
    | { kind: 'invalid-status' }
  > {
    const now = new Date();
    return this.prisma.db.transaction(async (tx) => {
      const existing = await tx.orm.public.Reservation.where({
        id: input.reservationId,
        pharmacyId: input.pharmacyId,
      })
        .include('inventoryItem', (item) => item.include('medicine'))
        .first();

      if (!existing) {
        return { kind: 'not-found' };
      }

      if (existing.status !== 'PENDING' && existing.status !== 'READY') {
        return { kind: 'invalid-status' };
      }

      const updated = await tx.orm.public.Reservation.where({
        id: existing.id,
      }).updateFirst({
        status: 'UNAVAILABLE',
        releasedAt: now,
      });

      const nextReserved = Math.max(
        0,
        (existing.inventoryItem?.quantityReserved ?? 0) - existing.quantity,
      );
      await tx.orm.public.PharmacyInventoryItem.where({
        id: existing.inventoryItemId,
      }).updateFirst({
        quantityReserved: nextReserved,
      });

      await tx.orm.public.StockMovement.create({
        inventoryItemId: existing.inventoryItemId,
        actorId: input.actorUserId,
        type: 'RESERVATION_RELEASE',
        quantityDelta: existing.quantity,
        quantityAfter: Math.max(
          0,
          (existing.inventoryItem?.quantityOnHand ?? 0) - nextReserved,
        ),
        note: `Réservation indisponible ${existing.pickupCode}`,
      });

      await tx.orm.public.AuditLog.create({
        actorId: input.actorUserId,
        action: 'PHARMACY_RESERVATION_UNAVAILABLE',
        entityType: 'Pharmacy',
        entityId: input.pharmacyId,
        metadata: {
          reservationId: existing.id,
          pickupCode: existing.pickupCode,
        },
      });

      return {
        kind: 'ok',
        reservation: mapReservationRow({
          ...existing,
          status: updated?.status ?? 'UNAVAILABLE',
        }),
      };
    });
  }

  async completePharmacyPickup(input: {
    pharmacyId: string;
    pickupCode: string;
    actorUserId: string;
  }): Promise<
    | { kind: 'ok'; reservation: PharmacyReservationRecord }
    | { kind: 'not-found' }
    | { kind: 'expired' }
    | { kind: 'already-completed' }
    | { kind: 'invalid-status' }
  > {
    const now = new Date();
    const normalized = normalizePickupCode(input.pickupCode);

    return this.prisma.db.transaction(async (tx) => {
      const existing = await tx.orm.public.Reservation.where({
        pharmacyId: input.pharmacyId,
        pickupCode: normalized,
      })
        .include('inventoryItem', (item) => item.include('medicine'))
        .orderBy((r) => r.createdAt.desc())
        .first();

      if (!existing) {
        return { kind: 'not-found' };
      }

      if (existing.status === 'COMPLETED') {
        return { kind: 'already-completed' };
      }

      if (existing.status === 'EXPIRED') {
        return { kind: 'expired' };
      }

      if (existing.status !== 'PENDING' && existing.status !== 'READY') {
        return { kind: 'invalid-status' };
      }

      if (existing.expiresAt <= now) {
        await tx.orm.public.Reservation.where({
          id: existing.id,
        }).updateFirst({
          status: 'EXPIRED',
          releasedAt: now,
        });

        const nextReserved = Math.max(
          0,
          (existing.inventoryItem?.quantityReserved ?? 0) - existing.quantity,
        );
        await tx.orm.public.PharmacyInventoryItem.where({
          id: existing.inventoryItemId,
        }).updateFirst({
          quantityReserved: nextReserved,
        });

        await tx.orm.public.StockMovement.create({
          inventoryItemId: existing.inventoryItemId,
          type: 'RESERVATION_RELEASE',
          quantityDelta: existing.quantity,
          quantityAfter: Math.max(
            0,
            (existing.inventoryItem?.quantityOnHand ?? 0) - nextReserved,
          ),
          note: `Expiration réservation ${existing.pickupCode}`,
        });

        return { kind: 'expired' };
      }

      const nextOnHand = Math.max(
        0,
        (existing.inventoryItem?.quantityOnHand ?? 0) - existing.quantity,
      );
      const nextReserved = Math.max(
        0,
        (existing.inventoryItem?.quantityReserved ?? 0) - existing.quantity,
      );

      await tx.orm.public.PharmacyInventoryItem.where({
        id: existing.inventoryItemId,
      }).updateFirst({
        quantityOnHand: nextOnHand,
        quantityReserved: nextReserved,
      });

      const updated = await tx.orm.public.Reservation.where({
        id: existing.id,
      }).updateFirst({
        status: 'COMPLETED',
        confirmedAt: existing.confirmedAt ?? now,
        confirmedByUserId: existing.confirmedByUserId ?? input.actorUserId,
        dispensedAt: now,
        dispensedByUserId: input.actorUserId,
      });

      await tx.orm.public.StockMovement.create({
        inventoryItemId: existing.inventoryItemId,
        actorId: input.actorUserId,
        type: 'RESERVATION_DISPENSE',
        quantityDelta: -existing.quantity,
        quantityAfter: nextOnHand,
        note: `Remise au comptoir ${existing.pickupCode}`,
      });

      await tx.orm.public.AuditLog.create({
        actorId: input.actorUserId,
        action: 'PHARMACY_RESERVATION_DISPENSED',
        entityType: 'Pharmacy',
        entityId: input.pharmacyId,
        metadata: {
          reservationId: existing.id,
          pickupCode: existing.pickupCode,
          quantity: existing.quantity,
        },
      });

      return {
        kind: 'ok',
        reservation: mapReservationRow({
          ...existing,
          status: updated?.status ?? 'COMPLETED',
          confirmedAt: updated?.confirmedAt ?? existing.confirmedAt ?? now,
          dispensedAt: updated?.dispensedAt ?? now,
        }),
      };
    });
  }
}

function normalizePickupCode(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 6) {
    return `${digits.slice(0, 3)}-${digits.slice(3)}`;
  }
  return raw.trim();
}

async function generateUniquePickupCode(
  tx: Parameters<Parameters<PrismaService['db']['transaction']>[0]>[0],
  pharmacyId: string,
): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = `${randomInt(100, 999)}-${randomInt(100, 999)}`;
    const existing = await tx.orm.public.Reservation.where({
      pharmacyId,
      pickupCode: code,
    })
      .where((r) => r.status.in(['PENDING', 'READY']))
      .first();
    if (!existing) {
      return code;
    }
  }
  return `${randomInt(100, 999)}-${randomInt(100, 999)}`;
}

function mapReservationRow(row: {
  id: string;
  pharmacyId: string;
  inventoryItemId: string;
  patientName: string;
  patientPhone: string | null;
  pickupCode: string;
  quantity: number;
  unitPriceFcfa: number;
  totalPriceFcfa: number;
  status: string;
  expiresAt: Date;
  confirmedAt: Date | null;
  dispensedAt: Date | null;
  createdAt: Date;
  inventoryItem: {
    medicine: {
      brandName: string;
      packaging: string;
      requiresPrescription: boolean;
    };
  } | null;
}): PharmacyReservationRecord {
  return {
    id: row.id,
    pharmacyId: row.pharmacyId,
    inventoryItemId: row.inventoryItemId,
    medicineName: row.inventoryItem?.medicine.brandName ?? '',
    packaging: row.inventoryItem?.medicine.packaging ?? '',
    requiresPrescription: row.inventoryItem?.medicine.requiresPrescription ?? false,
    patientName: row.patientName,
    patientPhone: row.patientPhone,
    pickupCode: row.pickupCode,
    quantity: row.quantity,
    unitPriceFcfa: row.unitPriceFcfa,
    totalPriceFcfa: row.totalPriceFcfa,
    status: row.status as ReservationStatusValue,
    expiresAt: row.expiresAt,
    confirmedAt: row.confirmedAt,
    dispensedAt: row.dispensedAt,
    createdAt: row.createdAt,
  };
}
