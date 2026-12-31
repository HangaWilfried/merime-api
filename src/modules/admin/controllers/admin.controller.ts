import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  AuthSessionGuard,
  type AuthenticatedRequest,
} from '../../auth/auth-session.guard.js';
import {
  AdminCatalogItemDto,
  AdminCatalogListResponseDto,
  AdminCatalogQueryDto,
  AdminCreateMedicineDto,
  AdminUpdateMedicineDto,
} from '../dto/admin-catalog.dto.js';
import { AdminDashboardDto } from '../dto/admin-dashboard.dto.js';
import { AdminPendingPharmaciesResponseDto } from '../dto/admin-pending-pharmacies.dto.js';
import {
  AdminPharmaciesListResponseDto,
  AdminPharmaciesQueryDto,
} from '../dto/admin-pharmacies-list.dto.js';
import {
  AdminPharmacyDetailDto,
  AdminReviewPharmacyDocumentDto,
  AdminReviewPharmacyDocumentResponseDto,
  AdminSuspendPharmacyDto,
} from '../dto/admin-pharmacy-detail.dto.js';
import {
  AdminPharmacyDossierDto,
  AdminPharmacyStatusResponseDto,
  AdminRejectPharmacyDto,
  AdminRequestPhotoDto,
} from '../dto/admin-pharmacy-dossier.dto.js';
import { AdminGuard } from '../guards/admin.guard.js';
import { AdminService } from '../services/admin.service.js';

