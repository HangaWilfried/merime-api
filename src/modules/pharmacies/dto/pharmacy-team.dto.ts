import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsString, Matches } from 'class-validator';
import { PharmacyRoleValue } from './pharmacy-response.dto.js';

export class PharmacyTeamMemberDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  userId!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ example: '+237699112233' })
  phone!: string;

  @ApiProperty({ enum: PharmacyRoleValue })
  role!: PharmacyRoleValue;

  @ApiProperty()
  isCurrentUser!: boolean;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;
}

export class PharmacyTeamResponseDto {
  @ApiProperty({ format: 'uuid' })
  pharmacyId!: string;

  @ApiProperty()
  pharmacyName!: string;

  @ApiProperty({ enum: PharmacyRoleValue })
  currentUserRole!: PharmacyRoleValue;

  @ApiProperty({ type: [PharmacyTeamMemberDto] })
  members!: PharmacyTeamMemberDto[];
}

export class AddPharmacyMemberDto {
  @ApiProperty({ example: '+237699112233' })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().replace(/\s+/g, '') : value,
  )
  @IsString()
  @Matches(/^\+2376\d{8}$/, {
    message: 'Numéro camerounais E.164 invalide (+2376XXXXXXXX).',
  })
  phone!: string;

  @ApiProperty({ enum: [PharmacyRoleValue.PHARMACIST, PharmacyRoleValue.STAFF] })
  @IsIn([PharmacyRoleValue.PHARMACIST, PharmacyRoleValue.STAFF])
  role!: PharmacyRoleValue.PHARMACIST | PharmacyRoleValue.STAFF;
}

export class UpdatePharmacyMemberRoleDto {
  @ApiProperty({ enum: [PharmacyRoleValue.PHARMACIST, PharmacyRoleValue.STAFF] })
  @IsIn([PharmacyRoleValue.PHARMACIST, PharmacyRoleValue.STAFF])
  role!: PharmacyRoleValue.PHARMACIST | PharmacyRoleValue.STAFF;
}
