import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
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
  ApiNotFoundResponse,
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
import {
  CreatePharmacyDocumentDto,
  CreatePharmacyDto,
} from '../dto/create-pharmacy.dto.js';
import { PharmacyDossierViewDto } from '../dto/pharmacy-dossier-view.dto.js';
import {
  AddPharmacyInventoryItemDto,
  AdjustPharmacyStockDto,
  CatalogSearchResponseDto,
  PharmacyInventoryItemDto,
  PharmacyInventoryListResponseDto,
  UpdatePharmacyInventoryItemDto,
} from '../dto/pharmacy-inventory.dto.js';
import {
  CompletePickupDto,
  CreateCounterReservationDto,
  PharmacyReservationItemDto,
  PharmacyReservationListResponseDto,
  ReservationStatusValue,
} from '../dto/pharmacy-reservation.dto.js';
import { PharmacyRoleValue } from '../dto/pharmacy-response.dto.js';
import {
  PharmacySchedulesResponseDto,
  UpdatePharmacySchedulesDto,
} from '../dto/pharmacy-schedules.dto.js';
import {
  AddPharmacyMemberDto,
  PharmacyTeamResponseDto,
  UpdatePharmacyMemberRoleDto,
} from '../dto/pharmacy-team.dto.js';
import { PharmacyWorkspaceDto } from '../dto/pharmacy-workspace.dto.js';
import {
  PresignedPharmacyDocumentDto,
  PresignPharmacyDocumentDto,
} from '../dto/presign-pharmacy-document.dto.js';
import {
  AllowInactivePharmacy,
  PharmacyAccessGuard,
  RequirePharmacyRoles,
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

  @Get(':pharmacyId/dossier')
  @UseGuards(AuthSessionGuard, PharmacyAccessGuard)
  @AllowInactivePharmacy()
  @ApiCookieAuth('sessionCookie')
  @ApiOperation({
    summary: "Consulter le dossier et les pièces d'agrément de l'officine",
  })
  @ApiParam({ name: 'pharmacyId', format: 'uuid' })
  @ApiOkResponse({ type: PharmacyDossierViewDto })
  @ApiBadRequestResponse({ description: "Identifiant d'officine invalide" })
  @ApiUnauthorizedResponse({ description: 'Session absente ou expirée' })
  @ApiForbiddenResponse({ description: 'Accès refusé à cette officine' })
  getPharmacyDossier(
    @Param('pharmacyId') pharmacyId: string,
  ): Promise<PharmacyDossierViewDto> {
    return this.pharmaciesService.getPharmacyDossierView(pharmacyId);
  }

  @Put(':pharmacyId/dossier/documents')
  @UseGuards(AuthSessionGuard, PharmacyAccessGuard)
  @AllowInactivePharmacy()
  @RequirePharmacyRoles(PharmacyRoleValue.OWNER, PharmacyRoleValue.PHARMACIST)
  @ApiCookieAuth('sessionCookie')
  @ApiOperation({
    summary: "Mettre à jour ou ajouter une pièce justificative de l'officine",
  })
  @ApiParam({ name: 'pharmacyId', format: 'uuid' })
  @ApiOkResponse({ type: PharmacyDossierViewDto })
  @ApiBadRequestResponse({ description: 'Métadonnées du document invalides' })
  @ApiUnauthorizedResponse({ description: 'Session absente ou expirée' })
  @ApiForbiddenResponse({
    description:
      "Accès refusé à cette officine, rôle insuffisant ou clé S3 non autorisée",
  })
  @ApiUnprocessableEntityResponse({
    description: 'Fichier S3 absent, taille ou contenu binaire invalide',
  })
  updatePharmacyDocument(
    @Req() request: PharmacyRequest,
    @Param('pharmacyId') pharmacyId: string,
    @Body() payload: CreatePharmacyDocumentDto,
  ): Promise<PharmacyDossierViewDto> {
    return this.pharmaciesService.updatePharmacyDocument(
      pharmacyId,
      request.authenticatedUser.id,
      payload,
    );
  }

  @Get(':pharmacyId/schedules')
  @UseGuards(AuthSessionGuard, PharmacyAccessGuard)
  @ApiCookieAuth('sessionCookie')
  @ApiOperation({
    summary: "Consulter les horaires et créneaux de garde de l'officine",
  })
  @ApiParam({ name: 'pharmacyId', format: 'uuid' })
  @ApiOkResponse({ type: PharmacySchedulesResponseDto })
  @ApiBadRequestResponse({ description: "Identifiant d'officine invalide" })
  @ApiUnauthorizedResponse({ description: 'Session absente ou expirée' })
  @ApiForbiddenResponse({
    description: "Accès refusé à cette officine ou officine non active",
  })
  getPharmacySchedules(
    @Param('pharmacyId') pharmacyId: string,
  ): Promise<PharmacySchedulesResponseDto> {
    return this.pharmaciesService.getPharmacySchedules(pharmacyId);
  }

  @Put(':pharmacyId/schedules')
  @UseGuards(AuthSessionGuard, PharmacyAccessGuard)
  @RequirePharmacyRoles(PharmacyRoleValue.OWNER, PharmacyRoleValue.PHARMACIST)
  @ApiCookieAuth('sessionCookie')
  @ApiOperation({
    summary: "Mettre à jour les horaires et créneaux de garde de l'officine",
  })
  @ApiParam({ name: 'pharmacyId', format: 'uuid' })
  @ApiOkResponse({ type: PharmacySchedulesResponseDto })
  @ApiBadRequestResponse({ description: 'Créneaux horaires invalides' })
  @ApiUnauthorizedResponse({ description: 'Session absente ou expirée' })
  @ApiForbiddenResponse({
    description: "Accès refusé à cette officine ou rôle insuffisant",
  })
  updatePharmacySchedules(
    @Req() request: PharmacyRequest,
    @Param('pharmacyId') pharmacyId: string,
    @Body() payload: UpdatePharmacySchedulesDto,
  ): Promise<PharmacySchedulesResponseDto> {
    return this.pharmaciesService.updatePharmacySchedules(
      pharmacyId,
      request.authenticatedUser.id,
      payload,
    );
  }

  @Get(':pharmacyId/team')
  @UseGuards(AuthSessionGuard, PharmacyAccessGuard)
  @ApiCookieAuth('sessionCookie')
  @ApiOperation({ summary: "Lister les membres de l'équipe de l'officine" })
  @ApiParam({ name: 'pharmacyId', format: 'uuid' })
  @ApiOkResponse({ type: PharmacyTeamResponseDto })
  @ApiBadRequestResponse({ description: "Identifiant d'officine invalide" })
  @ApiUnauthorizedResponse({ description: 'Session absente ou expirée' })
  @ApiForbiddenResponse({
    description: "Accès refusé à cette officine ou officine non active",
  })
  getPharmacyTeam(
    @Req() request: PharmacyRequest,
    @Param('pharmacyId') pharmacyId: string,
  ): Promise<PharmacyTeamResponseDto> {
    return this.pharmaciesService.getPharmacyTeam(
      pharmacyId,
      request.authenticatedUser.id,
    );
  }

  @Post(':pharmacyId/team')
  @UseGuards(AuthSessionGuard, PharmacyAccessGuard)
  @RequirePharmacyRoles(PharmacyRoleValue.OWNER)
  @ApiCookieAuth('sessionCookie')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Ajouter un membre à l'équipe de l'officine" })
  @ApiParam({ name: 'pharmacyId', format: 'uuid' })
  @ApiOkResponse({ type: PharmacyTeamResponseDto })
  @ApiBadRequestResponse({ description: 'Numéro ou rôle invalide' })
  @ApiUnauthorizedResponse({ description: 'Session absente ou expirée' })
  @ApiForbiddenResponse({ description: 'Réservé au propriétaire' })
  @ApiNotFoundResponse({ description: 'Aucun compte Merime trouvé' })
  @ApiConflictResponse({ description: 'Utilisateur déjà membre' })
  addPharmacyMember(
    @Req() request: PharmacyRequest,
    @Param('pharmacyId') pharmacyId: string,
    @Body() payload: AddPharmacyMemberDto,
  ): Promise<PharmacyTeamResponseDto> {
    return this.pharmaciesService.addPharmacyMember(
      pharmacyId,
      request.authenticatedUser.id,
      payload,
    );
  }

  @Patch(':pharmacyId/team/:memberId')
  @UseGuards(AuthSessionGuard, PharmacyAccessGuard)
  @RequirePharmacyRoles(PharmacyRoleValue.OWNER)
  @ApiCookieAuth('sessionCookie')
  @ApiOperation({ summary: "Modifier le rôle d'un membre de l'officine" })
  @ApiParam({ name: 'pharmacyId', format: 'uuid' })
  @ApiParam({ name: 'memberId', format: 'uuid' })
  @ApiOkResponse({ type: PharmacyTeamResponseDto })
  @ApiBadRequestResponse({ description: 'Identifiant ou rôle invalide' })
  @ApiUnauthorizedResponse({ description: 'Session absente ou expirée' })
  @ApiForbiddenResponse({ description: 'Action interdite' })
  @ApiNotFoundResponse({ description: 'Membre introuvable' })
  updatePharmacyMemberRole(
    @Req() request: PharmacyRequest,
    @Param('pharmacyId') pharmacyId: string,
    @Param('memberId', new ParseUUIDPipe()) memberId: string,
    @Body() payload: UpdatePharmacyMemberRoleDto,
  ): Promise<PharmacyTeamResponseDto> {
    return this.pharmaciesService.updatePharmacyMemberRole(
      pharmacyId,
      memberId,
      request.authenticatedUser.id,
      payload,
    );
  }

  @Delete(':pharmacyId/team/:memberId')
  @UseGuards(AuthSessionGuard, PharmacyAccessGuard)
  @RequirePharmacyRoles(PharmacyRoleValue.OWNER)
  @ApiCookieAuth('sessionCookie')
  @ApiOperation({ summary: "Retirer un membre de l'équipe de l'officine" })
  @ApiParam({ name: 'pharmacyId', format: 'uuid' })
  @ApiParam({ name: 'memberId', format: 'uuid' })
  @ApiOkResponse({ type: PharmacyTeamResponseDto })
  @ApiUnauthorizedResponse({ description: 'Session absente ou expirée' })
  @ApiForbiddenResponse({ description: 'Action interdite' })
  @ApiNotFoundResponse({ description: 'Membre introuvable' })
  removePharmacyMember(
    @Req() request: PharmacyRequest,
    @Param('pharmacyId') pharmacyId: string,
    @Param('memberId', new ParseUUIDPipe()) memberId: string,
  ): Promise<PharmacyTeamResponseDto> {
    return this.pharmaciesService.removePharmacyMember(
      pharmacyId,
      memberId,
      request.authenticatedUser.id,
    );
  }

  @Get(':pharmacyId/inventory')
  @UseGuards(AuthSessionGuard, PharmacyAccessGuard)
  @ApiCookieAuth('sessionCookie')
  @ApiOperation({
    summary: "Lister le catalogue local et l'état des stocks de l'officine",
  })
  @ApiParam({ name: 'pharmacyId', format: 'uuid' })
  @ApiQuery({ name: 'q', required: false, type: String })
  @ApiQuery({ name: 'status', required: false, type: String })
  @ApiOkResponse({ type: PharmacyInventoryListResponseDto })
  @ApiUnauthorizedResponse({ description: 'Session absente ou expirée' })
  @ApiForbiddenResponse({
    description: "Accès refusé à cette officine ou officine non active",
  })
  listPharmacyInventory(
    @Param('pharmacyId') pharmacyId: string,
    @Query('q') query?: string,
    @Query('status') status?: string,
  ): Promise<PharmacyInventoryListResponseDto> {
    return this.pharmaciesService.listPharmacyInventory(
      pharmacyId,
      query,
      status,
    );
  }

  @Get(':pharmacyId/inventory/catalog-search')
  @UseGuards(AuthSessionGuard, PharmacyAccessGuard)
  @ApiCookieAuth('sessionCookie')
  @ApiOperation({
    summary:
      'Rechercher dans le catalogue central les médicaments à ajouter à l’officine',
  })
  @ApiParam({ name: 'pharmacyId', format: 'uuid' })
  @ApiQuery({ name: 'q', required: false, type: String })
  @ApiOkResponse({ type: CatalogSearchResponseDto })
  @ApiUnauthorizedResponse({ description: 'Session absente ou expirée' })
  @ApiForbiddenResponse({
    description: "Accès refusé à cette officine ou officine non active",
  })
  searchCentralCatalogForPharmacy(
    @Param('pharmacyId') pharmacyId: string,
    @Query('q') query = '',
  ): Promise<CatalogSearchResponseDto> {
    return this.pharmaciesService.searchCentralCatalogForPharmacy(
      pharmacyId,
      query,
    );
  }

  @Post(':pharmacyId/inventory')
  @UseGuards(AuthSessionGuard, PharmacyAccessGuard)
  @RequirePharmacyRoles(PharmacyRoleValue.OWNER, PharmacyRoleValue.PHARMACIST)
  @ApiCookieAuth('sessionCookie')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: "Ajouter un médicament du catalogue central à l'officine",
  })
  @ApiParam({ name: 'pharmacyId', format: 'uuid' })
  @ApiOkResponse({ type: PharmacyInventoryItemDto })
  @ApiBadRequestResponse({ description: 'Données produit invalides' })
  @ApiUnauthorizedResponse({ description: 'Session absente ou expirée' })
  @ApiForbiddenResponse({ description: 'Rôle insuffisant' })
  @ApiNotFoundResponse({ description: 'Médicament introuvable' })
  @ApiConflictResponse({ description: 'Déjà présent dans le catalogue local' })
  addPharmacyInventoryItem(
    @Req() request: PharmacyRequest,
    @Param('pharmacyId') pharmacyId: string,
    @Body() payload: AddPharmacyInventoryItemDto,
  ): Promise<PharmacyInventoryItemDto> {
    return this.pharmaciesService.addPharmacyInventoryItem(
      pharmacyId,
      request.authenticatedUser.id,
      payload,
    );
  }

  @Get(':pharmacyId/inventory/:itemId')
  @UseGuards(AuthSessionGuard, PharmacyAccessGuard)
  @ApiCookieAuth('sessionCookie')
  @ApiOperation({ summary: "Consulter un produit de l'inventaire local" })
  @ApiParam({ name: 'pharmacyId', format: 'uuid' })
  @ApiParam({ name: 'itemId', format: 'uuid' })
  @ApiOkResponse({ type: PharmacyInventoryItemDto })
  @ApiUnauthorizedResponse({ description: 'Session absente ou expirée' })
  @ApiForbiddenResponse({ description: 'Accès refusé' })
  @ApiNotFoundResponse({ description: 'Produit introuvable' })
  getPharmacyInventoryItem(
    @Param('pharmacyId') pharmacyId: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
  ): Promise<PharmacyInventoryItemDto> {
    return this.pharmaciesService.getPharmacyInventoryItem(pharmacyId, itemId);
  }

  @Patch(':pharmacyId/inventory/:itemId')
  @UseGuards(AuthSessionGuard, PharmacyAccessGuard)
  @RequirePharmacyRoles(PharmacyRoleValue.OWNER, PharmacyRoleValue.PHARMACIST)
  @ApiCookieAuth('sessionCookie')
  @ApiOperation({
    summary: "Modifier les informations locales d'un produit (prix, stock, seuil, référence)",
  })
  @ApiParam({ name: 'pharmacyId', format: 'uuid' })
  @ApiParam({ name: 'itemId', format: 'uuid' })
  @ApiOkResponse({ type: PharmacyInventoryItemDto })
  @ApiUnauthorizedResponse({ description: 'Session absente ou expirée' })
  @ApiForbiddenResponse({ description: 'Rôle insuffisant' })
  @ApiNotFoundResponse({ description: 'Produit introuvable' })
  @ApiUnprocessableEntityResponse({
    description: 'Stock physique inférieur au stock réservé',
  })
  updatePharmacyInventoryItem(
    @Req() request: PharmacyRequest,
    @Param('pharmacyId') pharmacyId: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
    @Body() payload: UpdatePharmacyInventoryItemDto,
  ): Promise<PharmacyInventoryItemDto> {
    return this.pharmaciesService.updatePharmacyInventoryItem(
      pharmacyId,
      itemId,
      request.authenticatedUser.id,
      payload,
    );
  }

  @Patch(':pharmacyId/inventory/:itemId/stock')
  @UseGuards(AuthSessionGuard, PharmacyAccessGuard)
  @ApiCookieAuth('sessionCookie')
  @ApiOperation({ summary: "Ajuster le stock physique d'un produit" })
  @ApiParam({ name: 'pharmacyId', format: 'uuid' })
  @ApiParam({ name: 'itemId', format: 'uuid' })
  @ApiOkResponse({ type: PharmacyInventoryItemDto })
  @ApiUnauthorizedResponse({ description: 'Session absente ou expirée' })
  @ApiForbiddenResponse({ description: 'Accès refusé' })
  @ApiNotFoundResponse({ description: 'Produit introuvable' })
  @ApiUnprocessableEntityResponse({
    description: 'Stock physique inférieur au stock réservé',
  })
  adjustPharmacyStock(
    @Req() request: PharmacyRequest,
    @Param('pharmacyId') pharmacyId: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
    @Body() payload: AdjustPharmacyStockDto,
  ): Promise<PharmacyInventoryItemDto> {
    return this.pharmaciesService.adjustPharmacyStock(
      pharmacyId,
      itemId,
      request.authenticatedUser.id,
      payload,
    );
  }

  @Delete(':pharmacyId/inventory/:itemId')
  @UseGuards(AuthSessionGuard, PharmacyAccessGuard)
  @RequirePharmacyRoles(PharmacyRoleValue.OWNER, PharmacyRoleValue.PHARMACIST)
  @ApiCookieAuth('sessionCookie')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Retirer un produit du catalogue local de l'officine" })
  @ApiParam({ name: 'pharmacyId', format: 'uuid' })
  @ApiParam({ name: 'itemId', format: 'uuid' })
  @ApiNoContentResponse({ description: 'Produit supprimé' })
  @ApiUnauthorizedResponse({ description: 'Session absente ou expirée' })
  @ApiForbiddenResponse({ description: 'Rôle insuffisant' })
  @ApiNotFoundResponse({ description: 'Produit introuvable' })
  @ApiConflictResponse({ description: 'Réservations en cours sur ce produit' })
  removePharmacyInventoryItem(
    @Req() request: PharmacyRequest,
    @Param('pharmacyId') pharmacyId: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
  ): Promise<void> {
    return this.pharmaciesService.removePharmacyInventoryItem(
      pharmacyId,
      itemId,
      request.authenticatedUser.id,
    );
  }

  @Get(':pharmacyId/reservations')
  @UseGuards(AuthSessionGuard, PharmacyAccessGuard)
  @ApiCookieAuth('sessionCookie')
  @ApiOperation({ summary: "Lister les réservations de l'officine" })
  @ApiParam({ name: 'pharmacyId', format: 'uuid' })
  @ApiQuery({ name: 'q', required: false, type: String })
  @ApiQuery({ name: 'status', required: false, enum: ReservationStatusValue })
  @ApiOkResponse({ type: PharmacyReservationListResponseDto })
  @ApiUnauthorizedResponse({ description: 'Session absente ou expirée' })
  @ApiForbiddenResponse({ description: 'Accès refusé' })
  listPharmacyReservations(
    @Param('pharmacyId') pharmacyId: string,
    @Query('q') query?: string,
    @Query('status') status?: ReservationStatusValue,
  ): Promise<PharmacyReservationListResponseDto> {
    return this.pharmaciesService.listPharmacyReservations(
      pharmacyId,
      query,
      status,
    );
  }

  @Post(':pharmacyId/reservations')
  @UseGuards(AuthSessionGuard, PharmacyAccessGuard)
  @ApiCookieAuth('sessionCookie')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Créer une réservation au comptoir' })
  @ApiParam({ name: 'pharmacyId', format: 'uuid' })
  @ApiOkResponse({ type: PharmacyReservationItemDto })
  @ApiBadRequestResponse({ description: 'Données réservation invalides' })
  @ApiUnauthorizedResponse({ description: 'Session absente ou expirée' })
  @ApiForbiddenResponse({ description: 'Accès refusé' })
  @ApiNotFoundResponse({ description: 'Produit introuvable' })
  @ApiConflictResponse({ description: 'Stock disponible insuffisant' })
  createCounterReservation(
    @Req() request: PharmacyRequest,
    @Param('pharmacyId') pharmacyId: string,
    @Body() payload: CreateCounterReservationDto,
  ): Promise<PharmacyReservationItemDto> {
    return this.pharmaciesService.createCounterReservation(
      pharmacyId,
      request.authenticatedUser.id,
      payload,
    );
  }

  @Get(':pharmacyId/reservations/pickup/:pickupCode')
  @UseGuards(AuthSessionGuard, PharmacyAccessGuard)
  @ApiCookieAuth('sessionCookie')
  @ApiOperation({ summary: 'Rechercher une réservation par code de retrait' })
  @ApiParam({ name: 'pharmacyId', format: 'uuid' })
  @ApiParam({ name: 'pickupCode', type: String })
  @ApiOkResponse({ type: PharmacyReservationItemDto })
  @ApiUnauthorizedResponse({ description: 'Session absente ou expirée' })
  @ApiForbiddenResponse({ description: 'Accès refusé' })
  @ApiNotFoundResponse({ description: 'Réservation introuvable' })
  lookupPharmacyReservationByCode(
    @Param('pharmacyId') pharmacyId: string,
    @Param('pickupCode') pickupCode: string,
  ): Promise<PharmacyReservationItemDto> {
    return this.pharmaciesService.lookupPharmacyReservationByCode(
      pharmacyId,
      pickupCode,
    );
  }

  @Post(':pharmacyId/reservations/pickup')
  @UseGuards(AuthSessionGuard, PharmacyAccessGuard)
  @ApiCookieAuth('sessionCookie')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Confirmer la remise au comptoir par code de retrait' })
  @ApiParam({ name: 'pharmacyId', format: 'uuid' })
  @ApiOkResponse({ type: PharmacyReservationItemDto })
  @ApiUnauthorizedResponse({ description: 'Session absente ou expirée' })
  @ApiForbiddenResponse({ description: 'Accès refusé' })
  @ApiNotFoundResponse({ description: 'Code de retrait introuvable' })
  @ApiConflictResponse({ description: 'Réservation déjà remise ou annulée' })
  @ApiUnprocessableEntityResponse({ description: 'Réservation expirée' })
  completePharmacyPickup(
    @Req() request: PharmacyRequest,
    @Param('pharmacyId') pharmacyId: string,
    @Body() payload: CompletePickupDto,
  ): Promise<PharmacyReservationItemDto> {
    return this.pharmaciesService.completePharmacyPickup(
      pharmacyId,
      request.authenticatedUser.id,
      payload,
    );
  }

  @Patch(':pharmacyId/reservations/:reservationId/confirm')
  @UseGuards(AuthSessionGuard, PharmacyAccessGuard)
  @ApiCookieAuth('sessionCookie')
  @ApiOperation({ summary: 'Confirmer la disponibilité d’une réservation' })
  @ApiParam({ name: 'pharmacyId', format: 'uuid' })
  @ApiParam({ name: 'reservationId', format: 'uuid' })
  @ApiOkResponse({ type: PharmacyReservationItemDto })
  @ApiUnauthorizedResponse({ description: 'Session absente ou expirée' })
  @ApiForbiddenResponse({ description: 'Accès refusé' })
  @ApiNotFoundResponse({ description: 'Réservation introuvable' })
  @ApiConflictResponse({ description: 'Statut incompatible' })
  @ApiUnprocessableEntityResponse({ description: 'Réservation expirée' })
  confirmPharmacyReservation(
    @Req() request: PharmacyRequest,
    @Param('pharmacyId') pharmacyId: string,
    @Param('reservationId', new ParseUUIDPipe()) reservationId: string,
  ): Promise<PharmacyReservationItemDto> {
    return this.pharmaciesService.confirmPharmacyReservation(
      pharmacyId,
      reservationId,
      request.authenticatedUser.id,
    );
  }

  @Patch(':pharmacyId/reservations/:reservationId/unavailable')
  @UseGuards(AuthSessionGuard, PharmacyAccessGuard)
  @ApiCookieAuth('sessionCookie')
  @ApiOperation({
    summary: 'Marquer une réservation indisponible et libérer le stock réservé',
  })
  @ApiParam({ name: 'pharmacyId', format: 'uuid' })
  @ApiParam({ name: 'reservationId', format: 'uuid' })
  @ApiOkResponse({ type: PharmacyReservationItemDto })
  @ApiUnauthorizedResponse({ description: 'Session absente ou expirée' })
  @ApiForbiddenResponse({ description: 'Accès refusé' })
  @ApiNotFoundResponse({ description: 'Réservation introuvable' })
  @ApiConflictResponse({ description: 'Statut incompatible' })
  markPharmacyReservationUnavailable(
    @Req() request: PharmacyRequest,
    @Param('pharmacyId') pharmacyId: string,
    @Param('reservationId', new ParseUUIDPipe()) reservationId: string,
  ): Promise<PharmacyReservationItemDto> {
    return this.pharmaciesService.markPharmacyReservationUnavailable(
      pharmacyId,
      reservationId,
      request.authenticatedUser.id,
    );
  }
}
