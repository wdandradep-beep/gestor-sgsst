import { Module } from '@nestjs/common';

import { AuthorizationModule } from '../authorization/authorization.module';
import { CompanyCatalogsController } from './company-catalogs.controller';
import { CompanyCatalogsService } from './company-catalogs.service';

@Module({
  imports: [AuthorizationModule],
  controllers: [CompanyCatalogsController],
  providers: [CompanyCatalogsService],
})
export class CompanyCatalogsModule {}
