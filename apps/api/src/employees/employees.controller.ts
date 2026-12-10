import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { createReadStream } from 'node:fs';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { RequirePermissions } from '../authorization/decorators/require-permissions.decorator';
import { ChangeEmploymentStatusDto, VersionDto } from './dto/employee-actions.dto';
import { CreateEmployeeDto, UpdateEmployeeDto } from './dto/employee-data.dto';
import {
  ArchiveEmployeeDocumentDto,
  CreateDocumentGrantDto,
  CreateEmployeeDocumentDto,
  EmployeeDocumentsQueryDto,
  RevokeDocumentGrantDto,
} from './dto/employee-document.dto';
import { EmployeeQueryDto } from './dto/employee-query.dto';
import { CreateLaborNoveltyDto, UpdateLaborNoveltyDto } from './dto/labor-novelty.dto';
import { UpdatePrivateHealthDto } from './dto/private-health.dto';
import { EmployeeDocumentsService } from './employee-documents.service';
import { EmployeesService } from './employees.service';
import { LaborNoveltiesService } from './labor-novelties.service';
import { PrivateHealthService } from './private-health.service';

@Controller('employees')
export class EmployeesController {
  constructor(
    private readonly employees: EmployeesService,
    private readonly health: PrivateHealthService,
    private readonly documents: EmployeeDocumentsService,
    private readonly novelties: LaborNoveltiesService,
  ) {}

  @Get()
  @RequirePermissions('EMPLOYEE_VIEW')
  list(@Query() query: EmployeeQueryDto, @CurrentUser() user: AuthenticatedUser) {
    return this.employees.list(query, user);
  }

  @Post()
  @RequirePermissions('EMPLOYEE_MANAGE')
  create(@Body() dto: CreateEmployeeDto, @CurrentUser() user: AuthenticatedUser) {
    return this.employees.create(dto, user);
  }

  @Get(':employeeId')
  @RequirePermissions('EMPLOYEE_VIEW')
  getById(
    @Param('employeeId', new ParseUUIDPipe({ version: '4' })) employeeId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.employees.getById(employeeId, user);
  }

  @Patch(':employeeId')
  @RequirePermissions('EMPLOYEE_MANAGE')
  update(
    @Param('employeeId', new ParseUUIDPipe({ version: '4' })) employeeId: string,
    @Body() dto: UpdateEmployeeDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.employees.updateDraft(employeeId, dto, user);
  }

  @Post(':employeeId/finalize')
  @RequirePermissions('EMPLOYEE_MANAGE')
  finalize(
    @Param('employeeId', new ParseUUIDPipe({ version: '4' })) employeeId: string,
    @Body() dto: VersionDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.employees.finalize(employeeId, dto, user);
  }

  @Post(':employeeId/status')
  @RequirePermissions('EMPLOYEE_MANAGE')
  status(
    @Param('employeeId', new ParseUUIDPipe({ version: '4' })) employeeId: string,
    @Body() dto: ChangeEmploymentStatusDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.employees.changeStatus(employeeId, dto, user);
  }

  @Get(':employeeId/history')
  @RequirePermissions('EMPLOYEE_VIEW', 'TRACEABILITY_VIEW')
  history(
    @Param('employeeId', new ParseUUIDPipe({ version: '4' })) employeeId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.employees.history(employeeId, user);
  }

  @Get(':employeeId/labor-novelties')
  @RequirePermissions('EMPLOYEE_VIEW')
  laborNovelties(
    @Param('employeeId', new ParseUUIDPipe({ version: '4' })) employeeId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.novelties.list(employeeId, user);
  }

  @Post(':employeeId/labor-novelties')
  @RequirePermissions('EMPLOYEE_MANAGE')
  createLaborNovelty(
    @Param('employeeId', new ParseUUIDPipe({ version: '4' })) employeeId: string,
    @Body() dto: CreateLaborNoveltyDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.novelties.create(employeeId, dto, user);
  }

