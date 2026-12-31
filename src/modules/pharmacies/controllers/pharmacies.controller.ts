import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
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
import { PharmacyWorkspaceDto } from '../dto/pharmacy-workspace.dto.js';
import {
  PresignedPharmacyDocumentDto,
  PresignPharmacyDocumentDto,
} from '../dto/presign-pharmacy-document.dto.js';
import {
  PharmacyAccessGuard,
  type PharmacyRequest,
} from '../guards/pharmacy-access.guard.js';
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

  @Delete('documents')
  @UseGuards(AuthSessionGuard)
  @ApiCookieAuth('sessionCookie')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary:
      "Supprimer un document d'onboarding téléversé sur S3 avant soumission",
  })
  @ApiQuery({ name: 'storageKey', required: true, type: String })
  @ApiNoContentResponse({ description: 'Document supprimé' })
  @ApiBadRequestResponse({ description: 'Clé de stockage manquante' })
  @ApiForbiddenResponse({
    description: 'Clé de stockage non autorisée pour cet utilisateur',
  })
  @ApiUnauthorizedResponse({ description: 'Session absente ou expirée' })
  deleteOnboardingDocument(
    @Req() request: AuthenticatedRequest,
    @Query('storageKey') storageKey?: string,
  ): Promise<void> {
    if (!storageKey?.trim()) {
      throw new BadRequestException({
        code: 'PHARMACY_DOCUMENT_KEY_REQUIRED',
        message: 'La clé de stockage du document est requise.',
        details: {},
      });
    }
    return this.pharmaciesService.deleteOnboardingDocument(
      request.authenticatedUser.id,
      storageKey.trim(),
    );
  }

  @Post()
  @UseGuards(AuthSessionGuard)
  @ApiCookieAuth('sessionCookie')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary:
      "Enregistrer une nouvelle pharmacie et soumettre son dossier d'agrément",
  })
  @ApiNoContentResponse({ description: 'Pharmacie enregistrée avec succès' })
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
  ): Promise<void> {
    return this.pharmaciesService.createPharmacy(
      request.authenticatedUser.id,
      payload,
    );
  }

  @Get(':pharmacyId/workspace')
  @UseGuards(AuthSessionGuard, PharmacyAccessGuard)
  @ApiCookieAuth('sessionCookie')
  @ApiOperation({
    summary: "Récupérer le tableau de bord de l'espace pharmacie",
  })
  @ApiParam({ name: 'pharmacyId', format: 'uuid' })
  @ApiOkResponse({ type: PharmacyWorkspaceDto })
  @ApiBadRequestResponse({ description: "Identifiant d'officine invalide" })
  @ApiUnauthorizedResponse({ description: 'Session absente ou expirée' })
  @ApiForbiddenResponse({
    description: "Accès refusé à cette officine ou officine non active",
  })
  getPharmacyWorkspace(
    @Req() request: PharmacyRequest,
    @Param('pharmacyId') pharmacyId: string,
  ): Promise<PharmacyWorkspaceDto> {
    return this.pharmaciesService.getPharmacyWorkspace(
      pharmacyId,
      request.authenticatedUser.id,
    );
  }
}
