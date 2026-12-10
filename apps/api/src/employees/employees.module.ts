import { Module } from '@nestjs/common';

import { AuthorizationModule } from '../authorization/authorization.module';
import { EncryptionModule } from '../encryption/encryption.module';
import { StorageModule } from '../storage/storage.module';
import { AdminEmployeesController } from './admin-employees.controller';
import { EmployeeDocumentsService } from './employee-documents.service';
import { EmployeesController } from './employees.controller';
import { EmployeesService } from './employees.service';
import { PrivateHealthService } from './private-health.service';
import { LaborNoveltiesService } from './labor-novelties.service';

@Module({
  imports: [AuthorizationModule, EncryptionModule, StorageModule],
  controllers: [EmployeesController, AdminEmployeesController],
  providers: [EmployeesService, PrivateHealthService, EmployeeDocumentsService, LaborNoveltiesService],
  exports: [EmployeesService],
})
export class EmployeesModule {}
