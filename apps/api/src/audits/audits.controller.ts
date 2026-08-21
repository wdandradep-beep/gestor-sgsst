import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { createReadStream } from 'node:fs';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { AuditEvaluationService } from './audit-evaluation.service';
import { AuditEvidenceService } from './audit-evidence.service';
import { AuditStateService } from './audit-state.service';
import { AuditsService } from './audits.service';
import {
  ArchiveAuditEvidenceDto,
  AssignAuditorDto,
  AuditEvidenceDto,
  AuditResponseDto,
  AuditReviewDto,
  AuditTransitionDto,
  RequestAuditReviewDto,
  RevokeAuditAssignmentDto,
} from './dto/audit-actions.dto';
import { AuditEvaluationQueryDto, AuditQueryDto } from './dto/audit-query.dto';
import { CreateAuditDto } from './dto/create-audit.dto';

@Controller('audits')
export class AuditsController {
  constructor(
    private readonly audits: AuditsService,
    private readonly evaluation: AuditEvaluationService,
    private readonly evidence: AuditEvidenceService,
    private readonly state: AuditStateService,
  ) {}

  @Post()
  create(@Body() dto: CreateAuditDto, @CurrentUser() user: AuthenticatedUser) {
    return this.audits.create(dto, user);
  }

  @Get()
  list(@Query() query: AuditQueryDto, @CurrentUser() user: AuthenticatedUser) {
    return this.audits.list(query, user);
  }

  @Get(':auditId')
  detail(
    @Param('auditId', new ParseUUIDPipe({ version: '4' })) auditId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.audits.detail(auditId, user);
  }

  @Get(':auditId/eligible-auditors')
  eligibleAuditors(
    @Param('auditId', new ParseUUIDPipe({ version: '4' })) auditId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.audits.eligibleAuditors(auditId, user);
  }

  @Post(':auditId/assignments')
  assign(
    @Param('auditId', new ParseUUIDPipe({ version: '4' })) auditId: string,
    @Body() dto: AssignAuditorDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.audits.assign(auditId, dto, user);
  }

  @Delete(':auditId/assignments/:assignmentId')
  revokeAssignment(
    @Param('auditId', new ParseUUIDPipe({ version: '4' })) auditId: string,
    @Param('assignmentId', new ParseUUIDPipe({ version: '4' })) assignmentId: string,
    @Body() dto: RevokeAuditAssignmentDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.audits.revokeAssignment(auditId, assignmentId, dto, user);
  }

  @Post(':auditId/transitions')
  transition(
    @Param('auditId', new ParseUUIDPipe({ version: '4' })) auditId: string,
    @Body() dto: AuditTransitionDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.state.transition(auditId, dto, user);
  }

  @Get(':auditId/evaluation')
  getEvaluation(
    @Param('auditId', new ParseUUIDPipe({ version: '4' })) auditId: string,
    @Query() query: AuditEvaluationQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.evaluation.evaluation(auditId, query, user);
  }

  @Patch(':auditId/items/:itemId/response')
  respond(
    @Param('auditId', new ParseUUIDPipe({ version: '4' })) auditId: string,
    @Param('itemId', new ParseUUIDPipe({ version: '4' })) itemId: string,
    @Body() dto: AuditResponseDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.evaluation.respond(auditId, itemId, dto, user);
  }

  @Get(':auditId/items/:itemId/responses')
  responseHistory(
    @Param('auditId', new ParseUUIDPipe({ version: '4' })) auditId: string,
    @Param('itemId', new ParseUUIDPipe({ version: '4' })) itemId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.evaluation.history(auditId, itemId, user);
  }

  @Post(':auditId/items/:itemId/reviews')
  review(
    @Param('auditId', new ParseUUIDPipe({ version: '4' })) auditId: string,
    @Param('itemId', new ParseUUIDPipe({ version: '4' })) itemId: string,
    @Body() dto: AuditReviewDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.evaluation.review(auditId, itemId, dto, user);
  }

  @Post(':auditId/request-review')
  requestReview(
    @Param('auditId', new ParseUUIDPipe({ version: '4' })) auditId: string,
    @Body() dto: RequestAuditReviewDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.evaluation.requestReview(auditId, dto, user);
  }

  @Get(':auditId/items/:itemId/evidence')
  evidenceList(
    @Param('auditId', new ParseUUIDPipe({ version: '4' })) auditId: string,
    @Param('itemId', new ParseUUIDPipe({ version: '4' })) itemId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.evidence.list(auditId, itemId, user);
  }

  @Post(':auditId/items/:itemId/evidence')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }))
  uploadEvidence(
    @Param('auditId', new ParseUUIDPipe({ version: '4' })) auditId: string,
    @Param('itemId', new ParseUUIDPipe({ version: '4' })) itemId: string,
    @Body() dto: AuditEvidenceDto,
    @UploadedFile() file: Express.Multer.File | undefined,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.evidence.upload(auditId, itemId, dto, file, user);
  }

  @Get(':auditId/items/:itemId/evidence/:evidenceId/download')
  async downloadEvidence(
    @Param('auditId', new ParseUUIDPipe({ version: '4' })) auditId: string,
    @Param('itemId', new ParseUUIDPipe({ version: '4' })) itemId: string,
    @Param('evidenceId', new ParseUUIDPipe({ version: '4' })) evidenceId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const evidence = await this.evidence.download(auditId, itemId, evidenceId, user);
    return new StreamableFile(createReadStream(evidence.absolutePath), {
      type: evidence.mimeType,
      disposition: `attachment; filename="${evidence.originalName.replaceAll('"', '')}"`,
      length: Number(evidence.sizeBytes),
    });
  }

  @Post(':auditId/items/:itemId/evidence/:evidenceId/archive')
  archiveEvidence(
    @Param('auditId', new ParseUUIDPipe({ version: '4' })) auditId: string,
    @Param('itemId', new ParseUUIDPipe({ version: '4' })) itemId: string,
    @Param('evidenceId', new ParseUUIDPipe({ version: '4' })) evidenceId: string,
    @Body() dto: ArchiveAuditEvidenceDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.evidence.archive(auditId, itemId, evidenceId, dto, user);
  }
}
