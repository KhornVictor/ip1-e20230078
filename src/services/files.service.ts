import {
  BadRequestException,
  Injectable,
  NotFoundException,
  type OnModuleInit,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { FileCategory } from '../common/enums/domain.enums';
import type { AuthenticatedUser } from '../common/interfaces/auth-request.interface';
import { FilesRepository } from '../repositories/files.repository';
import { RecipesRepository } from '../repositories/recipes.repository';
import { UsersRepository } from '../repositories/users.repository';
import type { FileModel } from '../resources/database/models/file.model';
import { SharedDataService, type SanitizedUser } from './shared-data.service';

export const IMAGE_CATEGORIES = [
  FileCategory.USERS,
  FileCategory.FOODS,
] as const;

export type ImageCategory = FileCategory;

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export interface UploadedImageFile {
  fieldname?: string;
  originalname: string;
  encoding?: string;
  mimetype: string;
  buffer: Buffer;
  size: number;
}

export interface StoredFileResult {
  id: string;
  filename: string;
  originalName: string;
  category: ImageCategory;
  mimetype: string;
  size: number;
  url: string;
  uploadedById: string | null;
  createdAt: Date | string;
}

export interface UserImageUploadResult {
  file: StoredFileResult;
  user: SanitizedUser;
}

export interface FoodImageUploadResult {
  file: StoredFileResult;
  recipeId: string;
  imageFileId: string;
  imageUrl: string | null;
}

export interface ImageStreamPayload {
  stream: fs.ReadStream;
  contentType: string;
  size: number;
  filename: string;
}

interface DetectedImageFormat {
  ext: 'jpg' | 'png' | 'webp' | 'gif';
  mimetype: string;
}

const ALLOWED_IMAGE_MIME_TYPES = new Set<string>([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const EXT_TO_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
};

const SAFE_FILENAME_REGEX = /^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp|gif)$/i;
const LOCAL_FILE_URL_REGEX =
  /^\/api\/v1\/file\/(users|foods)\/([a-zA-Z0-9_-]+\.(?:jpg|jpeg|png|webp|gif))$/i;

function detectImageFormat(buffer: Buffer): DetectedImageFormat | null {
  if (buffer.length < 4) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: 'jpg', mimetype: 'image/jpeg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { ext: 'png', mimetype: 'image/png' };
  }

  // GIF: GIF87a / GIF89a
  if (buffer.length >= 6) {
    const header = buffer.subarray(0, 6).toString('ascii');
    if (header === 'GIF87a' || header === 'GIF89a') {
      return { ext: 'gif', mimetype: 'image/gif' };
    }
  }

  // WEBP: RIFF....WEBP
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', mimetype: 'image/webp' };
  }

  return null;
}

@Injectable()
export class FilesService implements OnModuleInit {
  constructor(
    private readonly filesRepository: FilesRepository,
    private readonly usersRepository: UsersRepository,
    private readonly recipesRepository: RecipesRepository,
    private readonly sharedDataService: SharedDataService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.ensureUploadDirectories();
  }

  getUploadRootDir(): string {
    const backendRoot = path.resolve(__dirname, '..', '..');
    const configured = process.env.UPLOAD_DIR?.trim();
    if (!configured) {
      return path.join(backendRoot, 'uploads');
    }
    return path.isAbsolute(configured)
      ? configured
      : path.resolve(backendRoot, configured);
  }

  async ensureUploadDirectories(): Promise<void> {
    await Promise.all(
      IMAGE_CATEGORIES.map((category) =>
        fs.promises.mkdir(this.resolveCategoryDir(category), {
          recursive: true,
        }),
      ),
    );
  }

