import { ApiProperty } from '@nestjs/swagger';
import {
  DayOfWeekValue,
  PharmacyDocumentTypeValue,
  ScheduleTypeValue,
} from './create-pharmacy.dto.js';

export enum PharmacyStatusValue {
  PENDING_VERIFICATION = 'PENDING_VERIFICATION',
  ACTION_REQUIRED = 'ACTION_REQUIRED',
  ACTIVE = 'ACTIVE',
  REJECTED = 'REJECTED',
  SUSPENDED = 'SUSPENDED',
}

export enum PharmacyRoleValue {
  OWNER = 'OWNER',
  PHARMACIST = 'PHARMACIST',
  STAFF = 'STAFF',
}

export enum PharmacyDocumentStatusValue {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export class PharmacyScheduleResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: ScheduleTypeValue })
  type!: ScheduleTypeValue;

  @ApiProperty({ enum: DayOfWeekValue })
  dayOfWeek!: DayOfWeekValue;

  @ApiProperty({ example: '08:00' })
  openTime!: string;

  @ApiProperty({ example: '20:00' })
  closeTime!: string;
}

export class PharmacyDocumentResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: PharmacyDocumentTypeValue })
  type!: PharmacyDocumentTypeValue;

  @ApiProperty({ example: 'autorisation-exercice.pdf' })
  fileName!: string;

  @ApiProperty({ example: 'application/pdf' })
  mimeType!: string;

  @ApiProperty({ example: 1258291 })
  sizeBytes!: number;

  @ApiProperty({ enum: PharmacyDocumentStatusValue })
  status!: PharmacyDocumentStatusValue;
}

export class PharmacyResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Pharmacie de la Côte' })
  name!: string;

  @ApiProperty({ example: 'Douala' })
  city!: string;

  @ApiProperty({ example: 'Akwa' })
  neighborhood!: string;

  @ApiProperty({ example: '+237699421805' })
  counterPhone!: string;

  @ApiProperty({ example: 'Près du carrefour Akwa Palace' })
  landmark!: string;

  @ApiProperty({ type: Number, nullable: true, example: 4.0511 })
  latitude!: number | null;

  @ApiProperty({ type: Number, nullable: true, example: 9.7679 })
  longitude!: number | null;

  @ApiProperty({ example: 'Dr. Jean-Paul Mbarga' })
  pharmacistName!: string;

  @ApiProperty({ example: 'ONPC-2024-0842' })
  onpcNumber!: string;

  @ApiProperty({ enum: PharmacyStatusValue })
  status!: PharmacyStatusValue;

  @ApiProperty({ enum: PharmacyRoleValue })
  memberRole!: PharmacyRoleValue;

  @ApiProperty({ type: [PharmacyScheduleResponseDto] })
  schedules!: PharmacyScheduleResponseDto[];

  @ApiProperty({ type: [PharmacyDocumentResponseDto] })
  documents!: PharmacyDocumentResponseDto[];

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;
}
