import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsInt, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import {
  ALLOWED_DOCUMENT_MIME_TYPES,
  MAX_DOCUMENT_SIZE_BYTES,
  PharmacyDocumentTypeValue,
} from './create-pharmacy.dto.js';

export class PresignPharmacyDocumentDto {
  @ApiProperty({
    enum: PharmacyDocumentTypeValue,
    example: PharmacyDocumentTypeValue.EXERCISE_AUTHORIZATION,
  })
  @IsEnum(PharmacyDocumentTypeValue)
  type!: PharmacyDocumentTypeValue;

  @ApiProperty({
    description: 'Nom du fichier sélectionné par le client',
    example: 'autorisation-exercice.pdf',
    maxLength: 180,
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(180)
  fileName!: string;

  @ApiProperty({
    description: 'Type MIME autorisé (PDF ou image)',
    enum: ALLOWED_DOCUMENT_MIME_TYPES,
    example: 'application/pdf',
  })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsString()
  @IsEnum(ALLOWED_DOCUMENT_MIME_TYPES)
  mimeType!: string;

  @ApiProperty({
    description: 'Taille du fichier en octets (max 10 Mo)',
    example: 1258291,
    minimum: 1,
    maximum: MAX_DOCUMENT_SIZE_BYTES,
  })
  @IsInt()
  @Min(1)
  @Max(MAX_DOCUMENT_SIZE_BYTES)
  sizeBytes!: number;
}

export class PresignedPharmacyDocumentDto {
  @ApiProperty({
    description: 'URL pré-signée S3 pour téléverser le fichier via HTTP PUT',
  })
  uploadUrl!: string;

  @ApiProperty({
    description: 'Clé objet générée côté serveur à renvoyer à la soumission',
    example: 'pharmacies/onboarding/uuid/autorisation-exercice.pdf',
  })
  storageKey!: string;

  @ApiProperty({ format: 'date-time' })
  expiresAt!: string;

  @ApiProperty({
    description: 'En-têtes HTTP requis lors du PUT vers S3',
    example: { 'Content-Type': 'application/pdf' },
  })
  requiredHeaders!: Record<string, string>;
}
