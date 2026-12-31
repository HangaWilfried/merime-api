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
  isActive: boolean;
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

export interface UpdateMedicineInput extends CreateMedicineInput {
  id: string;
}

export interface CatalogRepository {
  findMedicines(filter: CatalogListFilter): Promise<MedicineRecord[]>;
  findMedicineById(id: string): Promise<MedicineRecord | null>;
  findPotentialDuplicate(input: {
    brandName: string;
    dci: string;
    dosage: string;
    form: string;
    excludeId?: string;
  }): Promise<MedicineRecord | null>;
  createMedicine(input: CreateMedicineInput): Promise<MedicineRecord>;
  updateMedicine(input: UpdateMedicineInput): Promise<MedicineRecord | null>;
  setMedicineActive(input: {
    id: string;
    adminUserId: string;
    isActive: boolean;
  }): Promise<MedicineRecord | null>;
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
        isActive: medicine.isActive,
        createdAt: medicine.createdAt,
      }));
  }

  async findMedicineById(id: string): Promise<MedicineRecord | null> {
    const medicine = await this.prisma.db.orm.public.Medicine.where({
      id,
    }).first();

    if (!medicine) {
      return null;
    }

    return {
      id: medicine.id,
      brandName: medicine.brandName,
      dci: medicine.dci,
      dosage: medicine.dosage,
      form: medicine.form,
      laboratory: medicine.laboratory,
      packaging: medicine.packaging,
      requiresPrescription: medicine.requiresPrescription,
      isActive: medicine.isActive,
      createdAt: medicine.createdAt,
    };
  }

  async findPotentialDuplicate(input: {
    brandName: string;
    dci: string;
    dosage: string;
    form: string;
    excludeId?: string;
  }): Promise<MedicineRecord | null> {
    const allMedicines = await this.prisma.db.orm.public.Medicine.all();
    const targetBrand = input.brandName.trim().toLowerCase();
    const targetDci = input.dci.trim().toLowerCase();
    const targetDosage = input.dosage.trim().toLowerCase();
    const targetForm = input.form.trim().toLowerCase();

    const match = allMedicines.find((medicine) => {
      if (input.excludeId && medicine.id === input.excludeId) {
        return false;
      }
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
      isActive: match.isActive,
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
        isActive: true,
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
        isActive: medicine.isActive,
        createdAt: medicine.createdAt,
      };
    });
  }

  async updateMedicine(input: UpdateMedicineInput): Promise<MedicineRecord | null> {
    return this.prisma.db.transaction(async (tx) => {
      const existing = await tx.orm.public.Medicine.where({
        id: input.id,
      }).first();

      if (!existing) {
        return null;
      }

      const updated = await tx.orm.public.Medicine.where({
        id: input.id,
      }).updateFirst({
        brandName: input.brandName.trim(),
        dci: input.dci.trim(),
        dosage: input.dosage.trim(),
        form: input.form.trim(),
        laboratory: input.laboratory.trim(),
        packaging: input.packaging.trim(),
        requiresPrescription: input.requiresPrescription,
      });

      if (!updated) {
        return null;
      }

      await tx.orm.public.AuditLog.create({
        actorId: input.adminUserId,
        action: 'MEDICINE_UPDATED',
        entityType: 'Medicine',
        entityId: updated.id,
        metadata: {
          brandName: updated.brandName,
          dci: updated.dci,
          isActive: updated.isActive,
        },
      });

      return {
        id: updated.id,
        brandName: updated.brandName,
        dci: updated.dci,
        dosage: updated.dosage,
        form: updated.form,
        laboratory: updated.laboratory,
        packaging: updated.packaging,
        requiresPrescription: updated.requiresPrescription,
        isActive: updated.isActive,
        createdAt: updated.createdAt,
      };
    });
  }

  async setMedicineActive(input: {
    id: string;
    adminUserId: string;
    isActive: boolean;
  }): Promise<MedicineRecord | null> {
    return this.prisma.db.transaction(async (tx) => {
      const updated = await tx.orm.public.Medicine.where({
        id: input.id,
      }).updateFirst({
        isActive: input.isActive,
      });

      if (!updated) {
        return null;
      }

      await tx.orm.public.AuditLog.create({
        actorId: input.adminUserId,
        action: input.isActive ? 'MEDICINE_REACTIVATED' : 'MEDICINE_ARCHIVED',
        entityType: 'Medicine',
        entityId: updated.id,
        metadata: {
          brandName: updated.brandName,
          isActive: updated.isActive,
        },
      });

      return {
        id: updated.id,
        brandName: updated.brandName,
        dci: updated.dci,
        dosage: updated.dosage,
        form: updated.form,
        laboratory: updated.laboratory,
        packaging: updated.packaging,
        requiresPrescription: updated.requiresPrescription,
        isActive: updated.isActive,
        createdAt: updated.createdAt,
      };
    });
  }
}
