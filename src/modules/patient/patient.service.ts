import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DayOfWeekValue, ScheduleTypeValue } from '../pharmacies/dto/create-pharmacy.dto.js';
import { PaymentsService } from '../payments/payments.service.js';
import type {
  CreatePatientReservationDto,
  PatientGuardPharmaciesResponseDto,
  PatientMedicineOfferDto,
  PatientMedicineSearchResponseDto,
  PatientPharmacyDetailDto,
  PatientReservationDto,
  PatientReservationListResponseDto,
} from './dto/patient.dto.js';
import {
  PATIENT_REPOSITORY,
  type PatientRepository,
  type PatientReservationRecord,
  type PublicOfferRecord,
} from './patient.repository.js';

@Injectable()
export class PatientService {
  constructor(
    @Inject(PATIENT_REPOSITORY)
    private readonly patientRepository: PatientRepository,
    private readonly paymentsService: PaymentsService,
  ) {}

  async searchMedicineOffers(filter: {
    q?: string;
    city?: string;
    neighborhood?: string;
    guardOnly?: boolean;
    requiresPrescription?: boolean;
    unlockToken?: string;
  }): Promise<PatientMedicineSearchResponseDto> {
    const [offers, unlocked] = await Promise.all([
      this.patientRepository.findActiveOffers(),
      this.paymentsService.verifyUnlockToken(filter.unlockToken),
    ]);
    const now = new Date();

    const cities = Array.from(new Set(offers.map((o) => o.city))).sort();
    const neighborhoods = Array.from(
      new Set(
        offers
          .filter((o) => !filter.city || o.city === filter.city)
          .map((o) => o.neighborhood),
      ),
    ).sort();

    const normalizedSearch = filter.q?.trim().toLowerCase() ?? '';

    const mapped: PatientMedicineOfferDto[] = offers
      .map((o) => mapOfferWithSchedule(o, now))
      .filter((o) => {
        if (filter.city && o.city !== filter.city) return false;
        if (filter.neighborhood && o.neighborhood !== filter.neighborhood) {
          return false;
        }
        if (filter.guardOnly && !o.isOnGuardNow) return false;
        if (
          filter.requiresPrescription !== undefined &&
          o.requiresPrescription !== filter.requiresPrescription
        ) {
          return false;
        }
        if (normalizedSearch.length > 0) {
          const haystack =
            `${o.brandName} ${o.dci} ${o.pharmacyName} ${o.neighborhood} ${o.city}`.toLowerCase();
          if (!haystack.includes(normalizedSearch)) return false;
        }
        return true;
      });

    return {
      unlocked,
      availableOffersCount: mapped.length,
      items: unlocked ? mapped : [],
      cities,
      neighborhoods,
    };
  }

  async listGuardPharmacies(filter: {
    q?: string;
    city?: string;
    neighborhood?: string;
  }): Promise<PatientGuardPharmaciesResponseDto> {
    const pharmacies = await this.patientRepository.findActivePharmacies();
    const now = new Date();

    const guardPharmacies = pharmacies.filter((p) =>
      p.schedules.some((s) => s.type === ScheduleTypeValue.GUARD),
    );

    const cities = Array.from(new Set(guardPharmacies.map((p) => p.city))).sort();
    const neighborhoods = Array.from(
      new Set(
        guardPharmacies
          .filter((p) => !filter.city || p.city === filter.city)
          .map((p) => p.neighborhood),
      ),
    ).sort();

    const normalizedSearch = filter.q?.trim().toLowerCase() ?? '';

    const items = guardPharmacies
      .filter((p) => {
        if (filter.city && p.city !== filter.city) return false;
        if (filter.neighborhood && p.neighborhood !== filter.neighborhood) {
          return false;
        }
        if (normalizedSearch.length > 0) {
          const haystack =
            `${p.name} ${p.city} ${p.neighborhood} ${p.landmark}`.toLowerCase();
          if (!haystack.includes(normalizedSearch)) return false;
        }
        return true;
      })
      .map((p) => {
        const status = computeScheduleFlags(p.schedules, now);
        const guardScheduleLabels = p.schedules
          .filter((s) => s.type === ScheduleTypeValue.GUARD)
          .map((s) => `${s.dayOfWeek} ${s.openTime}–${s.closeTime}`);
        return {
          id: p.id,
          name: p.name,
          city: p.city,
          neighborhood: p.neighborhood,
          landmark: p.landmark,
          counterPhone: p.counterPhone,
          isOpenNow: status.isOpenNow,
          isOnGuardNow: status.isOnGuardNow,
          guardScheduleLabels,
          availableProductsCount: p.offers.length,
        };
      });

    return { items, cities, neighborhoods };
  }

