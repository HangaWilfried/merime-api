import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class AdminCatalogQueryDto {
  @ApiPropertyOptional({ example: 'Amoxicilline' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({ enum: ['all', 'rx', 'otc'] })
  @IsOptional()
  @IsIn(['all', 'rx', 'otc'])
  prescription?: 'all' | 'rx' | 'otc';
}

export class AdminCatalogItemDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Clamoxyl' })
  brandName!: string;

  @ApiProperty({ example: 'Amoxicilline' })
  dci!: string;

  @ApiProperty({ example: '500 mg' })
  dosage!: string;

  @ApiProperty({ example: 'Gélule' })
  form!: string;

  @ApiProperty({ example: 'GSK' })
  laboratory!: string;

  @ApiProperty({ example: 'Boîte de 12' })
  packaging!: string;

  @ApiProperty({ example: true })
  requiresPrescription!: boolean;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;
}

export class AdminCatalogListResponseDto {
  @ApiProperty({ example: 12 })
  total!: number;

  @ApiProperty({ type: [AdminCatalogItemDto] })
  items!: AdminCatalogItemDto[];
}
