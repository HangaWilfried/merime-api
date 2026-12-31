import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export enum InventoryStockStatusValue {
  AVAILABLE = 'AVAILABLE',
  LOW = 'LOW',
  OUT = 'OUT',
}

function trimOptional(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export class PharmacyInventoryItemDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  pharmacyId!: string;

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

  @ApiProperty({ type: String, nullable: true })
  internalRef!: string | null;

  @ApiProperty({ example: 2850 })
  priceFcfa!: number;

  @ApiProperty({ example: 24 })
  quantityOnHand!: number;

  @ApiProperty({ example: 2 })
  quantityReserved!: number;

  @ApiProperty({ example: 22 })
  quantityAvailable!: number;

  @ApiProperty({ example: 5 })
  lowStockThreshold!: number;

  @ApiProperty({ enum: InventoryStockStatusValue })
  stockStatus!: InventoryStockStatusValue;

  @ApiProperty({ format: 'date-time' })
  updatedAt!: string;
}

export class PharmacyInventoryListResponseDto {
  @ApiProperty({ format: 'uuid' })
  pharmacyId!: string;

  @ApiProperty()
  total!: number;

  @ApiProperty()
  lowStockCount!: number;

  @ApiProperty()
  outOfStockCount!: number;

  @ApiProperty({ type: [PharmacyInventoryItemDto] })
  items!: PharmacyInventoryItemDto[];
}

export class CatalogMedicineOptionDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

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

  @ApiProperty()
  alreadyInInventory!: boolean;
}

export class CatalogSearchResponseDto {
  @ApiProperty({ type: [CatalogMedicineOptionDto] })
  items!: CatalogMedicineOptionDto[];
}

export class AddPharmacyInventoryItemDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  medicineId!: string;

  @ApiProperty({ example: 2850 })
  @IsInt()
  @Min(1)
  @Max(10_000_000)
  priceFcfa!: number;

  @ApiProperty({ example: 24 })
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  quantityOnHand!: number;

  @ApiPropertyOptional({ example: 5, default: 5 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100_000)
  lowStockThreshold?: number;

  @ApiPropertyOptional({ example: 'REF-AKW-018' })
  @Transform(({ value }) => trimOptional(value))
  @IsOptional()
  @IsString()
  @MaxLength(64)
  internalRef?: string;
}

export class UpdatePharmacyInventoryItemDto {
  @ApiPropertyOptional({ example: 2850 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10_000_000)
  priceFcfa?: number;

  @ApiPropertyOptional({ example: 24 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  quantityOnHand?: number;

  @ApiPropertyOptional({ example: 5 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100_000)
  lowStockThreshold?: number;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'REF-AKW-018' })
  @Transform(({ value }) => (value === null ? null : trimOptional(value) ?? null))
  @IsOptional()
  @IsString()
  @MaxLength(64)
  internalRef?: string | null;
}

export class AdjustPharmacyStockDto {
  @ApiProperty({ example: 18 })
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  quantityOnHand!: number;
}
