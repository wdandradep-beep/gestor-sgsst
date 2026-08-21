import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { CompanyCatalogsService } from './company-catalogs.service';
import {
  CreateCostCenterDto,
  CreatePositionDto,
  CreateWorkCenterDto,
  UpdateCostCenterDto,
  UpdatePositionDto,
  UpdateWorkCenterDto,
} from './dto/catalog.dto';

@Controller('companies/:companyId')
export class CompanyCatalogsController {
  constructor(private readonly catalogs: CompanyCatalogsService) {}

  @Get('work-centers')
  workCenters(
    @Param('companyId', new ParseUUIDPipe({ version: '4' })) companyId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.catalogs.listWorkCenters(companyId, user.id);
  }

  @Post('work-centers')
  createWorkCenter(
    @Param('companyId', new ParseUUIDPipe({ version: '4' })) companyId: string,
    @Body() dto: CreateWorkCenterDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.catalogs.createWorkCenter(companyId, dto, user.id);
  }

  @Patch('work-centers/:id')
  updateWorkCenter(
    @Param('companyId', new ParseUUIDPipe({ version: '4' })) companyId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: UpdateWorkCenterDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.catalogs.updateWorkCenter(companyId, id, dto, user.id);
  }

  @Get('positions')
  positions(
    @Param('companyId', new ParseUUIDPipe({ version: '4' })) companyId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.catalogs.listPositions(companyId, user.id);
  }

  @Post('positions')
  createPosition(
    @Param('companyId', new ParseUUIDPipe({ version: '4' })) companyId: string,
    @Body() dto: CreatePositionDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.catalogs.createPosition(companyId, dto, user.id);
  }

  @Patch('positions/:id')
  updatePosition(
    @Param('companyId', new ParseUUIDPipe({ version: '4' })) companyId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: UpdatePositionDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.catalogs.updatePosition(companyId, id, dto, user.id);
  }

  @Get('cost-centers')
  costCenters(
    @Param('companyId', new ParseUUIDPipe({ version: '4' })) companyId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.catalogs.listCostCenters(companyId, user.id);
  }

  @Post('cost-centers')
  createCostCenter(
    @Param('companyId', new ParseUUIDPipe({ version: '4' })) companyId: string,
    @Body() dto: CreateCostCenterDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.catalogs.createCostCenter(companyId, dto, user.id);
  }

  @Patch('cost-centers/:id')
  updateCostCenter(
    @Param('companyId', new ParseUUIDPipe({ version: '4' })) companyId: string,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: UpdateCostCenterDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.catalogs.updateCostCenter(companyId, id, dto, user.id);
  }
}
