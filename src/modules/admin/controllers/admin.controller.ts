import { Controller, Get, UseGuards } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AuthSessionGuard } from '../../auth/auth-session.guard.js';
import { AdminDashboardDto } from '../dto/admin-dashboard.dto.js';
import { AdminPendingPharmaciesResponseDto } from '../dto/admin-pending-pharmacies.dto.js';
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
}
