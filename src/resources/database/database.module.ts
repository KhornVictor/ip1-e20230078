import { Global, Logger, Module } from '@nestjs/common';
import { ConfigModule, ConfigType } from '@nestjs/config';
import { SequelizeModule } from '@nestjs/sequelize';
import databaseConfig from '../../config/database.config';
import { SEQUELIZE_MODELS } from './models';
import { SeedService } from './seed.service';

const sequelizeLogger = new Logger('Sequelize');

@Global()
@Module({
  imports: [
    SequelizeModule.forRootAsync({
      imports: [ConfigModule.forFeature(databaseConfig)],
      inject: [databaseConfig.KEY],
      useFactory: (dbConfig: ConfigType<typeof databaseConfig>) => ({
        dialect: dbConfig.dialect,
        host: dbConfig.host,
        port: dbConfig.port,
        username: dbConfig.username,
        password: dbConfig.password,
        database: dbConfig.database,
        autoLoadModels: dbConfig.autoLoadModels,
        synchronize: dbConfig.synchronize,
        logging: dbConfig.logging
          ? (sql: string) => sequelizeLogger.debug(sql)
          : false,
        models: SEQUELIZE_MODELS,
      }),
    }),
    SequelizeModule.forFeature(SEQUELIZE_MODELS),
  ],
  providers: [SeedService],
  exports: [SequelizeModule, SeedService],
})
export class DatabaseModule {}
