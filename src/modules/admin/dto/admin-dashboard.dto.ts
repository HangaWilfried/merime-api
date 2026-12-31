import { ApiProperty } from '@nestjs/swagger';
import { PharmacyStatusValue } from '../../pharmacies/dto/pharmacy-response.dto.js';

export class AdminDailyCountDto {
  @ApiProperty({ example: '2026-12-30' })
  date!: string;

  @ApiProperty({ example: 0 })
  count!: number;
}

export class AdminPendingPharmacyItemDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Pharmacie Saint-Luc' })
  name!: string;

  @ApiProperty({ example: 'Douala' })
  city!: string;

  @ApiProperty({ example: 'Akwa' })
  neighborhood!: string;

  @ApiProperty({ enum: PharmacyStatusValue })
  status!: PharmacyStatusValue;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;
}

export class AdminDashboardDto {
  @ApiProperty({ example: 3 })
  pendingApplicationsCount!: number;

  @ApiProperty({ example: 142 })
  activePharmaciesCount!: number;

  @ApiProperty({ example: 4 })
  suspendedPharmaciesCount!: number;

  @ApiProperty({ example: 0 })
  searches7d!: number;

  @ApiProperty({ example: 0 })
  reservations7d!: number;

  @ApiProperty({ type: [AdminDailyCountDto] })
  reservationsByDay!: AdminDailyCountDto[];

  @ApiProperty({ type: [AdminPendingPharmacyItemDto] })
  recentPendingPharmacies!: AdminPendingPharmacyItemDto[];

  @ApiProperty({ example: 0 })
  unreadNotificationsCount!: number;
}
