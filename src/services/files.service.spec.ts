import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { FileCategory, UserRole } from '../common/enums/domain.enums';
import type { FilesRepository } from '../repositories/files.repository';
import type { RecipesRepository } from '../repositories/recipes.repository';
import type { UsersRepository } from '../repositories/users.repository';
import { FilesService, MAX_IMAGE_SIZE_BYTES } from './files.service';
import { SharedDataService } from './shared-data.service';

const PNG_HEADER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);
const JPEG_HEADER = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);

interface MockFileRow {
  id: string;
  category: FileCategory;
  filename: string;
  originalName: string;
  mimetype: string;
  size: number;
  storagePath: string;
  url: string;
  uploadedById: string | null;
  createdAt: Date;
  updatedAt: Date;
}

describe('FilesService (User & Food Image Service + File Table)', () => {
  const sharedDataService = new SharedDataService();
  let tempDir: string;
  let originalUploadDir: string | undefined;

  const actorUser = {
    id: '11111111-1111-4111-8111-111111111111',
    email: 'chef@cookshare.test',
    name: 'Chef Sokha',
    role: UserRole.MEMBER,
  };

  beforeEach(async () => {
    originalUploadDir = process.env.UPLOAD_DIR;
    tempDir = await fs.promises.mkdtemp(
      path.join(os.tmpdir(), 'cookshare-files-unit-'),
    );
    process.env.UPLOAD_DIR = tempDir;
  });

  afterEach(async () => {
    if (originalUploadDir === undefined) {
      delete process.env.UPLOAD_DIR;
    } else {
      process.env.UPLOAD_DIR = originalUploadDir;
    }
    await fs.promises.rm(tempDir, { recursive: true, force: true });
  });

  function createService(overrides?: {
    userAvatarUrl?: string | null;
    userAvatarFileId?: string | null;
    recipeAuthorId?: string;
    recipeImageFileId?: string | null;
    seedFiles?: MockFileRow[];
    failUserUpdate?: boolean;
  }) {
    const fileRows: MockFileRow[] = [...(overrides?.seedFiles ?? [])];

    const userRow = {
      id: actorUser.id,
      email: actorUser.email,
      name: actorUser.name,
      role: actorUser.role,
      avatarFileId: overrides?.userAvatarFileId ?? null,
      avatarUrl: overrides?.userAvatarUrl ?? null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const recipeRow = {
      id: '22222222-2222-4222-8222-222222222222',
      authorId: overrides?.recipeAuthorId ?? actorUser.id,
      imageFileId: overrides?.recipeImageFileId ?? null,
    };

    const filesRepository = {
      create: jest.fn((data: Omit<MockFileRow, 'createdAt' | 'updatedAt'>) => {
        const now = new Date();
        const created: MockFileRow = {
          ...data,
          createdAt: now,
          updatedAt: now,
        };
        fileRows.push(created);
        return Promise.resolve(created);
      }),
      findById: jest.fn((id: string) =>
        Promise.resolve(fileRows.find((f) => f.id === id) ?? null),
      ),
      findByCategoryAndFilename: jest.fn(
        (category: FileCategory, filename: string) =>
          Promise.resolve(
            fileRows.find(
              (f) => f.category === category && f.filename === filename,
            ) ?? null,
          ),
      ),
      deleteWhere: jest.fn(({ id }: { id: string }) => {
        const idx = fileRows.findIndex((f) => f.id === id);
        if (idx >= 0) fileRows.splice(idx, 1);
        return Promise.resolve(idx >= 0 ? 1 : 0);
      }),
    } as unknown as FilesRepository;

    const usersRepository = {
      findById: jest.fn().mockResolvedValue(userRow),
      updateInstance: jest.fn(
        (instance: typeof userRow, patch: Partial<typeof userRow>) => {
          if (overrides?.failUserUpdate) {
            return Promise.reject(new Error('DB failure'));
          }
          Object.assign(instance, patch);
          return Promise.resolve(instance);
        },
      ),
    } as unknown as UsersRepository;

    const recipesRepository = {
      findById: jest.fn().mockResolvedValue(recipeRow),
      updateInstance: jest.fn(
        (instance: typeof recipeRow, patch: Partial<typeof recipeRow>) => {
          Object.assign(instance, patch);
          return Promise.resolve(instance);
        },
      ),
    } as unknown as RecipesRepository;

    const service = new FilesService(
      filesRepository,
      usersRepository,
      recipesRepository,
      sharedDataService,
    );

    return { service, fileRows, userRow, recipeRow };
  }

  it('persists file metadata row and links user avatarFileId, deleting previous file row and disk file', async () => {
    const { service, fileRows, userRow } = createService();

    const first = await service.uploadUserAvatar(
      {
        originalname: 'avatar.png',
        mimetype: 'image/png',
        buffer: PNG_HEADER,
        size: PNG_HEADER.length,
      },
      actorUser,
    );

    expect(fileRows).toHaveLength(1);
    expect(first.file.id).toBe(fileRows[0].id);
    expect(first.file.category).toBe(FileCategory.USERS);
    expect(first.file.url).toBe(`/api/v1/file/users/${first.file.filename}`);
    expect(first.user.avatarFileId).toBe(first.file.id);
    expect(first.user.avatarUrl).toBe(first.file.url);
    expect(userRow.avatarFileId).toBe(first.file.id);

    const firstDiskPath = path.join(tempDir, 'users', first.file.filename);
    expect(fs.existsSync(firstDiskPath)).toBe(true);

    const meta = await service.getFileMetadata(first.file.id);
    expect(meta.originalName).toBe('avatar.png');

    const second = await service.uploadUserAvatar(
      {
        originalname: 'next.jpg',
        mimetype: 'image/jpeg',
        buffer: JPEG_HEADER,
        size: JPEG_HEADER.length,
      },
      actorUser,
    );

    expect(fileRows).toHaveLength(1);
    expect(fileRows[0].id).toBe(second.file.id);
    const secondDiskPath = path.join(tempDir, 'users', second.file.filename);
    expect(fs.existsSync(secondDiskPath)).toBe(true);
    expect(fs.existsSync(firstDiskPath)).toBe(false);

    const cleared = await service.removeUserAvatar(actorUser);
    expect(cleared.avatarFileId).toBeNull();
    expect(cleared.avatarUrl).toBeNull();
    expect(fileRows).toHaveLength(0);
    expect(fs.existsSync(secondDiskPath)).toBe(false);
  });

  it('rolls back uploaded disk file and files table record when DB user update fails', async () => {
    const { service, fileRows } = createService({ failUserUpdate: true });

    await expect(
      service.uploadUserAvatar(
        {
          originalname: 'avatar.png',
          mimetype: 'image/png',
          buffer: PNG_HEADER,
          size: PNG_HEADER.length,
        },
        actorUser,
      ),
    ).rejects.toThrow('DB failure');

    expect(fileRows).toHaveLength(0);
    const userDir = path.join(tempDir, 'users');
    const leftoverFiles = fs.existsSync(userDir) ? fs.readdirSync(userDir) : [];
    expect(leftoverFiles).toHaveLength(0);
  });

  it('uploads standalone and recipe-bound food images with files table reference and ownership checks', async () => {
    const sharedExternalFile: MockFileRow = {
      id: '99999999-9999-4999-8999-999999999001',
      category: FileCategory.FOODS,
      filename: 'seed-food-001.jpg',
      originalName: 'seed-food-001.jpg',
      mimetype: 'image/jpeg',
      size: 113362,
      storagePath: 'foods/seed-food-001.jpg',
      url: '/api/v1/file/foods/seed-food-001.jpg',
      uploadedById: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const {
      service: ownerService,
      fileRows,
      recipeRow,
    } = createService({
      recipeImageFileId: sharedExternalFile.id,
      seedFiles: [sharedExternalFile],
    });

    const standalone = await ownerService.uploadFoodImage(
      {
        originalname: 'amok.jpg',
        mimetype: 'image/jpeg',
        buffer: JPEG_HEADER,
        size: JPEG_HEADER.length,
      },
      actorUser,
    );
    expect(standalone.category).toBe(FileCategory.FOODS);
    expect(standalone.uploadedById).toBe(actorUser.id);
    expect(standalone.url).toMatch(/^\/api\/v1\/file\/foods\/.+\.jpg$/);

    const byId = await ownerService.getImageStreamById(standalone.id);
    expect(byId.contentType).toBe('image/jpeg');
    byId.stream.destroy();

    const attached = await ownerService.uploadRecipeFoodImage(
      recipeRow.id,
      {
        originalname: 'amok-new.png',
        mimetype: 'image/png',
        buffer: PNG_HEADER,
        size: PNG_HEADER.length,
      },
      actorUser,
    );
    expect(attached.imageFileId).toBe(attached.file.id);
    expect(attached.imageUrl).toBe(
      `/api/v1/file/foods/${attached.file.filename}`,
    );
    expect(recipeRow.imageFileId).toBe(attached.file.id);
    expect(fileRows.some((f) => f.id === attached.file.id)).toBe(true);
    // Shared seeded external file row stays preserved when replaced on a single recipe
    expect(fileRows.some((f) => f.id === sharedExternalFile.id)).toBe(true);

    const otherMemberService = createService({
      recipeAuthorId: '99999999-9999-4999-8999-999999999999',
    }).service;

    await expect(
      otherMemberService.uploadRecipeFoodImage(
        recipeRow.id,
        {
          originalname: 'hijack.png',
          mimetype: 'image/png',
          buffer: PNG_HEADER,
          size: PNG_HEADER.length,
        },
        actorUser,
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('rejects missing files, spoofed image signatures, oversized payloads, and path traversal', async () => {
    const { service } = createService();

    await expect(service.uploadFoodImage(undefined)).rejects.toThrow(
      BadRequestException,
    );

    await expect(
      service.uploadFoodImage({
        originalname: 'xss.png',
        mimetype: 'image/png',
        buffer: Buffer.from('<script>alert(1)</script>'),
        size: 25,
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.uploadFoodImage({
        originalname: 'doc.pdf',
        mimetype: 'application/pdf',
        buffer: Buffer.from('%PDF-1.4'),
        size: 8,
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.uploadFoodImage({
        originalname: 'huge.png',
        mimetype: 'image/png',
        buffer: PNG_HEADER,
        size: MAX_IMAGE_SIZE_BYTES + 1,
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.getImageStream('users', '../package.json'),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.getImageStream('foods', 'missing-file.png'),
    ).rejects.toThrow(NotFoundException);
  });
});
