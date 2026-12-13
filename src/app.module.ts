import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import {
  APP_FILTER,
  APP_GUARD,
  APP_INTERCEPTOR,
  APP_PIPE,
  RouterModule,
} from '@nestjs/core';
import { LoggerModule } from 'nestjs-pino';
import { AppController } from './app.controller';
import { appRoutes } from './app.routes';
import { AppService } from './app.service';
import { GlobalExceptionFilter } from './common/filters/http-exception.filter';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { GuardsPassInterceptor } from './common/interceptors/guards-pass.interceptor';
import { ResponseStructureInterceptor } from './common/interceptors/response-structure.interceptor';
import { AuthenticationMiddleware } from './common/middleware/authentication.middleware';
import { RouteAuthorizationMiddleware } from './common/middleware/route-authorization.middleware';
import { AppValidationPipe } from './common/pipes/validation.pipe';
import databaseConfig from './config/database.config';
import jwtConfig from './config/jwt.config';
import { buildLoggerModuleOptions } from './config/logger.config';
import { HealthController } from './controllers/health.controller';
import { RepositoriesModule } from './repositories/repositories.module';
import { DatabaseModule } from './resources/database/database.module';
import { AdminModule } from './resources/r1-admin/admin.module';
import { MemberModule } from './resources/r2-member/member.module';
import { UserModule } from './resources/r3-user/user.module';
import { PublicModule } from './resources/r4-public/public.module';
import { AuthModule } from './resources/r5-auth/auth.module';
import { FileModule } from './resources/r6-file/file.module';
import { ServicesModule } from './services/services.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [databaseConfig, jwtConfig],
    }),
    LoggerModule.forRoot(buildLoggerModuleOptions()),
    DatabaseModule,
    RepositoriesModule,
    ServicesModule,
    AdminModule,
    MemberModule,
    UserModule,
    PublicModule,
    AuthModule,
    FileModule,
    RouterModule.register(appRoutes),
  ],
  controllers: [AppController, HealthController],
  providers: [
    AppService,
    {
      provide: APP_FILTER,
      useClass: GlobalExceptionFilter,
    },
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: GuardsPassInterceptor,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: ResponseStructureInterceptor,
    },
    {
      provide: APP_PIPE,
      useClass: AppValidationPipe,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer
      .apply(AuthenticationMiddleware, RouteAuthorizationMiddleware)
      .forRoutes('{*path}');
  }
}
