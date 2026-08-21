import { Module } from '@nestjs/common';

import { AuthorizationModule } from '../authorization/authorization.module';
import { CompanyClassificationModule } from '../company-classification/company-classification.module';
import { StorageModule } from '../storage/storage.module';
import { CompaniesController } from './companies.controller';
import { CompaniesService } from './companies.service';

@Module({
  imports: [AuthorizationModule, CompanyClassificationModule, StorageModule],
  controllers: [CompaniesController],
  providers: [CompaniesService],
  exports: [CompaniesService],
})
export class CompaniesModule {}
