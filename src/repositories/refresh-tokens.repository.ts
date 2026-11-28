import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import type { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { RefreshTokenModel } from '../resources/database/models/refresh-token.model';
import { BaseRepository } from './base.repository';

@Injectable()
export class RefreshTokensRepository extends BaseRepository<RefreshTokenModel> {
  constructor(
    @InjectModel(RefreshTokenModel)
    refreshTokenModel: typeof RefreshTokenModel,
    sequelize: Sequelize,
  ) {
    super(refreshTokenModel, sequelize);
  }

  findByTokenHash(
    tokenHash: string,
    transaction?: Transaction,
  ): Promise<RefreshTokenModel | null> {
    return this.findOne({
      where: { tokenHash },
      ...(transaction ? { transaction } : {}),
    });
  }

  async markRevokedIfActive(
    id: string,
    transaction?: Transaction,
  ): Promise<number> {
    const [affectedCount] = await this.model.update(
      { revoked: true },
      {
        where: { id, revoked: false },
        ...(transaction ? { transaction } : {}),
      },
    );
    return affectedCount;
  }

  async revokeByTokenHash(
    tokenHash: string,
    transaction?: Transaction,
  ): Promise<number> {
    const [affectedCount] = await this.model.update(
      { revoked: true },
      {
        where: { tokenHash, revoked: false },
        ...(transaction ? { transaction } : {}),
      },
    );
    return affectedCount;
  }

  async revokeAllForUser(
    userId: string,
    transaction?: Transaction,
  ): Promise<number> {
    const [affectedCount] = await this.model.update(
      { revoked: true },
      {
        where: { userId },
        ...(transaction ? { transaction } : {}),
      },
    );
    return affectedCount;
  }
}
