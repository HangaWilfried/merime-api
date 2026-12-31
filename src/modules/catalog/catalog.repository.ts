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

export interface CreateMedicineInput {
  adminUserId: string;
  brandName: string;
  dci: string;
  dosage: string;
  form: string;
  laboratory: string;
  packaging: string;
  requiresPrescription: boolean;
}

export interface CatalogRepository {
  findMedicines(filter: CatalogListFilter): Promise<MedicineRecord[]>;
  findPotentialDuplicate(input: {
    brandName: string;
    dci: string;
    dosage: string;
    form: string;
  }): Promise<MedicineRecord | null>;
  createMedicine(input: CreateMedicineInput): Promise<MedicineRecord>;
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

  async findPotentialDuplicate(input: {
    brandName: string;
    dci: string;
    dosage: string;
    form: string;
  }): Promise<MedicineRecord | null> {
    const allMedicines = await this.prisma.db.orm.public.Medicine.all();
    const targetBrand = input.brandName.trim().toLowerCase();
    const targetDci = input.dci.trim().toLowerCase();
    const targetDosage = input.dosage.trim().toLowerCase();
    const targetForm = input.form.trim().toLowerCase();

    const match = allMedicines.find((medicine) => {
      const sameDosage = medicine.dosage.trim().toLowerCase() === targetDosage;
      const sameBrand = medicine.brandName.trim().toLowerCase() === targetBrand;
      const sameDci = medicine.dci.trim().toLowerCase() === targetDci;
      const sameForm = medicine.form.trim().toLowerCase() === targetForm;
      return (sameBrand && sameDosage) || (sameDci && sameDosage && sameForm);
    });

    if (!match) {
      return null;
    }

    return {
      id: match.id,
      brandName: match.brandName,
      dci: match.dci,
      dosage: match.dosage,
      form: match.form,
      laboratory: match.laboratory,
      packaging: match.packaging,
      requiresPrescription: match.requiresPrescription,
      createdAt: match.createdAt,
    };
  }

  async createMedicine(input: CreateMedicineInput): Promise<MedicineRecord> {
    return this.prisma.db.transaction(async (tx) => {
      const medicine = await tx.orm.public.Medicine.create({
        brandName: input.brandName.trim(),
        dci: input.dci.trim(),
        dosage: input.dosage.trim(),
        form: input.form.trim(),
        laboratory: input.laboratory.trim(),
        packaging: input.packaging.trim(),
        requiresPrescription: input.requiresPrescription,
      });

      await tx.orm.public.AuditLog.create({
        actorId: input.adminUserId,
        action: 'MEDICINE_CREATED',
        entityType: 'Medicine',
        entityId: medicine.id,
        metadata: {
          brandName: medicine.brandName,
          dci: medicine.dci,
        },
      });

      return {
        id: medicine.id,
        brandName: medicine.brandName,
        dci: medicine.dci,
        dosage: medicine.dosage,
        form: medicine.form,
        laboratory: medicine.laboratory,
        packaging: medicine.packaging,
        requiresPrescription: medicine.requiresPrescription,
        createdAt: medicine.createdAt,
      };
    });
  }
}