  async uploadUserAvatar(
    file: UploadedImageFile | undefined,
    actor: AuthenticatedUser,
  ): Promise<UserImageUploadResult> {
    const user = this.sharedDataService.ensureExists(
      await this.usersRepository.findById(actor.id),
      'User',
      actor.id,
    );

    let updatedUser = user;
    const stored = await this.replaceStoredImage(
      FileCategory.USERS,
      file,
      actor.id,
      user.avatarFileId,
      user.avatarUrl,
      async (nextFile) => {
        updatedUser = await this.usersRepository.updateInstance(user, {
          avatarFileId: nextFile.id,
          avatarUrl: nextFile.url,
        });
      },
    );

    return {
      file: stored,
      user: this.sharedDataService.sanitizeUser(updatedUser),
    };
  }

  async removeUserAvatar(actor: AuthenticatedUser): Promise<SanitizedUser> {
    const user = this.sharedDataService.ensureExists(
      await this.usersRepository.findById(actor.id),
      'User',
      actor.id,
    );

    const previousFileId = user.avatarFileId;
    const previousUrl = user.avatarUrl;
    const updatedUser = await this.usersRepository.updateInstance(user, {
      avatarFileId: null,
      avatarUrl: null,
    });
    await this.cleanupPreviousFile(previousFileId, previousUrl);

    return this.sharedDataService.sanitizeUser(updatedUser);
  }

  uploadFoodImage(
    file: UploadedImageFile | undefined,
    actor?: AuthenticatedUser,
  ): Promise<StoredFileResult> {
    return this.storeValidatedImage(
      FileCategory.FOODS,
      file,
      actor?.id ?? null,
    );
  }

  async uploadRecipeFoodImage(
    recipeId: string,
    file: UploadedImageFile | undefined,
    actor: AuthenticatedUser,
  ): Promise<FoodImageUploadResult> {
    const recipe = this.sharedDataService.ensureExists(
      await this.recipesRepository.findById(recipeId),
      'Recipe',
      recipeId,
    );

    this.sharedDataService.ensureOwnerOrAdmin(
      recipe.authorId,
      actor,
      'You can only upload images for recipes you created',
    );

    let nextImageFileId = recipe.imageFileId;
    const stored = await this.replaceStoredImage(
      FileCategory.FOODS,
      file,
      actor.id,
      recipe.imageFileId,
      null,
      async (nextFile) => {
        const updated = await this.recipesRepository.updateInstance(recipe, {
          imageFileId: nextFile.id,
        });
        nextImageFileId = updated.imageFileId;
      },
    );

    return {
      file: stored,
      recipeId: recipe.id,
      imageFileId: nextImageFileId ?? stored.id,
      imageUrl: stored.url,
    };
  }

  async removeRecipeFoodImage(
    recipeId: string,
    actor: AuthenticatedUser,
  ): Promise<{ recipeId: string; imageFileId: null; imageUrl: null }> {
    const recipe = this.sharedDataService.ensureExists(
      await this.recipesRepository.findById(recipeId),
      'Recipe',
      recipeId,
    );

    this.sharedDataService.ensureOwnerOrAdmin(
      recipe.authorId,
      actor,
      'You can only modify images for recipes you created',
    );

    const previousFileId = recipe.imageFileId;
    await this.recipesRepository.updateInstance(recipe, {
      imageFileId: null,
    });
    await this.cleanupPreviousFile(previousFileId, null);

    return {
      recipeId: recipe.id,
      imageFileId: null,
      imageUrl: null,
    };
  }

  async getFileMetadata(id: string): Promise<StoredFileResult> {
    const record = this.sharedDataService.ensureExists(
      await this.filesRepository.findById(id),
      'File',
      id,
    );
    return this.toStoredFileResult(record);
  }

  async getImageStreamById(id: string): Promise<ImageStreamPayload> {
    const record = this.sharedDataService.ensureExists(
      await this.filesRepository.findById(id),
      'File',
      id,
    );
    return this.getImageStream(record.category, record.filename);
  }

