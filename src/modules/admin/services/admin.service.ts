import { Injectable } from '@nestjs/common';
import { CatalogService } from '../../catalog/catalog.service.js';
import { PharmaciesService } from '../../pharmacies/services/pharmacies.service.js';
import type {
  AdminCatalogItemDto,
  AdminCatalogListResponseDto,
  AdminCatalogQueryDto,
  AdminCreateMedicineDto,
  AdminUpdateMedicineDto,
} from '../dto/admin-catalog.dto.js';
import type {
  AdminDailyCountDto,
  AdminDashboardDto,
} from '../dto/admin-dashboard.dto.js';
import type {
  AdminPharmacyDetailDto,
  AdminReviewPharmacyDocumentDto,
  AdminReviewPharmacyDocumentResponseDto,
  AdminSuspendPharmacyDto,
  PharmacySuspensionReasonValue,
} from '../dto/admin-pharmacy-detail.dto.js';
import type { AdminPendingPharmaciesResponseDto } from '../dto/admin-pending-pharmacies.dto.js';
import type {
  AdminPharmaciesListResponseDto,
  AdminPharmaciesQueryDto,
} from '../dto/admin-pharmacies-list.dto.js';
import type {
  AdminPharmacyDossierDto,
  AdminPharmacyStatusResponseDto,
  AdminRejectPharmacyDto,
  AdminRequestPhotoDto,
} from '../dto/admin-pharmacy-dossier.dto.js';

function buildEmptySevenDaySeries(): AdminDailyCountDto[] {
  const days: AdminDailyCountDto[] = [];
  const today = new Date();
  for (let offset = 6; offset >= 0; offset -= 1) {
    const day = new Date(today);
    day.setUTCDate(today.getUTCDate() - offset);
    days.push({
      date: day.toISOString().slice(0, 10),
      count: 0,
    });
  }
  return days;
}

@Injectable()
export class AdminService {
  constructor(
    private readonly pharmaciesService: PharmaciesService,
    private readonly catalogService: CatalogService,
  ) {}

  async getDashboard(): Promise<AdminDashboardDto> {
    const stats = await this.pharmaciesService.getAdminPharmacyStats();

    return {
      pendingApplicationsCount: stats.pendingCount,
      activePharmaciesCount: stats.activeCount,
      suspendedPharmaciesCount: stats.suspendedCount,
      searches7d: 0,
      reservations7d: 0,
      reservationsByDay: buildEmptySevenDaySeries(),
      recentPendingPharmacies: stats.recentPending.map((pharmacy) => ({
        id: pharmacy.id,
        name: pharmacy.name,
        city: pharmacy.city,
        neighborhood: pharmacy.neighborhood,
        status: pharmacy.status,
        createdAt: pharmacy.createdAt.toISOString(),
      })),
      unreadNotificationsCount: 0,
    };
  }

  async listPendingPharmacies(): Promise<AdminPendingPharmaciesResponseDto> {
    const pending = await this.pharmaciesService.listPendingPharmacies();

    return {
      total: pending.length,
      items: pending.map((pharmacy) => ({
        id: pharmacy.id,
        name: pharmacy.name,
        city: pharmacy.city,
        neighborhood: pharmacy.neighborhood,
        counterPhone: pharmacy.counterPhone,
        status: pharmacy.status,
        createdAt: pharmacy.createdAt.toISOString(),
      })),
    };
  }

  async listAdminPharmacies(
    query: AdminPharmaciesQueryDto,
  ): Promise<AdminPharmaciesListResponseDto> {
    const result = await this.pharmaciesService.listAdminPharmacies(query);

    return {
      total: result.items.length,
      items: result.items.map((pharmacy) => ({
        id: pharmacy.id,
        name: pharmacy.name,
        city: pharmacy.city,
        neighborhood: pharmacy.neighborhood,
        counterPhone: pharmacy.counterPhone,
        status: pharmacy.status,
        createdAt: pharmacy.createdAt.toISOString(),
      })),
      cities: result.cities,
      neighborhoods: result.neighborhoods,
    };
  }

  async getPharmacyDossier(id: string): Promise<AdminPharmacyDossierDto> {
    const dossier = await this.pharmaciesService.getPharmacyDossier(id);

    return {
      ...dossier,
      createdAt: dossier.createdAt.toISOString(),
    };
  }

  approvePharmacy(
    id: string,
    adminUserId: string,
  ): Promise<AdminPharmacyStatusResponseDto> {
    return this.pharmaciesService.approvePharmacy(id, adminUserId);
  }

  requestPharmacyPhoto(
    id: string,
    adminUserId: string,
    payload: AdminRequestPhotoDto,
  ): Promise<AdminPharmacyStatusResponseDto> {
    return this.pharmaciesService.requestPharmacyPhoto(id, adminUserId, payload);
  }

  rejectPharmacy(
    id: string,
    adminUserId: string,
    payload: AdminRejectPharmacyDto,
  ): Promise<AdminPharmacyStatusResponseDto> {
    return this.pharmaciesService.rejectPharmacy(id, adminUserId, payload);
  }

