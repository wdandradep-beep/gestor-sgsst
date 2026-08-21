import { Module } from '@nestjs/common';

import { CompanyClassificationService } from './company-classification.service';

@Module({
  providers: [CompanyClassificationService],
  exports: [CompanyClassificationService],
})
export class CompanyClassificationModule {}