  @Patch(':employeeId/labor-novelties/:noveltyId')
  @RequirePermissions('EMPLOYEE_MANAGE')
  updateLaborNovelty(
    @Param('employeeId', new ParseUUIDPipe({ version: '4' })) employeeId: string,
    @Param('noveltyId', new ParseUUIDPipe({ version: '4' })) noveltyId: string,
    @Body() dto: UpdateLaborNoveltyDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.novelties.update(employeeId, noveltyId, dto, user);
  }

  @Get(':employeeId/private-health')
  @RequirePermissions('SENSITIVE_INFORMATION_VIEW')
  privateHealth(
    @Param('employeeId', new ParseUUIDPipe({ version: '4' })) employeeId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.health.get(employeeId, user);
  }

  @Put(':employeeId/private-health')
  @RequirePermissions('SENSITIVE_INFORMATION_VIEW', 'EMPLOYEE_MANAGE')
  updatePrivateHealth(
    @Param('employeeId', new ParseUUIDPipe({ version: '4' })) employeeId: string,
    @Body() dto: UpdatePrivateHealthDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.health.update(employeeId, dto, user);
  }

  @Get(':employeeId/documents')
  documentsList(
    @Param('employeeId', new ParseUUIDPipe({ version: '4' })) employeeId: string,
    @Query() query: EmployeeDocumentsQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.documents.list(employeeId, query, user);
  }

  @Post(':employeeId/documents')
  @RequirePermissions('DOCUMENT_MANAGE')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }))
  uploadDocument(
    @Param('employeeId', new ParseUUIDPipe({ version: '4' })) employeeId: string,
    @Body() dto: CreateEmployeeDocumentDto,
    @UploadedFile() file: Express.Multer.File | undefined,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.documents.upload(employeeId, dto, file, user);
  }

  @Get(':employeeId/documents/:documentId/download')
  async downloadDocument(
    @Param('employeeId', new ParseUUIDPipe({ version: '4' })) employeeId: string,
    @Param('documentId', new ParseUUIDPipe({ version: '4' })) documentId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const document = await this.documents.download(employeeId, documentId, user);
    return new StreamableFile(createReadStream(document.absolutePath), {
      type: document.mimeType,
      disposition: `attachment; filename="${document.originalName.replaceAll('"', '')}"`,
      length: Number(document.sizeBytes),
    });
  }

  @Post(':employeeId/documents/:documentId/archive')
  @RequirePermissions('DOCUMENT_MANAGE')
  archiveDocument(
    @Param('employeeId', new ParseUUIDPipe({ version: '4' })) employeeId: string,
    @Param('documentId', new ParseUUIDPipe({ version: '4' })) documentId: string,
    @Body() dto: ArchiveEmployeeDocumentDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.documents.archive(employeeId, documentId, dto, user);
  }

  @Post(':employeeId/documents/:documentId/access-grants')
  @RequirePermissions('DOCUMENT_MANAGE')
  createGrant(
    @Param('employeeId', new ParseUUIDPipe({ version: '4' })) employeeId: string,
    @Param('documentId', new ParseUUIDPipe({ version: '4' })) documentId: string,
    @Body() dto: CreateDocumentGrantDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.documents.createGrant(employeeId, documentId, dto, user);
  }

  @Delete(':employeeId/documents/:documentId/access-grants/:grantId')
  @RequirePermissions('DOCUMENT_MANAGE')
  revokeGrant(
    @Param('employeeId', new ParseUUIDPipe({ version: '4' })) employeeId: string,
    @Param('documentId', new ParseUUIDPipe({ version: '4' })) documentId: string,
    @Param('grantId', new ParseUUIDPipe({ version: '4' })) grantId: string,
    @Body() dto: RevokeDocumentGrantDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.documents.revokeGrant(employeeId, documentId, grantId, dto, user);
  }
}
