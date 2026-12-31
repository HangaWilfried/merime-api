import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CATALOG_REPOSITORY,
  type CatalogListFilter,
  type CatalogRepository,
  type CreateMedicineInput,
  type MedicineRecord,
  type UpdateMedicineInput,
} from './catalog.repository.js';

@Injectable()
export class CatalogService {
  constructor(
    @Inject(CATALOG_REPOSITORY)
    private readonly catalogRepository: CatalogRepository,
  ) {}

  listMedicines(filter: CatalogListFilter): Promise<MedicineRecord[]> {
    return this.catalogRepository.findMedicines(filter);
  }

  async getMedicineById(id: string): Promise<MedicineRecord> {
    const medicine = await this.catalogRepository.findMedicineById(id);
    if (!medicine) {
      throw new NotFoundException({
        code: 'CATALOG_MEDICINE_NOT_FOUND',
        message: 'Médicament introuvable dans le catalogue central.',
      });
    }
    return medicine;
  }

  async createMedicine(
    input: CreateMedicineInput & { force?: boolean },
  ): Promise<MedicineRecord> {
    if (!input.force) {
      await this.assertNoPotentialDuplicate(input);
    }

    return this.catalogRepository.createMedicine(input);
  }

  async updateMedicine(
    input: UpdateMedicineInput & { force?: boolean },
  ): Promise<MedicineRecord> {
    await this.getMedicineById(input.id);

    if (!input.force) {
      await this.assertNoPotentialDuplicate({
        ...input,
        excludeId: input.id,
      });
    }

    const updated = await this.catalogRepository.updateMedicine(input);
    if (!updated) {
      throw new NotFoundException({
        code: 'CATALOG_MEDICINE_NOT_FOUND',
        message: 'Médicament introuvable dans le catalogue central.',
      });
    }
    return updated;
  }

  async setMedicineActive(input: {
    id: string;
    adminUserId: string;
    isActive: boolean;
  }): Promise<MedicineRecord> {
    const updated = await this.catalogRepository.setMedicineActive(input);
    if (!updated) {
      throw new NotFoundException({
        code: 'CATALOG_MEDICINE_NOT_FOUND',
        message: 'Médicament introuvable dans le catalogue central.',
      });
    }
    return updated;
  }

  private async assertNoPotentialDuplicate(input: {
    brandName: string;
    dci: string;
    dosage: string;
    form: string;
    excludeId?: string;
  }): Promise<void> {
    const duplicate = await this.catalogRepository.findPotentialDuplicate({
      brandName: input.brandName,
      dci: input.dci,
      dosage: input.dosage,
      form: input.form,
      excludeId: input.excludeId,
    });
    if (duplicate) {
      throw new ConflictException({
        code: 'CATALOG_DUPLICATE_MEDICINE',
        message:
          'Une fiche similaire existe déjà dans le catalogue central.',
        details: {
          duplicate: {
            id: duplicate.id,
            brandName: duplicate.brandName,
            dci: duplicate.dci,
            dosage: duplicate.dosage,
            form: duplicate.form,
            laboratory: duplicate.laboratory,
            packaging: duplicate.packaging,
            requiresPrescription: duplicate.requiresPrescription,
            isActive: duplicate.isActive,
            createdAt: duplicate.createdAt.toISOString(),
          },
        },
      });
    }
  }
}
