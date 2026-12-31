import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { PharmacyStatusValue } from '../../pharmacies/dto/pharmacy-response.dto.js';
import { AdminPendingPharmacyListItemDto } from './admin-pending-pharmacies.dto.js';

export class AdminPharmaciesQueryDto {
  @ApiPropertyOptional({ example: 'Akwa' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({
    enum: [PharmacyStatusValue.ACTIVE, PharmacyStatusValue.SUSPENDED],
  })
  @IsOptional()
  @IsIn([PharmacyStatusValue.ACTIVE, PharmacyStatusValue.SUSPENDED])
  status?: PharmacyStatusValue;

  @ApiPropertyOptional({ example: 'Douala' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string;

  @ApiPropertyOptional({ example: 'Akwa' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  neighborhood?: string;
}

export class AdminPharmaciesListResponseDto {
  @ApiProperty({ example: 12 })
  total!: number;

  @ApiProperty({ type: [AdminPendingPharmacyListItemDto] })
  items!: AdminPendingPharmacyListItemDto[];

  @ApiProperty({ type: [String], example: ['Douala', 'Yaoundé'] })
  cities!: string[];

  @ApiProperty({ type: [String], example: ['Akwa', 'Bonapriso', 'Deïdo'] })
  neighborhoods!: string[];
}
