import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { DayOfWeekValue, ScheduleTypeValue } from '../../pharmacies/dto/create-pharmacy.dto.js';
import { ReservationStatusValue } from '../../pharmacies/dto/pharmacy-reservation.dto.js';

function trimOptional(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export class PatientMedicineOfferDto {
  @ApiProperty({ format: 'uuid' })
  inventoryItemId!: string;

  @ApiProperty({ format: 'uuid' })
  pharmacyId!: string;

  @ApiProperty()
  pharmacyName!: string;

  @ApiProperty()
  city!: string;

  @ApiProperty()
  neighborhood!: string;

  @ApiProperty()
  landmark!: string;

  @ApiProperty()
  counterPhone!: string;

  @ApiProperty()
  isOpenNow!: boolean;

  @ApiProperty()
  isOnGuardNow!: boolean;

  @ApiProperty({ format: 'uuid' })
  medicineId!: string;

  @ApiProperty()
  brandName!: string;

  @ApiProperty()
  dci!: string;

  @ApiProperty()
  dosage!: string;

  @ApiProperty()
  form!: string;

  @ApiProperty()
  laboratory!: string;

  @ApiProperty()
  packaging!: string;

  @ApiProperty()
  requiresPrescription!: boolean;

  @ApiProperty({ example: 2850 })
  priceFcfa!: number;

  @ApiProperty({ example: 12 })
  quantityAvailable!: number;
}

export class PatientMedicineSearchResponseDto {
  @ApiProperty()
  unlocked!: boolean;

  @ApiProperty()
  availableOffersCount!: number;

  @ApiProperty({ type: [PatientMedicineOfferDto] })
  items!: PatientMedicineOfferDto[];

  @ApiProperty({ type: [String] })
  cities!: string[];

  @ApiProperty({ type: [String] })
  neighborhoods!: string[];
}

export class PatientGuardPharmacyDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  city!: string;

  @ApiProperty()
  neighborhood!: string;

  @ApiProperty()
  landmark!: string;

  @ApiProperty()
  counterPhone!: string;

  @ApiProperty()
  isOpenNow!: boolean;

  @ApiProperty()
  isOnGuardNow!: boolean;

  @ApiProperty({ type: [String] })
  guardScheduleLabels!: string[];

  @ApiProperty()
  availableProductsCount!: number;
}

export class PatientGuardPharmaciesResponseDto {
  @ApiProperty({ type: [PatientGuardPharmacyDto] })
  items!: PatientGuardPharmacyDto[];

  @ApiProperty({ type: [String] })
  cities!: string[];

  @ApiProperty({ type: [String] })
  neighborhoods!: string[];
}

export class PatientPharmacyScheduleDto {
  @ApiProperty({ enum: ScheduleTypeValue })
  type!: ScheduleTypeValue;

  @ApiProperty({ enum: DayOfWeekValue })
  dayOfWeek!: DayOfWeekValue;

  @ApiProperty()
  openTime!: string;

  @ApiProperty()
  closeTime!: string;
}

export class PatientPharmacyDetailDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  city!: string;

  @ApiProperty()
  neighborhood!: string;

  @ApiProperty()
  landmark!: string;

  @ApiProperty()
  counterPhone!: string;

  @ApiProperty()
  isOpenNow!: boolean;

  @ApiProperty()
  isOnGuardNow!: boolean;

  @ApiProperty({ type: [PatientPharmacyScheduleDto] })
  schedules!: PatientPharmacyScheduleDto[];

  @ApiProperty({ type: [PatientMedicineOfferDto] })
  products!: PatientMedicineOfferDto[];
}

export class CreatePatientReservationDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  pharmacyId!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  inventoryItemId!: string;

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

export class PatientReservationDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  pharmacyId!: string;

  @ApiProperty()
  pharmacyName!: string;

  @ApiProperty()
  pharmacyCity!: string;

  @ApiProperty()
  pharmacyNeighborhood!: string;

  @ApiProperty()
  pharmacyLandmark!: string;

  @ApiProperty()
  pharmacyCounterPhone!: string;

  @ApiProperty({ format: 'uuid' })
  inventoryItemId!: string;

  @ApiProperty()
  medicineName!: string;

  @ApiProperty()
  packaging!: string;

  @ApiProperty()
  requiresPrescription!: boolean;

  @ApiProperty({ example: '742-910' })
  pickupCode!: string;

  @ApiProperty()
  quantity!: number;

  @ApiProperty()
  unitPriceFcfa!: number;

  @ApiProperty()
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

export class PatientReservationListResponseDto {
  @ApiProperty({ type: [PatientReservationDto] })
  items!: PatientReservationDto[];
}
