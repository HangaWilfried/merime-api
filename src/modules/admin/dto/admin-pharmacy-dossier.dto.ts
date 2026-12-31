import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { PharmacyDocumentTypeValue } from '../../pharmacies/dto/create-pharmacy.dto.js';
import {
  PharmacyDocumentStatusValue,
  PharmacyStatusValue,
} from '../../pharmacies/dto/pharmacy-response.dto.js';

export class AdminPharmacyDocumentDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: PharmacyDocumentTypeValue })
  type!: PharmacyDocumentTypeValue;

  @ApiProperty({ example: 'autorisation-exercice.pdf' })
  fileName!: string;

  @ApiProperty({ example: 'application/pdf' })
  mimeType!: string;

  @ApiProperty({ example: 245760 })
  sizeBytes!: number;

  @ApiProperty({ enum: PharmacyDocumentStatusValue })
  status!: PharmacyDocumentStatusValue;

  @ApiProperty({
    example: 'https://s3.us-east-005.backblazeb2.com/merime/...',
  })
  viewUrl!: string;
}

export class AdminPharmacyDossierDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Pharmacie Saint-Luc' })
  name!: string;

  @ApiProperty({ example: 'Douala' })
  city!: string;

  @ApiProperty({ example: 'Akwa' })
  neighborhood!: string;

  @ApiProperty({ example: '+237699421805' })
  counterPhone!: string;

  @ApiProperty({ example: 'Bd de la Liberté, face Total' })
  landmark!: string;

  @ApiProperty({ type: Number, nullable: true, example: 4.0511 })
  latitude!: number | null;

  @ApiProperty({ type: Number, nullable: true, example: 9.7679 })
  longitude!: number | null;

  @ApiProperty({ example: 'Dr. Mireille Ngassa' })
  pharmacistName!: string;

  @ApiProperty({ example: 'ONPC-2023-1104' })
  onpcNumber!: string;

  @ApiProperty({ enum: PharmacyStatusValue })
  status!: PharmacyStatusValue;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ type: [AdminPharmacyDocumentDto] })
  documents!: AdminPharmacyDocumentDto[];
}

export class AdminRequestPhotoDto {
  @ApiPropertyOptional({ enum: PharmacyDocumentTypeValue })
  @IsOptional()
  @IsEnum(PharmacyDocumentTypeValue)
  documentType?: PharmacyDocumentTypeValue;

  @ApiProperty({
    example: 'Merci de renvoyer une photo plus nette de la façade.',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  message!: string;
}

export enum PharmacyRejectionReasonValue {
  DUPLICATE_PHARMACY = 'DUPLICATE_PHARMACY',
  NON_COMPLIANT_LICENSE = 'NON_COMPLIANT_LICENSE',
  FAKE_PHARMACY = 'FAKE_PHARMACY',
  OTHER = 'OTHER',
}

export class AdminRejectPharmacyDto {
  @ApiProperty({
    enum: PharmacyRejectionReasonValue,
    example: PharmacyRejectionReasonValue.DUPLICATE_PHARMACY,
  })
  @IsEnum(PharmacyRejectionReasonValue)
  reasonCode!: PharmacyRejectionReasonValue;

  @ApiPropertyOptional({ example: 'Précision complémentaire' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  customReason?: string;
}

export class AdminPharmacyStatusResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: PharmacyStatusValue })
  status!: PharmacyStatusValue;
}
