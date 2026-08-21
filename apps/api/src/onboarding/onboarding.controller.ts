import { Body, Controller, Post } from '@nestjs/common';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { CreateCompanyOnboardingDto } from './dto/create-company-onboarding.dto';
import { OnboardingService } from './onboarding.service';

@Controller('onboarding')
export class OnboardingController {
  constructor(private readonly onboarding: OnboardingService) {}

  @Post('company')
  createCompany(
    @Body() dto: CreateCompanyOnboardingDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.onboarding.createCompany(user.id, dto);
  }
}
