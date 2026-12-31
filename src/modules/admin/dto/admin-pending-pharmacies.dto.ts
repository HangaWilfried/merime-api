import { ApiProperty } from '@nestjs/swagger';
import { PharmacyStatusValue } from '../../pharmacies/dto/pharmacy-response.dto.js';

export class AdminPendingPharmacyListItemDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Pharmacie Saint-Luc' })
  name!: string;

  @ApiProperty({ example: 'Douala' })
  city!: string;

  @ApiProperty({ example: 'Akwa' })
  neighborhood!: string;

  @ApiProperty({ example: '+237699421805' })
  counterPhone!: string;

  @ApiProperty({ enum: PharmacyStatusValue })
  status!: PharmacyStatusValue;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;
}

export class AdminPendingPharmaciesResponseDto {
  @ApiProperty({ example: 3 })
  total!: number;

  @ApiProperty({ type: [AdminPendingPharmacyListItemDto] })
  items!: AdminPendingPharmacyListItemDto[];
}
