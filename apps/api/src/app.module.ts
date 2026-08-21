import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';

import { AdminModule } from './admin/admin.module';
import { AuditsModule } from './audits/audits.module';
import { AuthGuard } from './auth/auth.guard';
import { AuthModule } from './auth/auth.module';
import { AuthorizationModule } from './authorization/authorization.module';
import { CompanyClassificationModule } from './company-classification/company-classification.module';
import { EmployeesModule } from './employees/employees.module';
import { CompanyCatalogsModule } from './company-catalogs/company-catalogs.module';
import { CompaniesModule } from './companies/companies.module';
import { OnboardingModule } from './onboarding/onboarding.module';
import { NormativeModule } from './normative/normative.module';
import { PermissionsGuard } from './authorization/permissions.guard';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    AuthorizationModule,
    CompanyClassificationModule,
    CompanyCatalogsModule,
    CompaniesModule,
    EmployeesModule,
    AuditsModule,
    AdminModule,
    OnboardingModule,
    NormativeModule,
  ],
  providers: [
    { provide: APP_GUARD, useExisting: AuthGuard },
    { provide: APP_GUARD, useExisting: PermissionsGuard },
  ],
})
export class AppModule {}
