import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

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

  @ApiProperty({ example: true })
  isActive!: boolean;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;
}

export class AdminCatalogListResponseDto {
  @ApiProperty({ example: 12 })
  total!: number;

  @ApiProperty({ type: [AdminCatalogItemDto] })
  items!: AdminCatalogItemDto[];
}

export class AdminCreateMedicineDto {
  @ApiProperty({ example: 'Clamoxyl' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  brandName!: string;

  @ApiProperty({ example: 'Amoxicilline' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  dci!: string;

  @ApiProperty({ example: '500 mg' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  dosage!: string;

  @ApiProperty({ example: 'Gélule' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  form!: string;

  @ApiProperty({ example: 'GSK' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  laboratory!: string;

  @ApiProperty({ example: 'Boîte de 12' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  packaging!: string;

  @ApiProperty({ example: true })
  @IsBoolean()
  requiresPrescription!: boolean;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  force?: boolean;
}

export class AdminUpdateMedicineDto extends AdminCreateMedicineDto {}
