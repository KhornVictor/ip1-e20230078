import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Res,
  StreamableFile,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { Public } from '../../../common/decorators/public.decorator';
import { Roles } from '../../../common/decorators/roles.decorator';
import { FileCategory, UserRole } from '../../../common/enums/domain.enums';
import type { AuthenticatedUser } from '../../../common/interfaces/auth-request.interface';
import { ParseUuidPipe } from '../../../common/pipes/parse-uuid.pipe';
import {
  FilesService,
  MAX_IMAGE_SIZE_BYTES,
  type ImageStreamPayload,
  type UploadedImageFile,
} from '../../../services/files.service';

interface ImageUploadFieldMap {
  file?: UploadedImageFile[];
  image?: UploadedImageFile[];
}

const IMAGE_UPLOAD_FIELDS = [
  { name: 'file', maxCount: 1 },
  { name: 'image', maxCount: 1 },
];

const IMAGE_UPLOAD_INTERCEPTOR = FileFieldsInterceptor(IMAGE_UPLOAD_FIELDS, {
  limits: {
    fileSize: MAX_IMAGE_SIZE_BYTES,
    files: 1,
  },
});

function extractSingleUploadedImage(
  files?: ImageUploadFieldMap,
): UploadedImageFile | undefined {
  if (files?.file?.length && files?.image?.length) {
    throw new BadRequestException('Upload only one image file per request');
  }
  return files?.file?.[0] ?? files?.image?.[0];
}

@Controller()
export class FileController {
  constructor(private readonly filesService: FilesService) {}

  @Post('user')
  @Roles(UserRole.USER, UserRole.MEMBER, UserRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(IMAGE_UPLOAD_INTERCEPTOR)
  uploadUserImage(
    @UploadedFiles() files: ImageUploadFieldMap | undefined,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.filesService.uploadUserAvatar(
      extractSingleUploadedImage(files),
      actor,
    );
  }

  @Delete('user')
  @Roles(UserRole.USER, UserRole.MEMBER, UserRole.ADMIN)
  removeUserImage(@CurrentUser() actor: AuthenticatedUser) {
    return this.filesService.removeUserAvatar(actor);
  }

  @Post('food')
  @Roles(UserRole.MEMBER, UserRole.ADMIN)
  @UseInterceptors(IMAGE_UPLOAD_INTERCEPTOR)
  uploadFoodImage(
    @UploadedFiles() files: ImageUploadFieldMap | undefined,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.filesService.uploadFoodImage(
      extractSingleUploadedImage(files),
      actor,
    );
  }

  @Post('food/:recipeId')
  @Roles(UserRole.MEMBER, UserRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(IMAGE_UPLOAD_INTERCEPTOR)
  uploadRecipeFoodImage(
    @Param('recipeId', ParseUuidPipe) recipeId: string,
    @UploadedFiles() files: ImageUploadFieldMap | undefined,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.filesService.uploadRecipeFoodImage(
      recipeId,
      extractSingleUploadedImage(files),
      actor,
    );
  }

  @Delete('food/:recipeId')
  @Roles(UserRole.MEMBER, UserRole.ADMIN)
  removeRecipeFoodImage(
    @Param('recipeId', ParseUuidPipe) recipeId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.filesService.removeRecipeFoodImage(recipeId, actor);
  }

  @Get('meta/:id')
  @Public()
  getFileMetadata(@Param('id', ParseUuidPipe) id: string) {
    return this.filesService.getFileMetadata(id);
  }

  @Get('id/:id')
  @Public()
  async getImageById(
    @Param('id', ParseUuidPipe) id: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const file = await this.filesService.getImageStreamById(id);
    return this.writeStreamHeaders(file, res);
  }

  @Get('users/:filename')
  @Public()
  async getUserImage(
    @Param('filename') filename: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const file = await this.filesService.getImageStream(
      FileCategory.USERS,
      filename,
    );
    return this.writeStreamHeaders(file, res);
  }

  @Get('foods/:filename')
  @Public()
  async getFoodImage(
    @Param('filename') filename: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const file = await this.filesService.getImageStream(
      FileCategory.FOODS,
      filename,
    );
    return this.writeStreamHeaders(file, res);
  }

  private writeStreamHeaders(
    file: ImageStreamPayload,
    res: Response,
  ): StreamableFile {
    res.setHeader('Content-Type', file.contentType);
    res.setHeader('Content-Length', String(file.size));
    res.setHeader('Content-Disposition', `inline; filename="${file.filename}"`);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    return new StreamableFile(file.stream);
  }
}