@ApiTags('Admin')
@Controller('api/v1/admin')
@UseGuards(AuthSessionGuard, AdminGuard)
@ApiCookieAuth('sessionCookie')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('dashboard')
  @ApiOperation({ summary: 'Récupérer les indicateurs du tableau de bord administrateur' })
  @ApiOkResponse({ type: AdminDashboardDto })
  @ApiUnauthorizedResponse({ description: 'Session absente ou expirée' })
  @ApiForbiddenResponse({ description: 'Accès réservé aux administrateurs' })
  getDashboard(): Promise<AdminDashboardDto> {
    return this.adminService.getDashboard();
  }

  @Get('pharmacies/pending')
  @ApiOperation({ summary: 'Lister les dossiers de pharmacies en attente de validation' })
  @ApiOkResponse({ type: AdminPendingPharmaciesResponseDto })
  @ApiUnauthorizedResponse({ description: 'Session absente ou expirée' })
  @ApiForbiddenResponse({ description: 'Accès réservé aux administrateurs' })
  listPendingPharmacies(): Promise<AdminPendingPharmaciesResponseDto> {
    return this.adminService.listPendingPharmacies();
  }

  @Get('pharmacies')
  @ApiOperation({ summary: 'Lister et filtrer les pharmacies du système' })
  @ApiOkResponse({ type: AdminPharmaciesListResponseDto })
  @ApiUnauthorizedResponse({ description: 'Session absente ou expirée' })
  @ApiForbiddenResponse({ description: 'Accès réservé aux administrateurs' })
  listAdminPharmacies(
    @Query() query: AdminPharmaciesQueryDto,
  ): Promise<AdminPharmaciesListResponseDto> {
    return this.adminService.listAdminPharmacies(query);
  }

  @Get('pharmacies/:id')
  @ApiOperation({ summary: "Consulter le détail d'un dossier pharmacie" })
  @ApiOkResponse({ type: AdminPharmacyDossierDto })
  @ApiUnauthorizedResponse({ description: 'Session absente ou expirée' })
  @ApiForbiddenResponse({ description: 'Accès réservé aux administrateurs' })
  @ApiNotFoundResponse({ description: 'Dossier introuvable' })
  getPharmacyDossier(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<AdminPharmacyDossierDto> {
    return this.adminService.getPharmacyDossier(id);
  }

  @Post('pharmacies/:id/approve')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Valider et activer une officine' })
  @ApiOkResponse({ type: AdminPharmacyStatusResponseDto })
  @ApiUnauthorizedResponse({ description: 'Session absente ou expirée' })
  @ApiForbiddenResponse({ description: 'Accès réservé aux administrateurs' })
  @ApiNotFoundResponse({ description: 'Dossier introuvable' })
  @ApiConflictResponse({ description: 'Transition de statut invalide' })
  approvePharmacy(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Req() request: AuthenticatedRequest,
  ): Promise<AdminPharmacyStatusResponseDto> {
    return this.adminService.approvePharmacy(id, request.authenticatedUser.id);
  }

  @Post('pharmacies/:id/request-photo')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Demander une pièce complémentaire (statut Action requise)',
  })
  @ApiOkResponse({ type: AdminPharmacyStatusResponseDto })
  @ApiUnauthorizedResponse({ description: 'Session absente ou expirée' })
  @ApiForbiddenResponse({ description: 'Accès réservé aux administrateurs' })
  @ApiNotFoundResponse({ description: 'Dossier introuvable' })
  @ApiConflictResponse({ description: 'Transition de statut invalide' })
  requestPharmacyPhoto(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Req() request: AuthenticatedRequest,
    @Body() payload: AdminRequestPhotoDto,
  ): Promise<AdminPharmacyStatusResponseDto> {
    return this.adminService.requestPharmacyPhoto(
      id,
      request.authenticatedUser.id,
      payload,
    );
  }

  @Post('pharmacies/:id/reject')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Refuser un dossier de pharmacie' })
  @ApiOkResponse({ type: AdminPharmacyStatusResponseDto })
  @ApiUnauthorizedResponse({ description: 'Session absente ou expirée' })
  @ApiForbiddenResponse({ description: 'Accès réservé aux administrateurs' })
  @ApiNotFoundResponse({ description: 'Dossier introuvable' })
  @ApiConflictResponse({ description: 'Transition de statut invalide' })
  rejectPharmacy(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Req() request: AuthenticatedRequest,
    @Body() payload: AdminRejectPharmacyDto,
  ): Promise<AdminPharmacyStatusResponseDto> {
    return this.adminService.rejectPharmacy(
      id,
      request.authenticatedUser.id,
      payload,
    );
  }

  @Get('catalog')
  @ApiOperation({ summary: 'Lister et filtrer les médicaments du catalogue central' })
  @ApiOkResponse({ type: AdminCatalogListResponseDto })
  @ApiUnauthorizedResponse({ description: 'Session absente ou expirée' })
  @ApiForbiddenResponse({ description: 'Accès réservé aux administrateurs' })
  listCatalog(
    @Query() query: AdminCatalogQueryDto,
  ): Promise<AdminCatalogListResponseDto> {
    return this.adminService.listCatalog(query);
  }

  @Post('catalog')
  @ApiOperation({ summary: 'Ajouter un médicament au catalogue central' })
  @ApiCreatedResponse({ type: AdminCatalogItemDto })
  @ApiUnauthorizedResponse({ description: 'Session absente ou expirée' })
  @ApiForbiddenResponse({ description: 'Accès réservé aux administrateurs' })
  @ApiConflictResponse({ description: 'Doublon potentiel détecté' })
  createCatalogMedicine(
    @Req() request: AuthenticatedRequest,
    @Body() payload: AdminCreateMedicineDto,
  ): Promise<AdminCatalogItemDto> {
    return this.adminService.createCatalogMedicine(
      request.authenticatedUser.id,
      payload,
    );
  }

  @Get('catalog/:id')
  @ApiOperation({ summary: "Consulter le détail d'un médicament du catalogue" })
  @ApiOkResponse({ type: AdminCatalogItemDto })
  @ApiUnauthorizedResponse({ description: 'Session absente ou expirée' })
  @ApiForbiddenResponse({ description: 'Accès réservé aux administrateurs' })
  @ApiNotFoundResponse({ description: 'Médicament introuvable' })
  getCatalogMedicine(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<AdminCatalogItemDto> {
    return this.adminService.getCatalogMedicine(id);
  }

  @Patch('catalog/:id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Modifier un médicament du catalogue central' })
  @ApiOkResponse({ type: AdminCatalogItemDto })
  @ApiUnauthorizedResponse({ description: 'Session absente ou expirée' })
  @ApiForbiddenResponse({ description: 'Accès réservé aux administrateurs' })
  @ApiNotFoundResponse({ description: 'Médicament introuvable' })
  @ApiConflictResponse({ description: 'Doublon potentiel détecté' })
  updateCatalogMedicine(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Req() request: AuthenticatedRequest,
    @Body() payload: AdminUpdateMedicineDto,
  ): Promise<AdminCatalogItemDto> {
    return this.adminService.updateCatalogMedicine(
      id,
      request.authenticatedUser.id,
      payload,
    );
  }

  @Post('catalog/:id/archive')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Archiver un médicament du catalogue central' })
  @ApiOkResponse({ type: AdminCatalogItemDto })
  @ApiUnauthorizedResponse({ description: 'Session absente ou expirée' })
  @ApiForbiddenResponse({ description: 'Accès réservé aux administrateurs' })
  @ApiNotFoundResponse({ description: 'Médicament introuvable' })
  archiveCatalogMedicine(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Req() request: AuthenticatedRequest,
  ): Promise<AdminCatalogItemDto> {
    return this.adminService.setCatalogMedicineActive(
      id,
      request.authenticatedUser.id,
      false,
    );
  }

  @Post('catalog/:id/reactivate')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Réactiver un médicament archivé du catalogue central' })
  @ApiOkResponse({ type: AdminCatalogItemDto })
  @ApiUnauthorizedResponse({ description: 'Session absente ou expirée' })
  @ApiForbiddenResponse({ description: 'Accès réservé aux administrateurs' })
  @ApiNotFoundResponse({ description: 'Médicament introuvable' })
  reactivateCatalogMedicine(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Req() request: AuthenticatedRequest,
  ): Promise<AdminCatalogItemDto> {
    return this.adminService.setCatalogMedicineActive(
      id,
      request.authenticatedUser.id,
      true,
    );
  }

  @Get('pharmacies/:id/detail')
  @ApiOperation({ summary: "Consulter la fiche d'une pharmacie du système" })
  @ApiOkResponse({ type: AdminPharmacyDetailDto })
  @ApiUnauthorizedResponse({ description: 'Session absente ou expirée' })
  @ApiForbiddenResponse({ description: 'Accès réservé aux administrateurs' })
  @ApiNotFoundResponse({ description: 'Pharmacie introuvable' })
  getAdminPharmacyDetail(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<AdminPharmacyDetailDto> {
    return this.adminService.getAdminPharmacyDetail(id);
  }

  @Post('pharmacies/:id/suspend')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Suspendre une pharmacie active' })
  @ApiOkResponse({ type: AdminPharmacyStatusResponseDto })
  @ApiUnauthorizedResponse({ description: 'Session absente ou expirée' })
  @ApiForbiddenResponse({ description: 'Accès réservé aux administrateurs' })
  @ApiNotFoundResponse({ description: 'Pharmacie introuvable' })
  @ApiConflictResponse({ description: 'Transition de statut invalide' })
  suspendAdminPharmacy(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Req() request: AuthenticatedRequest,
    @Body() payload: AdminSuspendPharmacyDto,
  ): Promise<AdminPharmacyStatusResponseDto> {
    return this.adminService.suspendAdminPharmacy(
      id,
      request.authenticatedUser.id,
      payload,
    );
  }

  @Post('pharmacies/:id/reactivate')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Réactiver une pharmacie suspendue' })
  @ApiOkResponse({ type: AdminPharmacyStatusResponseDto })
  @ApiUnauthorizedResponse({ description: 'Session absente ou expirée' })
  @ApiForbiddenResponse({ description: 'Accès réservé aux administrateurs' })
  @ApiNotFoundResponse({ description: 'Pharmacie introuvable' })
  @ApiConflictResponse({ description: 'Transition de statut invalide' })
  reactivateAdminPharmacy(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Req() request: AuthenticatedRequest,
  ): Promise<AdminPharmacyStatusResponseDto> {
    return this.adminService.reactivateAdminPharmacy(
      id,
      request.authenticatedUser.id,
    );
  }

  @Patch('pharmacies/:id/documents/:documentId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Valider ou refuser une pièce justificative d'une pharmacie" })
  @ApiOkResponse({ type: AdminReviewPharmacyDocumentResponseDto })
  @ApiUnauthorizedResponse({ description: 'Session absente ou expirée' })
  @ApiForbiddenResponse({ description: 'Accès réservé aux administrateurs' })
  @ApiNotFoundResponse({ description: 'Document introuvable pour cette officine' })
  reviewPharmacyDocument(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('documentId', new ParseUUIDPipe()) documentId: string,
    @Req() request: AuthenticatedRequest,
    @Body() payload: AdminReviewPharmacyDocumentDto,
  ): Promise<AdminReviewPharmacyDocumentResponseDto> {
    return this.adminService.reviewPharmacyDocument(
      id,
      documentId,
      request.authenticatedUser.id,
      payload,
    );
  }
}
