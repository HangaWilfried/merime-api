import { Inject, Injectable } from '@nestjs/common';
import {
  CATALOG_REPOSITORY,
  type CatalogListFilter,
  type CatalogRepository,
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
}
