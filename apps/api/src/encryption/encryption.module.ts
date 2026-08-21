import { Module } from '@nestjs/common';

import { HealthEncryptionService } from './health-encryption.service';

@Module({
  providers: [HealthEncryptionService],
  exports: [HealthEncryptionService],
})
export class EncryptionModule {}
