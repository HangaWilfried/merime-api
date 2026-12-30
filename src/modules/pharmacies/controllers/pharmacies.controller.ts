import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  AuthSessionGuard,
  type AuthenticatedRequest,
} from '../../auth/auth-session.guard.js';
import { CreatePharmacyDto } from '../dto/create-pharmacy.dto.js';
import { PharmacyResponseDto } from '../dto/pharmacy-response.dto.js';
import {
  PresignedPharmacyDocumentDto,
  PresignPharmacyDocumentDto,
} from '../dto/presign-pharmacy-document.dto.js';
import { PharmaciesService } from '../services/pharmacies.service.js';

@ApiTags('Pharmacies')
@Controller('api/v1/pharmacies')
export class PharmaciesController {
  constructor(private readonly pharmaciesService: PharmaciesService) {}

  @Post('documents/presign')
  @UseGuards(AuthSessionGuard)
  @ApiCookieAuth('sessionCookie')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({
    summary:
      'Générer une URL pré-signée S3 pour téléverser une pièce justificative',
  })
  @ApiOkResponse({ type: PresignedPharmacyDocumentDto })
  @ApiBadRequestResponse({
    description: 'Métadonnées du fichier invalides (taille, MIME ou nom)',
  })
  @ApiUnauthorizedResponse({ description: 'Session absente ou expirée' })
  presignDocumentUpload(
    @Req() request: AuthenticatedRequest,
    @Body() payload: PresignPharmacyDocumentDto,
  ): Promise<PresignedPharmacyDocumentDto> {
    return this.pharmaciesService.presignDocumentUpload(
      request.authenticatedUser.id,
      payload,
    );
  }

  @Post()
  @UseGuards(AuthSessionGuard)
  @ApiCookieAuth('sessionCookie')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary:
      "Enregistrer une nouvelle pharmacie et soumettre son dossier d'agrément",
  })
  @ApiCreatedResponse({ type: PharmacyResponseDto })
  @ApiBadRequestResponse({
    description: 'Données du formulaire ou créneaux invalides',
  })
  @ApiUnauthorizedResponse({ description: 'Session absente ou expirée' })
  @ApiForbiddenResponse({
    description: 'Clé de stockage documentaire non autorisée pour cet utilisateur',
  })
  @ApiConflictResponse({
    description: 'Une pharmacie avec ce numéro ONPC existe déjà',
  })
  @ApiUnprocessableEntityResponse({
    description:
      'Pièces obligatoires, horaires réguliers manquants ou fichier S3 invalide',
  })
  createPharmacy(
    @Req() request: AuthenticatedRequest,
    @Body() payload: CreatePharmacyDto,
  ): Promise<PharmacyResponseDto> {
    return this.pharmaciesService.createPharmacy(
      request.authenticatedUser.id,
      payload,
    );
  }
}
