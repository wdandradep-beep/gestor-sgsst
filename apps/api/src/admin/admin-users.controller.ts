import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { RequirePermissions } from '../authorization/decorators/require-permissions.decorator';
import { AdminUsersService } from './admin-users.service';
import { AdminActionDto } from './dto/admin-action.dto';
import { CreateAssignmentDto } from './dto/create-assignment.dto';

@Controller('admin/users')
@RequirePermissions('PLATFORM_USER_ADMIN')
export class AdminUsersController {
  constructor(private readonly users: AdminUsersService) {}

  @Get()
  list() {
    return this.users.list();
  }

  @Get(':userId')
  getById(@Param('userId', new ParseUUIDPipe({ version: '4' })) userId: string) {
    return this.users.getById(userId);
  }

  @Post(':userId/assignments')
  assign(
    @Param('userId', new ParseUUIDPipe({ version: '4' })) userId: string,
    @Body() dto: CreateAssignmentDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.users.assignAuditor(userId, dto, actor.id);
  }

  @HttpCode(HttpStatus.OK)
  @Delete(':userId/assignments/:assignmentId')
  revokeAssignment(
    @Param('userId', new ParseUUIDPipe({ version: '4' })) userId: string,
    @Param('assignmentId', new ParseUUIDPipe({ version: '4' })) assignmentId: string,
    @Body() dto: AdminActionDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.users.revokeAssignment(userId, assignmentId, actor.id, dto);
  }

  @HttpCode(HttpStatus.OK)
  @Post(':userId/suspend')
  suspend(
    @Param('userId', new ParseUUIDPipe({ version: '4' })) userId: string,
    @Body() dto: AdminActionDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.users.suspend(userId, actor.id, dto);
  }

  @HttpCode(HttpStatus.OK)
  @Post(':userId/reactivate')
  reactivate(
    @Param('userId', new ParseUUIDPipe({ version: '4' })) userId: string,
    @Body() dto: AdminActionDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.users.reactivate(userId, actor.id, dto);
  }

  @HttpCode(HttpStatus.OK)
  @Delete(':userId')
  removeAccess(
    @Param('userId', new ParseUUIDPipe({ version: '4' })) userId: string,
    @Body() dto: AdminActionDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.users.removeAccess(userId, actor.id, dto);
  }
}

