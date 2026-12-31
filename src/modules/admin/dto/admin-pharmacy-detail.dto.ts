import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { PharmacyDossierDocumentDto } from '../../pharmacies/dto/pharmacy-dossier-view.dto.js';
import {
  PharmacyDocumentStatusValue,
  PharmacyStatusValue,
} from '../../pharmacies/dto/pharmacy-response.dto.js';

export class AdminReviewPharmacyDocumentDto {
  @ApiProperty({ enum: ['APPROVED', 'REJECTED'] })
  @IsIn(['APPROVED', 'REJECTED'])
  status!: 'APPROVED' | 'REJECTED';

  @ApiPropertyOptional({ example: 'Document illisible' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class AdminReviewPharmacyDocumentResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: PharmacyDocumentStatusValue })
  status!: PharmacyDocumentStatusValue;
}

export enum PharmacySuspensionReasonValue {
  EXPIRED_LICENSE = 'EXPIRED_LICENSE',
  NON_COMPLIANT_STOCK = 'NON_COMPLIANT_STOCK',
  REPEATED_COMPLAINTS = 'REPEATED_COMPLAINTS',
  OTHER = 'OTHER',
}

export class AdminSuspendPharmacyDto {
  @ApiProperty({
    enum: PharmacySuspensionReasonValue,
    example: PharmacySuspensionReasonValue.EXPIRED_LICENSE,
  })
  @IsEnum(PharmacySuspensionReasonValue)
  reasonCode!: PharmacySuspensionReasonValue;

  @ApiPropertyOptional({ example: 'Précision complémentaire' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  customReason?: string;
}

export class AdminPharmacyDetailDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: "Pharmacie d'Akwa" })
  name!: string;

  @ApiProperty({ example: 'Douala' })
  city!: string;

  @ApiProperty({ example: 'Akwa' })
  neighborhood!: string;

  @ApiProperty({ example: 'Rue Joss' })
  landmark!: string;

  @ApiProperty({ example: '+237699112233' })
  counterPhone!: string;

  @ApiProperty({ example: 'Dr. Jean-Paul Mbarga' })
  pharmacistName!: string;

  @ApiProperty({ example: 'ONPC-DLA-0412' })
  onpcNumber!: string;

  @ApiProperty({ enum: PharmacyStatusValue })
  status!: PharmacyStatusValue;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ example: 0 })
  productsCount!: number;

  @ApiProperty({ example: 0 })
  reservations30d!: number;

  @ApiProperty({ example: 1 })
  membersCount!: number;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  verifiedAt!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  suspendedAt!: string | null;

  @ApiPropertyOptional({
    enum: PharmacySuspensionReasonValue,
    nullable: true,
    example: null,
  })
  suspensionReasonCode?: PharmacySuspensionReasonValue | null;

  @ApiProperty({ type: String, nullable: true, example: null })
  suspensionCustomReason!: string | null;

  @ApiPropertyOptional({ type: [PharmacyDossierDocumentDto] })
  documents?: PharmacyDossierDocumentDto[];
}
