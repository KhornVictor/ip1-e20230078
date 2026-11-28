import { Injectable } from '@nestjs/common';
import type { CreateTagDto, UpdateTagDto } from '../common/dto/tag.dto';
import { TagsRepository } from '../repositories/tags.repository';
import type { TagModel } from '../resources/database/models/tag.model';
import { SharedDataService } from './shared-data.service';

@Injectable()
export class TagsService {
  constructor(
    private readonly tagsRepository: TagsRepository,
    private readonly sharedDataService: SharedDataService,
  ) {}

  findAll(): Promise<TagModel[]> {
    return this.tagsRepository.findAllOrdered();
  }

  async findOne(id: string): Promise<TagModel> {
    return this.sharedDataService.ensureExists(
      await this.tagsRepository.findById(id),
      'Tag',
      id,
    );
  }

  async create(dto: CreateTagDto): Promise<TagModel> {
    const cleanedName = this.sharedDataService.cleanText(dto.name);
    const existing =
      await this.tagsRepository.findByNameInsensitive(cleanedName);
    this.sharedDataService.ensureUnique(existing, 'Tag', cleanedName);

    return this.tagsRepository.create({ name: cleanedName });
  }

  async update(id: string, dto: UpdateTagDto): Promise<TagModel> {
    const tag = await this.findOne(id);
    const cleanedName = this.sharedDataService.cleanText(dto.name);

    if (cleanedName.toLowerCase() !== tag.name.toLowerCase()) {
      const existing =
        await this.tagsRepository.findByNameInsensitive(cleanedName);
      this.sharedDataService.ensureUnique(existing, 'Tag', cleanedName);
    }

    return this.tagsRepository.updateInstance(tag, { name: cleanedName });
  }

  async remove(id: string): Promise<{ deleted: true; id: string }> {
    const tag = await this.findOne(id);
    await this.tagsRepository.deleteWhere({ id: tag.id });
    return { deleted: true, id: tag.id };
  }
}
