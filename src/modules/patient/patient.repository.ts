import { randomInt } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';
import type {
  DayOfWeekValue,
  ScheduleTypeValue,
} from '../pharmacies/dto/create-pharmacy.dto.js';
import type { ReservationStatusValue } from '../pharmacies/dto/pharmacy-reservation.dto.js';

export interface PublicOfferRecord {
  inventoryItemId: string;
  pharmacyId: string;
  pharmacyName: string;
  city: string;
  neighborhood: string;
  landmark: string;
  counterPhone: string;
  schedules: Array<{
    type: ScheduleTypeValue;
    dayOfWeek: DayOfWeekValue;
    openTime: string;
    closeTime: string;
  }>;
  medicineId: string;
  brandName: string;
  dci: string;
  dosage: string;
  form: string;
  laboratory: string;
  packaging: string;
  requiresPrescription: boolean;
  priceFcfa: number;
  quantityAvailable: number;
}

export interface PublicPharmacyRecord {
  id: string;
  name: string;
  city: string;
  neighborhood: string;
  landmark: string;
  counterPhone: string;
  schedules: Array<{
    type: ScheduleTypeValue;
    dayOfWeek: DayOfWeekValue;
    openTime: string;
    closeTime: string;
  }>;
  offers: PublicOfferRecord[];
}

export interface PatientReservationRecord {
  id: string;
  pharmacyId: string;
  pharmacyName: string;
  pharmacyCity: string;
  pharmacyNeighborhood: string;
  pharmacyLandmark: string;
  pharmacyCounterPhone: string;
  inventoryItemId: string;
  medicineName: string;
  packaging: string;
  requiresPrescription: boolean;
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

export interface PatientRepository {
  findActiveOffers(): Promise<PublicOfferRecord[]>;
  findActivePharmacies(): Promise<PublicPharmacyRecord[]>;
  findPublicPharmacyById(pharmacyId: string): Promise<PublicPharmacyRecord | null>;
  createPatientReservation(input: {
    patientUserId: string;
    patientName: string;
    patientPhone: string;
    pharmacyId: string;
    inventoryItemId: string;
    quantity: number;
    notes: string | null;
  }): Promise<
    | { kind: 'ok'; reservation: PatientReservationRecord }
    | { kind: 'pharmacy-not-found' }
    | { kind: 'item-not-found' }
    | { kind: 'insufficient-stock'; quantityAvailable: number }
  >;
  findPatientReservations(patientUserId: string): Promise<PatientReservationRecord[]>;
  findPatientReservationById(
    patientUserId: string,
    reservationId: string,
  ): Promise<PatientReservationRecord | null>;
  cancelPatientReservation(input: {
    patientUserId: string;
    reservationId: string;
  }): Promise<
    | { kind: 'ok'; reservation: PatientReservationRecord }
    | { kind: 'not-found' }
    | { kind: 'invalid-status' }
  >;
}

export const PATIENT_REPOSITORY = Symbol('PATIENT_REPOSITORY');

@Injectable()
export class PrismaPatientRepository implements PatientRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findActiveOffers(): Promise<PublicOfferRecord[]> {
    const rows = await this.prisma.db.orm.public.PharmacyInventoryItem.where({})
      .include('medicine')
      .include('pharmacy', (p) => p.include('schedules'))
      .all();

    return rows
      .filter(
        (row) =>
          row.pharmacy &&
          row.pharmacy.status === 'ACTIVE' &&
          row.medicine &&
          row.medicine.isActive &&
          row.quantityOnHand - row.quantityReserved > 0,
      )
      .map((row) => ({
        inventoryItemId: row.id,
        pharmacyId: row.pharmacyId,
        pharmacyName: row.pharmacy!.name,
        city: row.pharmacy!.city,
        neighborhood: row.pharmacy!.neighborhood,
        landmark: row.pharmacy!.landmark,
        counterPhone: row.pharmacy!.counterPhone,
        schedules: (row.pharmacy!.schedules ?? []).map((s) => ({
          type: s.type as ScheduleTypeValue,
          dayOfWeek: s.dayOfWeek as DayOfWeekValue,
          openTime: s.openTime,
          closeTime: s.closeTime,
        })),
        medicineId: row.medicineId,
        brandName: row.medicine!.brandName,
        dci: row.medicine!.dci,
        dosage: row.medicine!.dosage,
        form: row.medicine!.form,
        laboratory: row.medicine!.laboratory,
        packaging: row.medicine!.packaging,
        requiresPrescription: row.medicine!.requiresPrescription,
        priceFcfa: row.priceFcfa,
        quantityAvailable: Math.max(0, row.quantityOnHand - row.quantityReserved),
      }));
  }

  async findActivePharmacies(): Promise<PublicPharmacyRecord[]> {
    const pharmacies = await this.prisma.db.orm.public.Pharmacy.where({
      status: 'ACTIVE',
    })
      .include('schedules')
      .include('inventoryItems', (item) => item.include('medicine'))
      .orderBy((p) => p.name.asc())
      .all();

    return pharmacies.map((p) => mapPublicPharmacy(p));
  }