  async getPublicPharmacyDetail(
    pharmacyId: string,
  ): Promise<PatientPharmacyDetailDto> {
    const pharmacy =
      await this.patientRepository.findPublicPharmacyById(pharmacyId);

    if (!pharmacy) {
      throw new NotFoundException({
        code: 'PHARMACY_NOT_FOUND',
        message: 'Pharmacie introuvable ou inactive.',
        details: {},
      });
    }

    const now = new Date();
    const status = computeScheduleFlags(pharmacy.schedules, now);

    return {
      id: pharmacy.id,
      name: pharmacy.name,
      city: pharmacy.city,
      neighborhood: pharmacy.neighborhood,
      landmark: pharmacy.landmark,
      counterPhone: pharmacy.counterPhone,
      isOpenNow: status.isOpenNow,
      isOnGuardNow: status.isOnGuardNow,
      schedules: pharmacy.schedules,
      products: pharmacy.offers.map((o) => mapOfferWithSchedule(o, now)),
    };
  }

  async createReservation(
    user: { id: string; name: string; phone: string },
    payload: CreatePatientReservationDto,
  ): Promise<PatientReservationDto> {
    const result = await this.patientRepository.createPatientReservation({
      patientUserId: user.id,
      patientName: user.name,
      patientPhone: user.phone,
      pharmacyId: payload.pharmacyId,
      inventoryItemId: payload.inventoryItemId,
      quantity: payload.quantity ?? 1,
      notes: payload.notes ?? null,
    });

    if (result.kind === 'pharmacy-not-found') {
      throw new NotFoundException({
        code: 'PHARMACY_NOT_FOUND',
        message: 'Pharmacie introuvable ou inactive.',
        details: {},
      });
    }

    if (result.kind === 'item-not-found') {
      throw new NotFoundException({
        code: 'INVENTORY_ITEM_NOT_FOUND',
        message: 'Médicament introuvable dans cette officine.',
        details: {},
      });
    }

    if (result.kind === 'insufficient-stock') {
      throw new ConflictException({
        code: 'INSUFFICIENT_AVAILABLE_STOCK',
        message: 'Stock disponible insuffisant pour cette quantité.',
        details: { quantityAvailable: result.quantityAvailable },
      });
    }

    return mapReservationDto(result.reservation);
  }

  async listReservations(
    userId: string,
  ): Promise<PatientReservationListResponseDto> {
    const items = await this.patientRepository.findPatientReservations(userId);
    return { items: items.map(mapReservationDto) };
  }

  async getReservation(
    userId: string,
    reservationId: string,
  ): Promise<PatientReservationDto> {
    const record = await this.patientRepository.findPatientReservationById(
      userId,
      reservationId,
    );

    if (!record) {
      throw new NotFoundException({
        code: 'RESERVATION_NOT_FOUND',
        message: 'Réservation introuvable.',
        details: {},
      });
    }

    return mapReservationDto(record);
  }

  async cancelReservation(
    userId: string,
    reservationId: string,
  ): Promise<PatientReservationDto> {
    const result = await this.patientRepository.cancelPatientReservation({
      patientUserId: userId,
      reservationId,
    });

    if (result.kind === 'not-found') {
      throw new NotFoundException({
        code: 'RESERVATION_NOT_FOUND',
        message: 'Réservation introuvable.',
        details: {},
      });
    }

    if (result.kind === 'invalid-status') {
      throw new ConflictException({
        code: 'RESERVATION_INVALID_STATUS',
        message: 'Cette réservation ne peut plus être annulée.',
        details: {},
      });
    }

    return mapReservationDto(result.reservation);
  }
}

