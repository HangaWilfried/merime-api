import { Injectable } from '@nestjs/common';
import { PharmaciesService } from '../../pharmacies/services/pharmacies.service.js';
import type {
  AdminDailyCountDto,
  AdminDashboardDto,
} from '../dto/admin-dashboard.dto.js';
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
  constructor(private readonly pharmaciesService: PharmaciesService) {}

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
}
