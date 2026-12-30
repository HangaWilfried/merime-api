import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export enum ScheduleTypeValue {
  REGULAR = 'REGULAR',
  GUARD = 'GUARD',
}

export enum DayOfWeekValue {
  MONDAY = 'MONDAY',
  TUESDAY = 'TUESDAY',
  WEDNESDAY = 'WEDNESDAY',
  THURSDAY = 'THURSDAY',
  FRIDAY = 'FRIDAY',
  SATURDAY = 'SATURDAY',
  SUNDAY = 'SUNDAY',
}

export enum PharmacyDocumentTypeValue {
  EXERCISE_AUTHORIZATION = 'EXERCISE_AUTHORIZATION',
  ONPC_ATTESTATION = 'ONPC_ATTESTATION',
  PROFESSIONAL_INSURANCE = 'PROFESSIONAL_INSURANCE',
  ONPC_RECEIPT = 'ONPC_RECEIPT',
  OPENING_CONFORMITY = 'OPENING_CONFORMITY',
  RCCM_NIU = 'RCCM_NIU',
}

export const ALLOWED_DOCUMENT_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const MAX_DOCUMENT_SIZE_BYTES = 10 * 1024 * 1024;

function trimString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export class CreatePharmacyScheduleDto {
  @ApiProperty({ enum: ScheduleTypeValue, example: ScheduleTypeValue.REGULAR })
  @IsEnum(ScheduleTypeValue)
  type!: ScheduleTypeValue;

  @ApiProperty({ enum: DayOfWeekValue, example: DayOfWeekValue.MONDAY })
  @IsEnum(DayOfWeekValue)
  dayOfWeek!: DayOfWeekValue;

  @ApiProperty({
    description: 'Heure de début au format HH:mm',
    example: '08:00',
  })
  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  openTime!: string;

  @ApiProperty({
    description: 'Heure de fin au format HH:mm',
    example: '20:00',
  })
  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  closeTime!: string;
}

export class CreatePharmacyDocumentDto {
  @ApiProperty({
    enum: PharmacyDocumentTypeValue,
    example: PharmacyDocumentTypeValue.EXERCISE_AUTHORIZATION,
  })
  @IsEnum(PharmacyDocumentTypeValue)
  type!: PharmacyDocumentTypeValue;

  @ApiProperty({
    description: 'Nom du fichier fourni par le client',
    example: 'autorisation-exercice.pdf',
    maxLength: 180,
  })
  @Transform(({ value }) => trimString(value))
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

  @ApiProperty({
    description: 'Clé de stockage objet du document téléversé',
    example: 'pharmacies/temp/autorisation-exercice.pdf',
    maxLength: 255,
  })
  @Transform(({ value }) => trimString(value))
  @IsString()
  @MinLength(3)
  @MaxLength(255)
  @Matches(/^[a-zA-Z0-9][a-zA-Z0-9/_\-.]+$/)
  storageKey!: string;
}

export class CreatePharmacyDto {
  @ApiProperty({
    description: 'Nom officiel de la pharmacie (étape 1/3)',
    example: 'Pharmacie de la Côte',
    minLength: 2,
    maxLength: 120,
  })
  @Transform(({ value }) => trimString(value))
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @ApiProperty({
    description: 'Ville (étape 1/3)',
    example: 'Douala',
    minLength: 2,
    maxLength: 100,
  })
  @Transform(({ value }) => trimString(value))
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  city!: string;

  @ApiProperty({
    description: 'Quartier (étape 1/3)',
    example: 'Akwa',
    minLength: 2,
    maxLength: 100,
  })
  @Transform(({ value }) => trimString(value))
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  neighborhood!: string;

  @ApiProperty({
    description: 'Téléphone du comptoir au format international E.164 (étape 1/3)',
    example: '+237699421805',
  })
  @Transform(({ value }) => trimString(value))
  @IsString()
  @Matches(/^\+[1-9]\d{7,14}$/)
  counterPhone!: string;

  @ApiProperty({
    description: 'Repère court de localisation (étape 2/3)',
    example: 'Près du carrefour Akwa Palace',
    minLength: 2,
    maxLength: 200,
  })
  @Transform(({ value }) => trimString(value))
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  landmark!: string;

  @ApiPropertyOptional({
    description: 'Latitude GPS (étape 2/3)',
    example: 4.0511,
    minimum: -90,
    maximum: 90,
  })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(-90)
  @Max(90)
  latitude?: number;

  @ApiPropertyOptional({
    description: 'Longitude GPS (étape 2/3)',
    example: 9.7679,
    minimum: -180,
    maximum: 180,
  })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(-180)
  @Max(180)
  longitude?: number;

  @ApiProperty({
    description: "Créneaux horaires d'ouverture et de garde (étape 2/3)",
    type: [CreatePharmacyScheduleDto],
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(28)
  @ValidateNested({ each: true })
  @Type(() => CreatePharmacyScheduleDto)
  schedules!: CreatePharmacyScheduleDto[];

  @ApiProperty({
    description: 'Nom du pharmacien responsable (étape 3/3)',
    example: 'Dr. Jean-Paul Mbarga',
    minLength: 2,
    maxLength: 120,
  })
  @Transform(({ value }) => trimString(value))
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  pharmacistName!: string;

  @ApiProperty({
    description: "Numéro d'inscription ONPC (étape 3/3)",
    example: 'ONPC-2024-0842',
    minLength: 3,
    maxLength: 60,
  })
  @Transform(({ value }) => trimString(value))
  @IsString()
  @MinLength(3)
  @MaxLength(60)
  onpcNumber!: string;

  @ApiProperty({
    description: 'Pièces justificatives obligatoires et complémentaires (étape 3/3)',
    type: [CreatePharmacyDocumentDto],
  })
  @IsArray()
  @ArrayMinSize(3)
  @ArrayMaxSize(6)
  @ValidateNested({ each: true })
  @Type(() => CreatePharmacyDocumentDto)
  documents!: CreatePharmacyDocumentDto[];
}
