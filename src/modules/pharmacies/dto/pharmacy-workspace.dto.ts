import { ApiProperty } from '@nestjs/swagger';
import {
  PharmacyRoleValue,
  PharmacyStatusValue,
} from './pharmacy-response.dto.js';

export class PharmacyWorkspacePharmacyDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  city!: string;

  @ApiProperty()
  neighborhood!: string;

  @ApiProperty({ enum: PharmacyStatusValue })
  status!: PharmacyStatusValue;

  @ApiProperty({ enum: PharmacyRoleValue })
  role!: PharmacyRoleValue;
}

export class PharmacyWorkspaceKpisDto {
  @ApiProperty({ example: 0 })
  pendingConfirmationsCount!: number;

  @ApiProperty({ example: 0 })
  readyPickupsCount!: number;
}

export class PharmacyWorkspaceModulesDto {
  @ApiProperty({ example: 0 })
  productsCount!: number;

  @ApiProperty({ example: 0 })
  lowStockAlertsCount!: number;

  @ApiProperty({ example: 1 })
  membersCount!: number;
}

export class PharmacyWorkspacePendingReservationDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  medicineLabel!: string;

  @ApiProperty()
  patientName!: string;

  @ApiProperty()
  quantity!: number;

  @ApiProperty()
  totalPriceFcfa!: number;

  @ApiProperty({ enum: ['PENDING_CONFIRMATION', 'READY_FOR_PICKUP'] })
  status!: 'PENDING_CONFIRMATION' | 'READY_FOR_PICKUP';

  @ApiProperty({ type: String, nullable: true })
  pickupCode!: string | null;

  @ApiProperty({ format: 'date-time' })
  expiresAt!: string;
}

export class PharmacyWorkspaceDto {
  @ApiProperty({ type: PharmacyWorkspacePharmacyDto })
  pharmacy!: PharmacyWorkspacePharmacyDto;

  @ApiProperty()
  isOpenNow!: boolean;

  @ApiProperty({ type: String, nullable: true, example: '08:00–20:00' })
  todayScheduleLabel!: string | null;

  @ApiProperty({ type: PharmacyWorkspaceKpisDto })
  kpis!: PharmacyWorkspaceKpisDto;

  @ApiProperty({ type: PharmacyWorkspaceModulesDto })
  modules!: PharmacyWorkspaceModulesDto;

  @ApiProperty({ type: [PharmacyWorkspacePendingReservationDto] })
  pendingReservations!: PharmacyWorkspacePendingReservationDto[];
}
