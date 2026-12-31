import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';

export interface MedicineRecord {
  id: string;
  brandName: string;
  dci: string;
  dosage: string;
  form: string;
  laboratory: string;
  packaging: string;
  requiresPrescription: boolean;
  createdAt: Date;
}

export interface CatalogListFilter {
  search?: string;
  prescription?: 'all' | 'rx' | 'otc';
}

export interface CatalogRepository {
  findMedicines(filter: CatalogListFilter): Promise<MedicineRecord[]>;
}

export const CATALOG_REPOSITORY = Symbol('CATALOG_REPOSITORY');

@Injectable()
export class PrismaCatalogRepository implements CatalogRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findMedicines(filter: CatalogListFilter): Promise<MedicineRecord[]> {
    const allMedicines = await this.prisma.db.orm.public.Medicine.orderBy(
      (m) => m.brandName.asc(),
    ).all();

    const normalizedSearch = filter.search?.trim().toLowerCase() ?? '';

    return allMedicines
      .filter((medicine) => {
        if (filter.prescription === 'rx' && !medicine.requiresPrescription) {
          return false;
        }
        if (filter.prescription === 'otc' && medicine.requiresPrescription) {
          return false;
        }
        if (normalizedSearch.length > 0) {
          const haystack =
            `${medicine.brandName} ${medicine.dci} ${medicine.dosage} ${medicine.form} ${medicine.laboratory} ${medicine.packaging}`.toLowerCase();
          if (!haystack.includes(normalizedSearch)) {
            return false;
          }
        }
        return true;
      })
      .map((medicine) => ({
        id: medicine.id,
        brandName: medicine.brandName,
        dci: medicine.dci,
        dosage: medicine.dosage,
        form: medicine.form,
        laboratory: medicine.laboratory,
        packaging: medicine.packaging,
        requiresPrescription: medicine.requiresPrescription,
        createdAt: medicine.createdAt,
      }));
  }
}
