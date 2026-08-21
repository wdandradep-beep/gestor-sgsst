import { Body, Controller, Param, ParseUUIDPipe, Patch } from '@nestjs/common';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { RequirePermissions } from '../authorization/decorators/require-permissions.decorator';
import { AdminUpdateEmployeeDto } from './dto/employee-actions.dto';
import { EmployeesService } from './employees.service';

@Controller('admin/employees')
@RequirePermissions('PLATFORM_USER_ADMIN', 'EMPLOYEE_MANAGE')
export class AdminEmployeesController {
  constructor(private readonly employees: EmployeesService) {}

  @Patch(':employeeId')
  updateFinalized(
    @Param('employeeId', new ParseUUIDPipe({ version: '4' })) employeeId: string,
    @Body() dto: AdminUpdateEmployeeDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.employees.adminUpdateFinalized(employeeId, dto, user);
  }
}