const WEEKDAY_MAP: Record<string, DayOfWeekValue> = {
  Monday: DayOfWeekValue.MONDAY,
  Tuesday: DayOfWeekValue.TUESDAY,
  Wednesday: DayOfWeekValue.WEDNESDAY,
  Thursday: DayOfWeekValue.THURSDAY,
  Friday: DayOfWeekValue.FRIDAY,
  Saturday: DayOfWeekValue.SATURDAY,
  Sunday: DayOfWeekValue.SUNDAY,
};

function toMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return (hours ?? 0) * 60 + (minutes ?? 0);
}

function slotMatchesNow(
  slot: { openTime: string; closeTime: string },
  currentMinutes: number,
): boolean {
  const start = toMinutes(slot.openTime);
  const end = toMinutes(slot.closeTime);
  if (end > start) return currentMinutes >= start && currentMinutes < end;
  if (end < start) return currentMinutes >= start || currentMinutes < end;
  return true;
}

function computeScheduleFlags(
  schedules: Array<{
    type: ScheduleTypeValue;
    dayOfWeek: DayOfWeekValue;
    openTime: string;
    closeTime: string;
  }>,
  now: Date,
): { isOpenNow: boolean; isOnGuardNow: boolean } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Africa/Douala',
    weekday: 'long',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const weekdayName =
    parts.find((part) => part.type === 'weekday')?.value ?? 'Monday';
  const hour = Number(parts.find((part) => part.type === 'hour')?.value ?? '0');
  const minute = Number(
    parts.find((part) => part.type === 'minute')?.value ?? '0',
  );
  const currentMinutes = (hour % 24) * 60 + minute;
  const today = WEEKDAY_MAP[weekdayName] ?? DayOfWeekValue.MONDAY;

  const isOnGuardNow = schedules.some(
    (s) =>
      s.type === ScheduleTypeValue.GUARD &&
      s.dayOfWeek === today &&
      slotMatchesNow(s, currentMinutes),
  );
  const isRegularOpen = schedules.some(
    (s) =>
      s.type === ScheduleTypeValue.REGULAR &&
      s.dayOfWeek === today &&
      slotMatchesNow(s, currentMinutes),
  );

  return {
    isOpenNow: isRegularOpen || isOnGuardNow,
    isOnGuardNow,
  };
}

function mapOfferWithSchedule(
  offer: PublicOfferRecord,
  now: Date,
): PatientMedicineOfferDto {
  const flags = computeScheduleFlags(offer.schedules, now);
  return {
    inventoryItemId: offer.inventoryItemId,
    pharmacyId: offer.pharmacyId,
    pharmacyName: offer.pharmacyName,
    city: offer.city,
    neighborhood: offer.neighborhood,
    landmark: offer.landmark,
    counterPhone: offer.counterPhone,
    isOpenNow: flags.isOpenNow,
    isOnGuardNow: flags.isOnGuardNow,
    medicineId: offer.medicineId,
    brandName: offer.brandName,
    dci: offer.dci,
    dosage: offer.dosage,
    form: offer.form,
    laboratory: offer.laboratory,
    packaging: offer.packaging,
    requiresPrescription: offer.requiresPrescription,
    priceFcfa: offer.priceFcfa,
    quantityAvailable: offer.quantityAvailable,
  };
}

function mapReservationDto(
  record: PatientReservationRecord,
): PatientReservationDto {
  return {
    id: record.id,
    pharmacyId: record.pharmacyId,
    pharmacyName: record.pharmacyName,
    pharmacyCity: record.pharmacyCity,
    pharmacyNeighborhood: record.pharmacyNeighborhood,
    pharmacyLandmark: record.pharmacyLandmark,
    pharmacyCounterPhone: record.pharmacyCounterPhone,
    inventoryItemId: record.inventoryItemId,
    medicineName: record.medicineName,
    packaging: record.packaging,
    requiresPrescription: record.requiresPrescription,
    pickupCode: record.pickupCode,
    quantity: record.quantity,
    unitPriceFcfa: record.unitPriceFcfa,
    totalPriceFcfa: record.totalPriceFcfa,
    status: record.status,
    expiresAt: record.expiresAt.toISOString(),
    confirmedAt: record.confirmedAt ? record.confirmedAt.toISOString() : null,
    dispensedAt: record.dispensedAt ? record.dispensedAt.toISOString() : null,
    createdAt: record.createdAt.toISOString(),
  };
}