  async getImageStream(
    rawCategory: string,
    rawFilename: string,
  ): Promise<ImageStreamPayload> {
    const category = this.assertValidCategory(rawCategory);
    const { filename, filePath } = this.resolveSafeImagePath(
      category,
      rawFilename,
    );

    let stat: fs.Stats;
    try {
      stat = await fs.promises.stat(filePath);
    } catch {
      throw new NotFoundException('Image file not found');
    }

    if (!stat.isFile()) {
      throw new NotFoundException('Image file not found');
    }

    const ext = path.extname(filename).slice(1).toLowerCase();
    const contentType = EXT_TO_MIME[ext] ?? 'application/octet-stream';

    return {
      stream: fs.createReadStream(filePath),
      contentType,
      size: stat.size,
      filename,
    };
  }

  private async replaceStoredImage(
    category: ImageCategory,
    file: UploadedImageFile | undefined,
    uploadedById: string | null,
    previousFileId: string | null | undefined,
    previousUrl: string | null | undefined,
    persistReference: (storedFile: StoredFileResult) => Promise<void>,
  ): Promise<StoredFileResult> {
    const stored = await this.storeValidatedImage(category, file, uploadedById);
    const { filePath } = this.resolveSafeImagePath(category, stored.filename);

    try {
      await persistReference(stored);
    } catch (error) {
      await this.safeUnlink(filePath);
      await this.filesRepository.deleteWhere({ id: stored.id }).catch(() => 0);
      throw error;
    }

    await this.cleanupPreviousFile(
      previousFileId && previousFileId !== stored.id ? previousFileId : null,
      previousUrl && previousUrl !== stored.url ? previousUrl : null,
    );

    return stored;
  }

  private async storeValidatedImage(
    category: ImageCategory,
    file: UploadedImageFile | undefined,
    uploadedById: string | null,
  ): Promise<StoredFileResult> {
    if (!file || !file.buffer || file.buffer.length === 0) {
      throw new BadRequestException(
        'Image file is required (use multipart form field "file" or "image")',
      );
    }

    if (
      file.size > MAX_IMAGE_SIZE_BYTES ||
      file.buffer.length > MAX_IMAGE_SIZE_BYTES
    ) {
      throw new BadRequestException('Image file must not exceed 5 MB');
    }

    const declaredMime = file.mimetype?.toLowerCase().trim() ?? '';
    if (!ALLOWED_IMAGE_MIME_TYPES.has(declaredMime)) {
      throw new BadRequestException(
        'Unsupported image MIME type. Allowed: JPEG, PNG, WEBP, GIF',
      );
    }

    const detected = detectImageFormat(file.buffer);
    if (!detected) {
      throw new BadRequestException(
        'Uploaded file does not match a valid JPEG, PNG, WEBP, or GIF image signature',
      );
    }

    const targetDir = this.resolveCategoryDir(category);
    await fs.promises.mkdir(targetDir, { recursive: true });

    const id = randomUUID();
    const filename = `${id}.${detected.ext}`;
    const filePath = path.resolve(targetDir, filename);
    const url = this.buildPublicUrl(category, filename);
    const originalName =
      path.basename(file.originalname || filename).slice(0, 255) || filename;

    await fs.promises.writeFile(filePath, file.buffer);

    try {
      const saved = await this.filesRepository.create({
        id,
        category,
        filename,
        originalName,
        mimetype: detected.mimetype,
        size: file.buffer.length,
        storagePath: `${category}/${filename}`,
        url,
        uploadedById,
      });
      return this.toStoredFileResult(saved);
    } catch (error) {
      await this.safeUnlink(filePath);
      throw error;
    }
  }

  private toStoredFileResult(record: FileModel): StoredFileResult {
    return {
      id: record.id,
      filename: record.filename,
      originalName: record.originalName,
      category: record.category,
      mimetype: record.mimetype,
      size: record.size,
      url: record.url,
      uploadedById: record.uploadedById ?? null,
      createdAt: record.createdAt,
    };
  }

