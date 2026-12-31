import { Module } from '@nestjs/common';
import {
  CATALOG_REPOSITORY,
  PrismaCatalogRepository,
} from './catalog.repository.js';
import { CatalogService } from './catalog.service.js';

@Module({
  providers: [
    CatalogService,
    {
      provide: CATALOG_REPOSITORY,
      useClass: PrismaCatalogRepository,
    },
  ],
  exports: [CatalogService, CATALOG_REPOSITORY],
})
export class CatalogModule {}
