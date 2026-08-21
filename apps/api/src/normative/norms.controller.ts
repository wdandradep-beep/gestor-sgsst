import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';

import { RequirePermissions } from '../authorization/decorators/require-permissions.decorator';
import { CatalogQueryDto } from './dto/catalog-query.dto';
import { NormativeCatalogService } from './normative-catalog.service';

@Controller('norms')
@RequirePermissions('NORMATIVE_CATALOG_VIEW')
export class NormsController {
  constructor(private readonly catalog: NormativeCatalogService) {}

  @Get()
  list() {
    return this.catalog.listNorms();
  }

  @Get(':normId')
  get(@Param('normId', new ParseUUIDPipe({ version: '4' })) normId: string) {
    return this.catalog.getNorm(normId);
  }

  @Get(':normId/active-version')
  activeVersion(@Param('normId', new ParseUUIDPipe({ version: '4' })) normId: string) {
    return this.catalog.getActiveVersion(normId);
  }

  @Get(':normId/versions')
  versions(@Param('normId', new ParseUUIDPipe({ version: '4' })) normId: string) {
    return this.catalog.listVersions(normId);
  }

  @Get(':normId/versions/:versionId')
  version(
    @Param('normId', new ParseUUIDPipe({ version: '4' })) normId: string,
    @Param('versionId', new ParseUUIDPipe({ version: '4' })) versionId: string,
  ) {
    return this.catalog.getVersion(normId, versionId);
  }

  @Get(':normId/versions/:versionId/catalog')
  async versionCatalog(
    @Param('normId', new ParseUUIDPipe({ version: '4' })) normId: string,
    @Param('versionId', new ParseUUIDPipe({ version: '4' })) versionId: string,
    @Query() query: CatalogQueryDto,
  ) {
    await this.catalog.getVersion(normId, versionId);
    return this.catalog.resolveCatalog({
      normVersionId: versionId,
      applicabilityProfileCode: query.profile,
    });
  }
}

