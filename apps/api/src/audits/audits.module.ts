import { Module } from '@nestjs/common';

import { AuthorizationModule } from '../authorization/authorization.module';
import { CompanyClassificationModule } from '../company-classification/company-classification.module';
import { NormativeModule } from '../normative/normative.module';
import { StorageModule } from '../storage/storage.module';
import { AuditEvaluationService } from './audit-evaluation.service';
import { AuditEvidenceService } from './audit-evidence.service';
import { AuditScopeService } from './audit-scope.service';
import { AuditScoringService } from './audit-scoring.service';
import { AuditStateService } from './audit-state.service';
import { AuditsController } from './audits.controller';
import { AuditsService } from './audits.service';

@Module({
  imports: [
    AuthorizationModule,
    CompanyClassificationModule,
    NormativeModule,
    StorageModule,
  ],
  controllers: [AuditsController],
  providers: [
    AuditsService,
    AuditScopeService,
    AuditScoringService,
    AuditStateService,
    AuditEvaluationService,
    AuditEvidenceService,
  ],
})
export class AuditsModule {}
