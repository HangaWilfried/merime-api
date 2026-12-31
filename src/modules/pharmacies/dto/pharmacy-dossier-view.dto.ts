import { ApiProperty } from '@nestjs/swagger';
import { PharmacyDocumentTypeValue } from './create-pharmacy.dto.js';
import {
  PharmacyDocumentStatusValue,
  PharmacyStatusValue,
} from './pharmacy-response.dto.js';

export class PharmacyDossierDocumentDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: PharmacyDocumentTypeValue })
  type!: PharmacyDocumentTypeValue;

  @ApiProperty()
  fileName!: string;

  @ApiProperty()
  mimeType!: string;

  @ApiProperty()
  sizeBytes!: number;

  @ApiProperty({ enum: PharmacyDocumentStatusValue })
  status!: PharmacyDocumentStatusValue;
}

export class PharmacyDossierViewDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  city!: string;

  @ApiProperty()
  neighborhood!: string;

  @ApiProperty()
  pharmacistName!: string;

  @ApiProperty()
  onpcNumber!: string;

  @ApiProperty({ enum: PharmacyStatusValue })
  status!: PharmacyStatusValue;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  verifiedAt!: string | null;

  @ApiProperty({ type: String, nullable: true })
  actionRequiredMessage!: string | null;

  @ApiProperty({ type: [PharmacyDossierDocumentDto] })
  documents!: PharmacyDossierDocumentDto[];
}
