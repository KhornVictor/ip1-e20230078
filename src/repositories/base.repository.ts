import type {
  Attributes,
  CreationAttributes,
  DestroyOptions,
  FindAndCountOptions,
  FindOptions,
  Transaction,
  WhereOptions,
} from 'sequelize';
import type { Model, ModelCtor, Sequelize } from 'sequelize-typescript';

/**
 * Flowchart Stage 9: Repositories (Query Data).
 * Provides shared Sequelize query and transaction primitives for all repositories.
 */
export abstract class BaseRepository<T extends Model> {
  constructor(
    protected readonly model: ModelCtor<T>,
    protected readonly sequelize?: Sequelize,
  ) {}

  findById(
    id: string,
    options?: Omit<FindOptions<Attributes<T>>, 'where'>,
  ): Promise<T | null> {
    return this.model.findByPk(id, options);
  }

  findOne(options: FindOptions<Attributes<T>>): Promise<T | null> {
    return this.model.findOne(options);
  }

  findAll(options?: FindOptions<Attributes<T>>): Promise<T[]> {
    return this.model.findAll(options);
  }

  findAndCountAll(
    options?: FindAndCountOptions<Attributes<T>>,
  ): Promise<{ rows: T[]; count: number }> {
    return this.model.findAndCountAll(options);
  }

  create(values: CreationAttributes<T>, transaction?: Transaction): Promise<T> {
    return this.model.create(values, transaction ? { transaction } : undefined);
  }

  bulkCreate(
    records: CreationAttributes<T>[],
    transaction?: Transaction,
  ): Promise<T[]> {
    return this.model.bulkCreate(
      records,
      transaction ? { transaction } : undefined,
    );
  }

  async updateInstance(
    instance: T,
    values: Partial<Attributes<T>>,
    transaction?: Transaction,
  ): Promise<T> {
    return instance.update(values, transaction ? { transaction } : undefined);
  }

  deleteWhere(
    where: WhereOptions<Attributes<T>>,
    transaction?: Transaction,
  ): Promise<number> {
    const options: DestroyOptions<Attributes<T>> = {
      where,
      ...(transaction ? { transaction } : {}),
    };
    return this.model.destroy(options);
  }

  count(options?: FindOptions<Attributes<T>>): Promise<number> {
    return this.model.count(options);
  }

  withTransaction<R>(
    callback: (transaction: Transaction) => Promise<R>,
  ): Promise<R> {
    if (!this.sequelize) {
      throw new Error('Sequelize instance not provided to repository');
    }
    return this.sequelize.transaction(callback);
  }
}