  private buildPublicUrl(category: ImageCategory, filename: string): string {
    const basePrefix = (process.env.FILE_PUBLIC_BASE_URL ?? '')
      .trim()
      .replace(/\/+$/, '');
    return `${basePrefix}/api/v1/file/${category}/${filename}`;
  }

  private assertValidCategory(rawCategory: string): ImageCategory {
    if (rawCategory === String(FileCategory.USERS)) {
      return FileCategory.USERS;
    }
    if (rawCategory === String(FileCategory.FOODS)) {
      return FileCategory.FOODS;
    }
    throw new BadRequestException(
      'Invalid image category. Expected "users" or "foods"',
    );
  }

  private resolveCategoryDir(category: ImageCategory): string {
    return path.resolve(this.getUploadRootDir(), category);
  }

  private resolveSafeImagePath(
    category: ImageCategory,
    rawFilename: string,
  ): { filename: string; filePath: string } {
    const filename = rawFilename.trim();
    if (!SAFE_FILENAME_REGEX.test(filename)) {
      throw new BadRequestException('Invalid image filename');
    }

    const categoryDir = this.resolveCategoryDir(category);
    const resolved = path.resolve(categoryDir, filename);
    if (!resolved.startsWith(`${categoryDir}${path.sep}`)) {
      throw new BadRequestException('Invalid image path');
    }

    return { filename, filePath: resolved };
  }

  private async cleanupPreviousFile(
    previousFileId: string | null | undefined,
    previousUrl: string | null | undefined,
  ): Promise<void> {
    if (previousFileId) {
      const existing = await this.filesRepository.findById(previousFileId);
      if (existing) {
        if (this.isManagedLocalFile(existing)) {
          const { filePath } = this.resolveSafeImagePath(
            existing.category,
            existing.filename,
          );
          await this.filesRepository.deleteWhere({ id: existing.id });
          await this.safeUnlink(filePath);
        }
        return;
      }
    }

    await this.safeDeleteStoredUrl(previousUrl);
  }

  private isManagedLocalFile(file: FileModel): boolean {
    if (
      file.storagePath.startsWith('external/') ||
      file.filename.startsWith('seed-') ||
      file.originalName?.startsWith('seed-')
    ) {
      return false;
    }
    return this.extractLocalUrlMatch(file.url) !== null;
  }

  private extractLocalUrlMatch(
    rawUrl: string | null | undefined,
  ): { category: ImageCategory; filename: string } | null {
    if (!rawUrl) {
      return null;
    }

    let pathname = rawUrl.trim();
    if (pathname.startsWith('http://') || pathname.startsWith('https://')) {
      try {
        pathname = new URL(pathname).pathname;
      } catch {
        return null;
      }
    }

    const match = LOCAL_FILE_URL_REGEX.exec(pathname);
    if (!match) {
      return null;
    }

    return {
      category:
        match[1].toLowerCase() === 'users'
          ? FileCategory.USERS
          : FileCategory.FOODS,
      filename: match[2],
    };
  }

  private async safeDeleteStoredUrl(
    rawUrl: string | null | undefined,
  ): Promise<void> {
    const parsed = this.extractLocalUrlMatch(rawUrl);
    if (!parsed || parsed.filename.startsWith('seed-')) {
      return;
    }

    const existing = await this.filesRepository.findByCategoryAndFilename(
      parsed.category,
      parsed.filename,
    );
    if (existing) {
      if (!this.isManagedLocalFile(existing)) {
        return;
      }
      await this.filesRepository.deleteWhere({ id: existing.id });
    }
    const { filePath } = this.resolveSafeImagePath(
      parsed.category,
      parsed.filename,
    );
    await this.safeUnlink(filePath);
  }

  private async safeUnlink(filePath: string): Promise<void> {
    try {
      await fs.promises.unlink(filePath);
    } catch (error) {
      const code = (error as NodeJS.ErrnoException | undefined)?.code;
      if (code !== 'ENOENT') {
        throw error;
      }
    }
  }
}
