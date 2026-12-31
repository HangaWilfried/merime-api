import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_AVATAR_SIZE_BYTES,
} from '../../storage/file-validation.js';

export class PresignUserAvatarDto {
  @ApiProperty({
    description: 'Nom du fichier image sélectionné par le client',
    example: 'avatar.jpg',
    maxLength: 180,
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(180)
  fileName!: string;

  @ApiProperty({
    description: 'Type MIME image autorisé (JPEG, PNG ou WebP)',
    enum: ALLOWED_IMAGE_MIME_TYPES,
    example: 'image/jpeg',
  })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsString()
  @IsEnum(ALLOWED_IMAGE_MIME_TYPES)
  mimeType!: string;

  @ApiProperty({
    description: 'Taille du fichier en octets (max 5 Mo)',
    example: 512000,
    minimum: 1,
    maximum: MAX_AVATAR_SIZE_BYTES,
  })
  @IsInt()
  @Min(1)
  @Max(MAX_AVATAR_SIZE_BYTES)
  sizeBytes!: number;
}

export class PresignedUserAvatarDto {
  @ApiProperty({
    description: 'URL pré-signée S3 pour téléverser la photo via HTTP PUT',
  })
  uploadUrl!: string;

  @ApiProperty({
    description: 'Clé objet générée côté serveur à envoyer dans PATCH /api/v1/users/me',
    example: 'users/avatars/uuid/avatar.jpg',
  })
  storageKey!: string;

  @ApiProperty({ format: 'date-time' })
  expiresAt!: string;

  @ApiProperty({
    description: 'En-têtes HTTP requis lors du PUT vers S3',
    example: { 'Content-Type': 'image/jpeg' },
  })
  requiredHeaders!: Record<string, string>;
}
