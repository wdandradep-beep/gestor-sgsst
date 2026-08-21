import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { RequirePermissions } from '../authorization/decorators/require-permissions.decorator';
import { NormativeCatalogService } from './normative-catalog.service';

@Controller('companies/:companyId/normative-catalog')
@RequirePermissions('NORMATIVE_CATALOG_VIEW')
export class CompanyNormativeCatalogController {
  constructor(private readonly catalog: NormativeCatalogService) {}

  @Get()
  get(
    @Param('companyId', new ParseUUIDPipe({ version: '4' })) companyId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.catalog.resolveForCompany(companyId, user);
  }
}

