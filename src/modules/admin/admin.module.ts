import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { CatalogModule } from '../catalog/catalog.module.js';
import { PharmaciesModule } from '../pharmacies/pharmacies.module.js';
import { AdminController } from './controllers/admin.controller.js';
import { AdminGuard } from './guards/admin.guard.js';
import { AdminService } from './services/admin.service.js';

@Module({
  imports: [AuthModule, PharmaciesModule, CatalogModule],
  controllers: [AdminController],
  providers: [AdminService, AdminGuard],
})
export class AdminModule {}
