import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthenticatedRequest } from '../../auth/auth-session.guard.js';
import type {
  PharmacyRoleValue,
  PharmacyStatusValue,
} from '../dto/pharmacy-response.dto.js';
import {
  PHARMACIES_REPOSITORY,
  type PharmaciesRepository,
} from '../repositories/pharmacies.repository.js';

export const PHARMACY_ROLES_KEY = 'pharmacy_roles';
export const ALLOW_INACTIVE_PHARMACY_KEY = 'allow_inactive_pharmacy';

export const RequirePharmacyRoles = (...roles: PharmacyRoleValue[]) =>
  SetMetadata(PHARMACY_ROLES_KEY, roles);

export const AllowInactivePharmacy = () =>
  SetMetadata(ALLOW_INACTIVE_PHARMACY_KEY, true);

export interface PharmacyMembershipContext {
  pharmacyId: string;
  pharmacyStatus: PharmacyStatusValue;
  role: PharmacyRoleValue;
}

export interface PharmacyRequest extends AuthenticatedRequest {
  pharmacyMembership: PharmacyMembershipContext;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class PharmacyAccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(PHARMACIES_REPOSITORY)
    private readonly pharmaciesRepository: PharmaciesRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<PharmacyRequest>();
    const user = request.authenticatedUser;

    if (!user) {
      throw new UnauthorizedException({
        code: 'AUTH_SESSION_REQUIRED',
        message: 'Authentification requise.',
        details: {},
      });
    }

    const pharmacyId =
      typeof request.params?.pharmacyId === 'string'
        ? request.params.pharmacyId.trim()
        : '';

    if (!UUID_REGEX.test(pharmacyId)) {
      throw new BadRequestException({
        code: 'PHARMACY_ID_INVALID',
        message: "Identifiant d'officine invalide.",
        details: {},
      });
    }

    const membership = await this.pharmaciesRepository.findPharmacyMembership(
      pharmacyId,
      user.id,
    );

    if (!membership) {
      throw new ForbiddenException({
        code: 'PHARMACY_ACCESS_DENIED',
        message: 'Accès refusé à cette officine.',
        details: {},
      });
    }

    const allowedRoles = this.reflector.getAllAndOverride<
      PharmacyRoleValue[] | undefined
    >(PHARMACY_ROLES_KEY, [context.getHandler(), context.getClass()]);

    if (
      allowedRoles &&
      allowedRoles.length > 0 &&
      !allowedRoles.includes(membership.role)
    ) {
      throw new ForbiddenException({
        code: 'PHARMACY_ROLE_FORBIDDEN',
        message: "Permissions insuffisantes pour cette action dans l'officine.",
        details: {},
      });
    }

    const allowInactive = this.reflector.getAllAndOverride<boolean | undefined>(
      ALLOW_INACTIVE_PHARMACY_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!allowInactive && membership.pharmacyStatus !== 'ACTIVE') {
      throw new ForbiddenException({
        code: 'PHARMACY_NOT_ACTIVE',
        message: "L'officine doit être active pour accéder à cet espace.",
        details: { status: membership.pharmacyStatus },
      });
    }

    request.pharmacyMembership = membership;
    return true;
  }
}
