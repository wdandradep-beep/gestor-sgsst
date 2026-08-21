import { Module } from '@nestjs/common';

import { CompanyClassificationModule } from '../company-classification/company-classification.module';
import { OnboardingController } from './onboarding.controller';
import { OnboardingService } from './onboarding.service';

@Module({
  imports: [CompanyClassificationModule],
  controllers: [OnboardingController],
  providers: [OnboardingService],
})
export class OnboardingModule {}
