import { Injectable } from '@nestjs/common';
import type {
  CreateCategoryDto,
  UpdateCategoryDto,
} from '../common/dto/category.dto';
import { CategoriesRepository } from '../repositories/categories.repository';
import type { CategoryModel } from '../resources/database/models/category.model';
import { SharedDataService } from './shared-data.service';

@Injectable()
export class CategoriesService {
  constructor(
    private readonly categoriesRepository: CategoriesRepository,
    private readonly sharedDataService: SharedDataService,
  ) {}

  findAll(): Promise<CategoryModel[]> {
    return this.categoriesRepository.findAllOrdered();
  }

  async findOne(id: string): Promise<CategoryModel> {
    return this.sharedDataService.ensureExists(
      await this.categoriesRepository.findById(id),
      'Category',
      id,
    );
  }

  async create(dto: CreateCategoryDto): Promise<CategoryModel> {
    const cleanedName = this.sharedDataService.cleanText(dto.name);
    const cleanedDescription = this.sharedDataService.cleanOptionalText(
      dto.description,
    );

    const existing =
      await this.categoriesRepository.findByNameInsensitive(cleanedName);
    this.sharedDataService.ensureUnique(existing, 'Category', cleanedName);

    return this.categoriesRepository.create({
      name: cleanedName,
      description: cleanedDescription,
    });
  }

  async update(id: string, dto: UpdateCategoryDto): Promise<CategoryModel> {
    const category = await this.findOne(id);
    const nextName = dto.name
      ? this.sharedDataService.cleanText(dto.name)
      : category.name;

    if (nextName.toLowerCase() !== category.name.toLowerCase()) {
      const existing =
        await this.categoriesRepository.findByNameInsensitive(nextName);
      this.sharedDataService.ensureUnique(existing, 'Category', nextName);
    }

    const nextDescription =
      dto.description !== undefined
        ? this.sharedDataService.cleanOptionalText(dto.description)
        : category.description;

    return this.categoriesRepository.updateInstance(category, {
      name: nextName,
      description: nextDescription,
    });
  }

  async remove(id: string): Promise<{ deleted: true; id: string }> {
    const category = await this.findOne(id);
    await this.categoriesRepository.deleteWhere({ id: category.id });
    return { deleted: true, id: category.id };
  }
}
