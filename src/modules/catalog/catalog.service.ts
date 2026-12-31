import { ConflictException, Inject, Injectable } from '@nestjs/common';
import {
  CATALOG_REPOSITORY,
  type CatalogListFilter,
  type CatalogRepository,
  type CreateMedicineInput,
  type MedicineRecord,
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

  async createMedicine(
    input: CreateMedicineInput & { force?: boolean },
  ): Promise<MedicineRecord> {
    if (!input.force) {
      const duplicate = await this.catalogRepository.findPotentialDuplicate({
        brandName: input.brandName,
        dci: input.dci,
        dosage: input.dosage,
        form: input.form,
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
              createdAt: duplicate.createdAt.toISOString(),
            },
          },
        });
      }
    }

    return this.catalogRepository.createMedicine(input);
  }
}
