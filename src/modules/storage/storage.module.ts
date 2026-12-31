import { Module } from '@nestjs/common';
import { S3StorageService } from './s3-storage.service.js';
import { OBJECT_STORAGE } from './storage.types.js';

@Module({
  providers: [
    S3StorageService,
    {
      provide: OBJECT_STORAGE,
      useExisting: S3StorageService,
    },
  ],
  exports: [OBJECT_STORAGE],
})
export class StorageModule {}
