import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export enum PaymentMethodValue {
  MTN_MOMO = 'MTN_MOMO',
  ORANGE_MONEY = 'ORANGE_MONEY',
}

export enum PaymentStatusValue {
  CREATED = 'CREATED',
  PENDING = 'PENDING',
  AUTHORIZED = 'AUTHORIZED',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  CANCELLED = 'CANCELLED',
  REFUNDED = 'REFUNDED',
}

export class UnlockSearchContextDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  q?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(80)
  city?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(80)
  neighborhood?: string;
}

export class InitiateUnlockPaymentDto {
  @ApiProperty({ enum: PaymentMethodValue })
  @IsEnum(PaymentMethodValue)
  method!: PaymentMethodValue;

  @ApiProperty({ example: '+237689001234' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Matches(/^\+2376\d{8}$/)
  phone!: string;

  @ApiProperty({ example: 'unlock-req-12345' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  idempotencyKey!: string;

  @ApiPropertyOptional({ type: UnlockSearchContextDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => UnlockSearchContextDto)
  searchContext?: UnlockSearchContextDto;
}

export class PaymentStatusResponseDto {
  @ApiProperty({ format: 'uuid' })
  paymentId!: string;

  @ApiProperty({ enum: PaymentStatusValue })
  status!: PaymentStatusValue;

  @ApiProperty({ enum: PaymentMethodValue })
  method!: PaymentMethodValue;

  @ApiProperty({ example: '+237689001234' })
  payerPhone!: string;

  @ApiProperty({ example: 100 })
  amountFcfa!: number;

  @ApiProperty({ example: 'XAF' })
  currency!: string;

  @ApiProperty({ type: String, nullable: true })
  externalReference!: string | null;

  @ApiProperty({ type: String, nullable: true })
  ussdCode!: string | null;

  @ApiProperty({ type: String, nullable: true })
  unlockToken!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  unlockExpiresAt!: string | null;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;
}
