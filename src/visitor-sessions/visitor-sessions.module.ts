import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Visitor } from './entities/visitor.entity';
import { VisitorSessionGuard } from './visitor-session.guard';
import { VisitorSessionsController } from './visitor-sessions.controller';
import { VisitorSessionsService } from './visitor-sessions.service';

@Module({
  imports: [TypeOrmModule.forFeature([Visitor])],
  controllers: [VisitorSessionsController],
  providers: [VisitorSessionsService, VisitorSessionGuard],
  exports: [VisitorSessionsService, VisitorSessionGuard],
})
export class VisitorSessionsModule {}
