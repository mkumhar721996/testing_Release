import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AccessModule } from '../access/access.module';
import { AuditModule } from '../audit/audit.module';
import { AuthModule } from '../auth/auth.module';
import { DashboardsModule } from '../dashboards/dashboards.module';
import { DefectsModule } from '../defects/defects.module';
import { EmployeesModule } from '../employees/employees.module';
import { ExpensesModule } from '../expenses/expenses.module';
import { LeaveModule } from '../leave/leave.module';
import { AddDefects1766300000000 } from '../migrations/1766300000000-AddDefects';
import { ShopModule } from '../shop/shop.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      useFactory: () => ({
        type: 'postgres',
        host: process.env.DB_HOST ?? 'localhost',
        port: Number(process.env.DB_PORT ?? 5432),
        username: process.env.DB_USERNAME ?? 'postgres',
        password: process.env.DB_PASSWORD ?? 'postgres',
        database: process.env.DB_NAME ?? 'api_service',
        autoLoadEntities: true,
        synchronize: process.env.NODE_ENV !== 'production',
        migrations: [AddDefects1766300000000],
        migrationsRun: process.env.NODE_ENV === 'production',
        retryAttempts: 3,
        retryDelay: 1000,
      }),
    }),
    AuthModule,
    AccessModule,
    AuditModule,
    EmployeesModule,
    DefectsModule,
    ExpensesModule,
    LeaveModule,
    DashboardsModule,
    ShopModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
