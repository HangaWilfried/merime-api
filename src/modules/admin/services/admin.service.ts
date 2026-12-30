import { Injectable } from '@nestjs/common';
import { PharmaciesService } from '../../pharmacies/services/pharmacies.service.js';
import type {
  AdminDailyCountDto,
  AdminDashboardDto,
} from '../dto/admin-dashboard.dto.js';
import type { AdminPendingPharmaciesResponseDto } from '../dto/admin-pending-pharmacies.dto.js';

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
}
