import {
  Body,
  Controller,
  Get,
  Headers,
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
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  AuthSessionGuard,
  type AuthenticatedRequest,
} from '../auth/auth-session.guard.js';
import {
  CreatePatientReservationDto,
  PatientGuardPharmaciesResponseDto,
  PatientMedicineSearchResponseDto,
  PatientPharmacyDetailDto,
  PatientReservationDto,
  PatientReservationListResponseDto,
} from './dto/patient.dto.js';
import { PatientService } from './patient.service.js';

@ApiTags('Patient')
@Controller('api/v1/patient')
export class PatientController {
  constructor(private readonly patientService: PatientService) {}

  @Get('medicines')
  @ApiOperation({
    summary: 'Rechercher des médicaments disponibles dans les officines actives',
  })
  @ApiQuery({ name: 'q', required: false, type: String })
  @ApiQuery({ name: 'city', required: false, type: String })
  @ApiQuery({ name: 'neighborhood', required: false, type: String })
  @ApiQuery({ name: 'guardOnly', required: false, type: Boolean })
  @ApiQuery({ name: 'requiresPrescription', required: false, type: Boolean })
  @ApiQuery({ name: 'unlockToken', required: false, type: String })
  @ApiOkResponse({ type: PatientMedicineSearchResponseDto })
  searchMedicines(
    @Headers('x-merime-unlock-token') unlockTokenHeader?: string,
    @Query('q') query?: string,
    @Query('city') city?: string,
    @Query('neighborhood') neighborhood?: string,
    @Query('guardOnly') guardOnly?: string,
    @Query('requiresPrescription') requiresPrescription?: string,
    @Query('unlockToken') unlockTokenQuery?: string,
  ): Promise<PatientMedicineSearchResponseDto> {
    return this.patientService.searchMedicineOffers({
      q: query,
      city,
      neighborhood,
      guardOnly: guardOnly === 'true',
      requiresPrescription:
        requiresPrescription === 'true'
          ? true
          : requiresPrescription === 'false'
            ? false
            : undefined,
      unlockToken: unlockTokenHeader ?? unlockTokenQuery,
    });
  }

  @Get('guard-pharmacies')
  @ApiOperation({ summary: 'Lister les pharmacies de garde actives' })
  @ApiQuery({ name: 'q', required: false, type: String })
  @ApiQuery({ name: 'city', required: false, type: String })
  @ApiQuery({ name: 'neighborhood', required: false, type: String })
  @ApiOkResponse({ type: PatientGuardPharmaciesResponseDto })
  listGuardPharmacies(
    @Query('q') query?: string,
    @Query('city') city?: string,
    @Query('neighborhood') neighborhood?: string,
  ): Promise<PatientGuardPharmaciesResponseDto> {
    return this.patientService.listGuardPharmacies({
      q: query,
      city,
      neighborhood,
    });
  }

  @Get('pharmacies/:pharmacyId')
  @ApiOperation({ summary: 'Consulter la fiche publique d’une officine active' })
  @ApiParam({ name: 'pharmacyId', format: 'uuid' })
  @ApiOkResponse({ type: PatientPharmacyDetailDto })
  @ApiNotFoundResponse({ description: 'Pharmacie introuvable' })
  getPublicPharmacyDetail(
    @Param('pharmacyId', new ParseUUIDPipe()) pharmacyId: string,
  ): Promise<PatientPharmacyDetailDto> {
    return this.patientService.getPublicPharmacyDetail(pharmacyId);
  }

  @Post('reservations')
  @UseGuards(AuthSessionGuard)
  @ApiCookieAuth('sessionCookie')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Créer une réservation patient (à régler au comptoir)' })
  @ApiCreatedResponse({ type: PatientReservationDto })
  @ApiUnauthorizedResponse({ description: 'Session requise' })
  @ApiNotFoundResponse({ description: 'Pharmacie ou produit introuvable' })
  @ApiConflictResponse({ description: 'Stock disponible insuffisant' })
  createReservation(
    @Req() request: AuthenticatedRequest,
    @Body() payload: CreatePatientReservationDto,
  ): Promise<PatientReservationDto> {
    return this.patientService.createReservation(
      request.authenticatedUser,
      payload,
    );
  }

  @Get('reservations')
  @UseGuards(AuthSessionGuard)
  @ApiCookieAuth('sessionCookie')
  @ApiOperation({ summary: 'Lister les réservations du patient connecté' })
  @ApiOkResponse({ type: PatientReservationListResponseDto })
  @ApiUnauthorizedResponse({ description: 'Session requise' })
  listReservations(
    @Req() request: AuthenticatedRequest,
  ): Promise<PatientReservationListResponseDto> {
    return this.patientService.listReservations(request.authenticatedUser.id);
  }

  @Get('reservations/:reservationId')
  @UseGuards(AuthSessionGuard)
  @ApiCookieAuth('sessionCookie')
  @ApiOperation({ summary: 'Consulter le détail et le code de retrait d’une réservation' })
  @ApiParam({ name: 'reservationId', format: 'uuid' })
  @ApiOkResponse({ type: PatientReservationDto })
  @ApiUnauthorizedResponse({ description: 'Session requise' })
  @ApiNotFoundResponse({ description: 'Réservation introuvable' })
  getReservation(
    @Req() request: AuthenticatedRequest,
    @Param('reservationId', new ParseUUIDPipe()) reservationId: string,
  ): Promise<PatientReservationDto> {
    return this.patientService.getReservation(
      request.authenticatedUser.id,
      reservationId,
    );
  }

  @Patch('reservations/:reservationId/cancel')
  @UseGuards(AuthSessionGuard)
  @ApiCookieAuth('sessionCookie')
  @ApiOperation({ summary: 'Annuler une réservation patient et libérer le stock réservé' })
  @ApiParam({ name: 'reservationId', format: 'uuid' })
  @ApiOkResponse({ type: PatientReservationDto })
  @ApiUnauthorizedResponse({ description: 'Session requise' })
  @ApiNotFoundResponse({ description: 'Réservation introuvable' })
  @ApiConflictResponse({ description: 'Réservation déjà traitée' })
  cancelReservation(
    @Req() request: AuthenticatedRequest,
    @Param('reservationId', new ParseUUIDPipe()) reservationId: string,
  ): Promise<PatientReservationDto> {
    return this.patientService.cancelReservation(
      request.authenticatedUser.id,
      reservationId,
    );
  }
}
