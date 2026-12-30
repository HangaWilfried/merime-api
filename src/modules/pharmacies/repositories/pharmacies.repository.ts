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

export interface PharmaciesRepository {
  createPharmacy(input: CreatePharmacyInput): Promise<CreatedPharmacyRecord>;
  findPharmaciesByUserId(userId: string): Promise<UserPharmacySummary[]>;
  findAdminPharmacyStats(): Promise<AdminPharmacyStats>;
  findPendingPharmacies(): Promise<PendingPharmacySummary[]>;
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
}
