import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export enum ReservationStatusValue {
  PENDING = 'PENDING',
  READY = 'READY',
  COMPLETED = 'COMPLETED',
  UNAVAILABLE = 'UNAVAILABLE',
  CANCELLED = 'CANCELLED',
  EXPIRED = 'EXPIRED',
}

function trimOptional(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export class PharmacyReservationItemDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  pharmacyId!: string;

  @ApiProperty({ format: 'uuid' })
  inventoryItemId!: string;

  @ApiProperty({ example: 'Amoxicilline 500 mg' })
  medicineName!: string;

  @ApiProperty({ example: 'Boîte de 12 gélules' })
  packaging!: string;

  @ApiProperty()
  requiresPrescription!: boolean;

  @ApiProperty({ example: 'Clarisse Fotso' })
  patientName!: string;

  @ApiProperty({ type: String, nullable: true, example: '+237691234812' })
  patientPhone!: string | null;

  @ApiProperty({ example: '742-910' })
  pickupCode!: string;

  @ApiProperty({ example: 1 })
  quantity!: number;

  @ApiProperty({ example: 2850 })
  unitPriceFcfa!: number;

  @ApiProperty({ example: 2850 })
  totalPriceFcfa!: number;

  @ApiProperty({ enum: ReservationStatusValue })
  status!: ReservationStatusValue;

  @ApiProperty({ format: 'date-time' })
  expiresAt!: string;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  confirmedAt!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  dispensedAt!: string | null;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;
}

export class PharmacyReservationListResponseDto {
  @ApiProperty({ format: 'uuid' })
  pharmacyId!: string;

  @ApiProperty()
  allCount!: number;

  @ApiProperty()
  pendingCount!: number;

  @ApiProperty()
  readyCount!: number;

  @ApiProperty()
  completedCount!: number;

  @ApiProperty({ type: [PharmacyReservationItemDto] })
  items!: PharmacyReservationItemDto[];
}

export class CreateCounterReservationDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  inventoryItemId!: string;

  @ApiProperty({ example: 'Clarisse Fotso' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  patientName!: string;

  @ApiPropertyOptional({ example: '+237691234812' })
  @Transform(({ value }) => trimOptional(value))
  @IsOptional()
  @IsString()
  @MaxLength(32)
  patientPhone?: string;

  @ApiPropertyOptional({ default: 1, minimum: 1, maximum: 50 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(50)
  quantity?: number;

  @ApiPropertyOptional({ maxLength: 300 })
  @Transform(({ value }) => trimOptional(value))
  @IsOptional()
  @IsString()
  @MaxLength(300)
  notes?: string;
}

export class CompletePickupDto {
  @ApiProperty({ example: '742-910' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(16)
  pickupCode!: string;
}
