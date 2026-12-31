import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, ValidateNested } from 'class-validator';
import {
  CreatePharmacyScheduleDto,
  DayOfWeekValue,
  ScheduleTypeValue,
} from './create-pharmacy.dto.js';

export class PharmacyScheduleItemDto {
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

export class PharmacySchedulesResponseDto {
  @ApiProperty({ format: 'uuid' })
  pharmacyId!: string;

  @ApiProperty({ type: [PharmacyScheduleItemDto] })
  schedules!: PharmacyScheduleItemDto[];
}

export class UpdatePharmacySchedulesDto {
  @ApiProperty({ type: [CreatePharmacyScheduleDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreatePharmacyScheduleDto)
  schedules!: CreatePharmacyScheduleDto[];
}
