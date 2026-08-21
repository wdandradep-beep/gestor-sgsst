import { Module } from '@nestjs/common';

import { CompanyAccessService } from './company-access.service';
import { PermissionsGuard } from './permissions.guard';

@Module({
  providers: [PermissionsGuard, CompanyAccessService],
  exports: [PermissionsGuard, CompanyAccessService],
})
export class AuthorizationModule {}