  async listCatalog(
    query: AdminCatalogQueryDto,
  ): Promise<AdminCatalogListResponseDto> {
    const medicines = await this.catalogService.listMedicines(query);

    return {
      total: medicines.length,
      items: medicines.map((medicine) => ({
        id: medicine.id,
        brandName: medicine.brandName,
        dci: medicine.dci,
        dosage: medicine.dosage,
        form: medicine.form,
        laboratory: medicine.laboratory,
        packaging: medicine.packaging,
        requiresPrescription: medicine.requiresPrescription,
        isActive: medicine.isActive,
        createdAt: medicine.createdAt.toISOString(),
      })),
    };
  }

  async getCatalogMedicine(id: string): Promise<AdminCatalogItemDto> {
    const medicine = await this.catalogService.getMedicineById(id);
    return {
      id: medicine.id,
      brandName: medicine.brandName,
      dci: medicine.dci,
      dosage: medicine.dosage,
      form: medicine.form,
      laboratory: medicine.laboratory,
      packaging: medicine.packaging,
      requiresPrescription: medicine.requiresPrescription,
      isActive: medicine.isActive,
      createdAt: medicine.createdAt.toISOString(),
    };
  }

  async createCatalogMedicine(
    adminUserId: string,
    payload: AdminCreateMedicineDto,
  ): Promise<AdminCatalogItemDto> {
    const medicine = await this.catalogService.createMedicine({
      adminUserId,
      brandName: payload.brandName,
      dci: payload.dci,
      dosage: payload.dosage,
      form: payload.form,
      laboratory: payload.laboratory,
      packaging: payload.packaging,
      requiresPrescription: payload.requiresPrescription,
      force: payload.force,
    });

    return {
      id: medicine.id,
      brandName: medicine.brandName,
      dci: medicine.dci,
      dosage: medicine.dosage,
      form: medicine.form,
      laboratory: medicine.laboratory,
      packaging: medicine.packaging,
      requiresPrescription: medicine.requiresPrescription,
      isActive: medicine.isActive,
      createdAt: medicine.createdAt.toISOString(),
    };
  }

  async updateCatalogMedicine(
    id: string,
    adminUserId: string,
    payload: AdminUpdateMedicineDto,
  ): Promise<AdminCatalogItemDto> {
    const medicine = await this.catalogService.updateMedicine({
      id,
      adminUserId,
      brandName: payload.brandName,
      dci: payload.dci,
      dosage: payload.dosage,
      form: payload.form,
      laboratory: payload.laboratory,
      packaging: payload.packaging,
      requiresPrescription: payload.requiresPrescription,
      force: payload.force,
    });

    return {
      id: medicine.id,
      brandName: medicine.brandName,
      dci: medicine.dci,
      dosage: medicine.dosage,
      form: medicine.form,
      laboratory: medicine.laboratory,
      packaging: medicine.packaging,
      requiresPrescription: medicine.requiresPrescription,
      isActive: medicine.isActive,
      createdAt: medicine.createdAt.toISOString(),
    };
  }

  async setCatalogMedicineActive(
    id: string,
    adminUserId: string,
    isActive: boolean,
  ): Promise<AdminCatalogItemDto> {
    const medicine = await this.catalogService.setMedicineActive({
      id,
      adminUserId,
      isActive,
    });

    return {
      id: medicine.id,
      brandName: medicine.brandName,
      dci: medicine.dci,
      dosage: medicine.dosage,
      form: medicine.form,
      laboratory: medicine.laboratory,
      packaging: medicine.packaging,
      requiresPrescription: medicine.requiresPrescription,
      isActive: medicine.isActive,
      createdAt: medicine.createdAt.toISOString(),
    };
  }

  async getAdminPharmacyDetail(id: string): Promise<AdminPharmacyDetailDto> {
    const detail = await this.pharmaciesService.getAdminPharmacyDetail(id);

    return {
      id: detail.id,
      name: detail.name,
      city: detail.city,
      neighborhood: detail.neighborhood,
      landmark: detail.landmark,
      counterPhone: detail.counterPhone,
      pharmacistName: detail.pharmacistName,
      onpcNumber: detail.onpcNumber,
      status: detail.status,
      createdAt: detail.createdAt.toISOString(),
      productsCount: 0,
      reservations30d: 0,
      membersCount: detail.membersCount,
      verifiedAt: detail.verifiedAt ? detail.verifiedAt.toISOString() : null,
      suspendedAt: detail.suspendedAt ? detail.suspendedAt.toISOString() : null,
      suspensionReasonCode:
        detail.suspensionReasonCode as PharmacySuspensionReasonValue | null,
      suspensionCustomReason: detail.suspensionCustomReason,
      documents: detail.documents,
    };
  }

  reviewPharmacyDocument(
    pharmacyId: string,
    documentId: string,
    adminUserId: string,
    payload: AdminReviewPharmacyDocumentDto,
  ): Promise<AdminReviewPharmacyDocumentResponseDto> {
    return this.pharmaciesService.reviewPharmacyDocument({
      pharmacyId,
      documentId,
      adminUserId,
      status: payload.status,
      reason: payload.reason,
    });
  }

  suspendAdminPharmacy(
    id: string,
    adminUserId: string,
    payload: AdminSuspendPharmacyDto,
  ): Promise<AdminPharmacyStatusResponseDto> {
    return this.pharmaciesService.suspendAdminPharmacy(id, adminUserId, payload);
  }

  reactivateAdminPharmacy(
    id: string,
    adminUserId: string,
  ): Promise<AdminPharmacyStatusResponseDto> {
    return this.pharmaciesService.reactivateAdminPharmacy(id, adminUserId);
  }
}
