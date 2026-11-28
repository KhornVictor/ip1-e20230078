import {
  BadRequestException,
  Injectable,
  ValidationError,
  ValidationPipe,
} from '@nestjs/common';

function flattenValidationErrors(
  errors: ValidationError[],
  parentPath = '',
): string[] {
  const messages: string[] = [];

  for (const error of errors) {
    const fieldPath = parentPath
      ? `${parentPath}.${error.property}`
      : error.property;

    if (error.constraints) {
      for (const constraintMsg of Object.values(error.constraints)) {
        messages.push(`${fieldPath}: ${constraintMsg}`);
      }
    }

    if (error.children && error.children.length > 0) {
      messages.push(...flattenValidationErrors(error.children, fieldPath));
    }
  }

  return messages;
}

/**
 * Flowchart Stage 6 & 7: Pipes (Validate Data) -> DTO (Validate Data).
 * Enforces whitelist stripping, rejects unknown fields, transforms types,
 * and emits structured 400 Bad Request errors caught by Filter Exception Error.
 */
@Injectable()
export class AppValidationPipe extends ValidationPipe {
  constructor() {
    super({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
      exceptionFactory: (errors: ValidationError[]) => {
        const details = flattenValidationErrors(errors);
        return new BadRequestException({
          message: details[0] ?? 'Validation failed',
          error: 'Bad Request',
          details,
        });
      },
    });
  }
}