  async findPublicPharmacyById(
    pharmacyId: string,
  ): Promise<PublicPharmacyRecord | null> {
    const pharmacy = await this.prisma.db.orm.public.Pharmacy.where({
      id: pharmacyId,
      status: 'ACTIVE',
    })
      .include('schedules')
      .include('inventoryItems', (item) => item.include('medicine'))
      .first();

    return pharmacy ? mapPublicPharmacy(pharmacy) : null;
  }

  async createPatientReservation(input: {
    patientUserId: string;
    patientName: string;
    patientPhone: string;
    pharmacyId: string;
    inventoryItemId: string;
    quantity: number;
    notes: string | null;
  }): Promise<
    | { kind: 'ok'; reservation: PatientReservationRecord }
    | { kind: 'pharmacy-not-found' }
    | { kind: 'item-not-found' }
    | { kind: 'insufficient-stock'; quantityAvailable: number }
  > {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 2 * 60 * 60 * 1000);

    return this.prisma.db.transaction(async (tx) => {
      const pharmacy = await tx.orm.public.Pharmacy.where({
        id: input.pharmacyId,
        status: 'ACTIVE',
      }).first();

      if (!pharmacy) {
        return { kind: 'pharmacy-not-found' };
      }

      const item = await tx.orm.public.PharmacyInventoryItem.where({
        id: input.inventoryItemId,
        pharmacyId: input.pharmacyId,
      })
        .include('medicine')
        .first();

      if (!item || !item.medicine || !item.medicine.isActive) {
        return { kind: 'item-not-found' };
      }

      const available = Math.max(0, item.quantityOnHand - item.quantityReserved);
      if (available < input.quantity) {
        return { kind: 'insufficient-stock', quantityAvailable: available };
      }

      const nextReserved = item.quantityReserved + input.quantity;
      await tx.orm.public.PharmacyInventoryItem.where({
        id: item.id,
      }).updateFirst({
        quantityReserved: nextReserved,
      });

      const pickupCode = await generatePickupCode(tx, input.pharmacyId);
      const totalPriceFcfa = item.priceFcfa * input.quantity;

      const created = await tx.orm.public.Reservation.create({
        pharmacyId: input.pharmacyId,
        inventoryItemId: item.id,
        patientUserId: input.patientUserId,
        createdByUserId: input.patientUserId,
        patientName: input.patientName,
        patientPhone: input.patientPhone,
        pickupCode,
        quantity: input.quantity,
        unitPriceFcfa: item.priceFcfa,
        totalPriceFcfa,
        status: 'PENDING',
        expiresAt,
        notes: input.notes,
      });

      await tx.orm.public.StockMovement.create({
        inventoryItemId: item.id,
        actorId: input.patientUserId,
        type: 'RESERVATION_HOLD',
        quantityDelta: -input.quantity,
        quantityAfter: Math.max(0, item.quantityOnHand - nextReserved),
        note: `Réservation patient ${pickupCode}`,
      });

      await tx.orm.public.AuditLog.create({
        actorId: input.patientUserId,
        action: 'PATIENT_RESERVATION_CREATED',
        entityType: 'Reservation',
        entityId: created.id,
        metadata: {
          pharmacyId: input.pharmacyId,
          pickupCode,
          quantity: input.quantity,
        },
      });

      return {
        kind: 'ok',
        reservation: {
          id: created.id,
          pharmacyId: pharmacy.id,
          pharmacyName: pharmacy.name,
          pharmacyCity: pharmacy.city,
          pharmacyNeighborhood: pharmacy.neighborhood,
          pharmacyLandmark: pharmacy.landmark,
          pharmacyCounterPhone: pharmacy.counterPhone,
          inventoryItemId: created.inventoryItemId,
          medicineName: item.medicine.brandName,
          packaging: item.medicine.packaging,
          requiresPrescription: item.medicine.requiresPrescription,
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

  private async expireOverdueForPatient(
    patientUserId: string,
    now: Date,
  ): Promise<void> {
    await this.prisma.db.transaction(async (tx) => {
      const overdue = await tx.orm.public.Reservation.where({
        patientUserId,
      })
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

  async findPatientReservations(
    patientUserId: string,
  ): Promise<PatientReservationRecord[]> {
    const now = new Date();
    await this.expireOverdueForPatient(patientUserId, now);

    const rows = await this.prisma.db.orm.public.Reservation.where({
      patientUserId,
    })
      .include('pharmacy')
      .include('inventoryItem', (item) => item.include('medicine'))
      .orderBy((r) => r.createdAt.desc())
      .all();

    return rows.map(mapPatientReservationRow);
  }

  async findPatientReservationById(
    patientUserId: string,
    reservationId: string,
  ): Promise<PatientReservationRecord | null> {
    const now = new Date();
    await this.expireOverdueForPatient(patientUserId, now);

    const row = await this.prisma.db.orm.public.Reservation.where({
      id: reservationId,
      patientUserId,
    })
      .include('pharmacy')
      .include('inventoryItem', (item) => item.include('medicine'))
      .first();

    return row ? mapPatientReservationRow(row) : null;
  }

  async cancelPatientReservation(input: {
    patientUserId: string;
    reservationId: string;
  }): Promise<
    | { kind: 'ok'; reservation: PatientReservationRecord }
    | { kind: 'not-found' }
    | { kind: 'invalid-status' }
  > {
    const now = new Date();
    return this.prisma.db.transaction(async (tx) => {
      const existing = await tx.orm.public.Reservation.where({
        id: input.reservationId,
        patientUserId: input.patientUserId,
      })
        .include('pharmacy')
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
        status: 'CANCELLED',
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
        actorId: input.patientUserId,
        type: 'RESERVATION_RELEASE',
        quantityDelta: existing.quantity,
        quantityAfter: Math.max(
          0,
          (existing.inventoryItem?.quantityOnHand ?? 0) - nextReserved,
        ),
        note: `Annulation patient ${existing.pickupCode}`,
      });

      await tx.orm.public.AuditLog.create({
        actorId: input.patientUserId,
        action: 'PATIENT_RESERVATION_CANCELLED',
        entityType: 'Reservation',
        entityId: existing.id,
        metadata: {
          pharmacyId: existing.pharmacyId,
          pickupCode: existing.pickupCode,
        },
      });

      return {
        kind: 'ok',
        reservation: mapPatientReservationRow({
          ...existing,
          status: updated?.status ?? 'CANCELLED',
        }),
      };
    });
  }
}

async function generatePickupCode(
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

function mapPublicPharmacy(p: {
  id: string;
  name: string;
  city: string;
  neighborhood: string;
  landmark: string;
  counterPhone: string;
  schedules?: Array<{
    type: string;
    dayOfWeek: string;
    openTime: string;
    closeTime: string;
  }>;
  inventoryItems?: Array<{
    id: string;
    medicineId: string;
    priceFcfa: number;
    quantityOnHand: number;
    quantityReserved: number;
    medicine: {
      brandName: string;
      dci: string;
      dosage: string;
      form: string;
      laboratory: string;
      packaging: string;
      requiresPrescription: boolean;
      isActive: boolean;
    } | null;
  }>;
}): PublicPharmacyRecord {
  const schedules = (p.schedules ?? []).map((s) => ({
    type: s.type as ScheduleTypeValue,
    dayOfWeek: s.dayOfWeek as DayOfWeekValue,
    openTime: s.openTime,
    closeTime: s.closeTime,
  }));

  const offers: PublicOfferRecord[] = (p.inventoryItems ?? [])
    .filter(
      (item) =>
        item.medicine &&
        item.medicine.isActive &&
        item.quantityOnHand - item.quantityReserved > 0,
    )
    .map((item) => ({
      inventoryItemId: item.id,
      pharmacyId: p.id,
      pharmacyName: p.name,
      city: p.city,
      neighborhood: p.neighborhood,
      landmark: p.landmark,
      counterPhone: p.counterPhone,
      schedules,
      medicineId: item.medicineId,
      brandName: item.medicine!.brandName,
      dci: item.medicine!.dci,
      dosage: item.medicine!.dosage,
      form: item.medicine!.form,
      laboratory: item.medicine!.laboratory,
      packaging: item.medicine!.packaging,
      requiresPrescription: item.medicine!.requiresPrescription,
      priceFcfa: item.priceFcfa,
      quantityAvailable: Math.max(0, item.quantityOnHand - item.quantityReserved),
    }));

  return {
    id: p.id,
    name: p.name,
    city: p.city,
    neighborhood: p.neighborhood,
    landmark: p.landmark,
    counterPhone: p.counterPhone,
    schedules,
    offers,
  };
}

function mapPatientReservationRow(row: {
  id: string;
  pharmacyId: string;
  inventoryItemId: string;
  pickupCode: string;
  quantity: number;
  unitPriceFcfa: number;
  totalPriceFcfa: number;
  status: string;
  expiresAt: Date;
  confirmedAt: Date | null;
  dispensedAt: Date | null;
  createdAt: Date;
  pharmacy: {
    name: string;
    city: string;
    neighborhood: string;
    landmark: string;
    counterPhone: string;
  } | null;
  inventoryItem: {
    medicine: {
      brandName: string;
      packaging: string;
      requiresPrescription: boolean;
    } | null;
  } | null;
}): PatientReservationRecord {
  return {
    id: row.id,
    pharmacyId: row.pharmacyId,
    pharmacyName: row.pharmacy?.name ?? '',
    pharmacyCity: row.pharmacy?.city ?? '',
    pharmacyNeighborhood: row.pharmacy?.neighborhood ?? '',
    pharmacyLandmark: row.pharmacy?.landmark ?? '',
    pharmacyCounterPhone: row.pharmacy?.counterPhone ?? '',
    inventoryItemId: row.inventoryItemId,
    medicineName: row.inventoryItem?.medicine?.brandName ?? '',
    packaging: row.inventoryItem?.medicine?.packaging ?? '',
    requiresPrescription:
      row.inventoryItem?.medicine?.requiresPrescription ?? false,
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
