import { Module } from '@nestjs/common';

import { AuthorizationModule } from '../authorization/authorization.module';
import { CompanyClassificationModule } from '../company-classification/company-classification.module';
import { CompanyNormativeCatalogController } from './company-normative-catalog.controller';
import { NormativeCatalogService } from './normative-catalog.service';
import { NormativeIntegrityService } from './normative-integrity.service';
import { NormsController } from './norms.controller';

@Module({
  imports: [AuthorizationModule, CompanyClassificationModule],
  controllers: [NormsController, CompanyNormativeCatalogController],
  providers: [NormativeCatalogService, NormativeIntegrityService],
  exports: [NormativeCatalogService, NormativeIntegrityService],
})
export class NormativeModule {}

