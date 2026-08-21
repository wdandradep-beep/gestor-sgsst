import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { createReadStream } from 'node:fs';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { CompaniesService } from './companies.service';
import { UpdateCompanyDto } from './dto/update-company.dto';

@Controller('companies')
export class CompaniesController {
  constructor(private readonly companies: CompaniesService) {}

  @Get(':companyId')
  getById(
    @Param('companyId', new ParseUUIDPipe({ version: '4' })) companyId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.companies.getById(companyId, user);
  }

  @Patch(':companyId')
  update(
    @Param('companyId', new ParseUUIDPipe({ version: '4' })) companyId: string,
    @Body() dto: UpdateCompanyDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.companies.update(companyId, dto, user);
  }

  @Get(':companyId/applicability')
  applicability(
    @Param('companyId', new ParseUUIDPipe({ version: '4' })) companyId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.companies.applicability(companyId, user);
  }

  @Post(':companyId/logo')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }))
  uploadLogo(
    @Param('companyId', new ParseUUIDPipe({ version: '4' })) companyId: string,
    @UploadedFile() file: Express.Multer.File | undefined,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.companies.uploadLogo(companyId, file, user);
  }

  @Get(':companyId/logo')
  async getLogo(
    @Param('companyId', new ParseUUIDPipe({ version: '4' })) companyId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const logo = await this.companies.getLogo(companyId, user);
    return new StreamableFile(createReadStream(logo.absolutePath), {
      type: logo.mimeType,
      disposition: `inline; filename="${logo.originalName.replaceAll('"', '')}"`,
      length: Number(logo.sizeBytes),
    });
  }
}
