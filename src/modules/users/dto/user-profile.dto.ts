import { ApiProperty } from '@nestjs/swagger';
import {
  PharmacyRoleValue,
  PharmacyStatusValue,
} from '../../pharmacies/dto/pharmacy-response.dto.js';
import type { UserProfile } from '../users.repository.js';

export class UserPharmacySummaryDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  city!: string;

  @ApiProperty()
  neighborhood!: string;

  @ApiProperty({ enum: PharmacyStatusValue })
  status!: PharmacyStatusValue;

  @ApiProperty({ enum: PharmacyRoleValue })
  role!: PharmacyRoleValue;
}

export class UserProfileDto implements UserProfile {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ example: '+237689001234' })
  phone!: string;

  @ApiProperty({ enum: ['USER', 'ADMIN'] })
  platformRole!: UserProfile['platformRole'];

  @ApiProperty({ type: String, nullable: true })
  email!: string | null;

  @ApiProperty({ type: String, nullable: true })
  city!: string | null;

  @ApiProperty({ type: String, nullable: true })
  neighborhood!: string | null;

  @ApiProperty({ type: String, nullable: true })
  avatarUrl!: string | null;

  @ApiProperty({ type: [UserPharmacySummaryDto] })
  pharmacies!: UserPharmacySummaryDto[];
}
