import {
  PipeTransform,
  Injectable,
  ArgumentMetadata,
  BadRequestException,
} from '@nestjs/common';
import { ZodError, type ZodSchema } from 'zod';

@Injectable()
export class ZodValidationPipe implements PipeTransform {
  constructor(private readonly schema: ZodSchema) {}

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  transform(value: unknown, _metadata: ArgumentMetadata) {
    try {
      return this.schema.parse(value);
    } catch (error) {
      if (error instanceof ZodError) {
        const errors = error.issues.map((err) => {
          const field = err.path.length > 0 ? err.path.join('.') : 'root';
          let userMessage = err.message;

          if (
            err.message.toLowerCase().includes('email') ||
            err.message.toLowerCase().includes('invalid email')
          ) {
            userMessage =
              'Invalid email address. Please enter a valid email format (e.g., user@example.com).';
          } else if ('validation' in err) {
            const validation = (err as { validation?: string }).validation;
            if (validation === 'email') {
              userMessage =
                'Invalid email address. Please enter a valid email format (e.g., user@example.com).';
            } else if (validation === 'url') {
              userMessage =
                'Invalid URL format. Please enter a valid URL (e.g., https://example.com).';
            } else if (validation === 'uuid') {
              userMessage = 'Invalid UUID format. Please enter a valid UUID.';
            } else if (validation === 'datetime') {
              userMessage =
                'Invalid date/time format. Please enter a valid date and time.';
            }
          } else if (
            err.code === 'invalid_type' &&
            'expected' in err &&
            'received' in err
          ) {
            const expected = (err as { expected: string }).expected;
            const received = (err as { received: string }).received;
            if (expected === 'string' && received !== 'string') {
              userMessage = `${field} must be text. Please enter a valid text value.`;
            } else if (expected === 'number' && received !== 'number') {
              userMessage = `${field} must be a number. Please enter a valid number.`;
            } else if (expected === 'boolean' && received !== 'boolean') {
              userMessage = `${field} must be true or false. Please enter a valid boolean value.`;
            } else {
              userMessage = `Invalid data type for ${field}. Expected ${expected}, but received ${received}.`;
            }
          } else if (err.code === 'too_small' && 'minimum' in err) {
            const type = (err as { type?: string }).type || 'value';
            const minimum = (err as { minimum: number }).minimum;
            if (type === 'string') {
              userMessage = `${field} must be at least ${minimum} character${minimum > 1 ? 's' : ''}. Please enter a longer value.`;
            } else if (type === 'array') {
              userMessage = `${field} must contain at least ${minimum} item${minimum > 1 ? 's' : ''}. Please add more items.`;
            } else if (type === 'number') {
              userMessage = `${field} must be at least ${minimum}. Please enter a larger value.`;
            } else {
              userMessage = `${field} must be at least ${minimum}.`;
            }
          } else if (err.code === 'too_big' && 'maximum' in err) {
            const type = (err as { type?: string }).type || 'value';
            const maximum = (err as { maximum: number }).maximum;
            if (type === 'string') {
              userMessage = `${field} must be at most ${maximum} character${maximum > 1 ? 's' : ''}. Please shorten your input.`;
            } else if (type === 'array') {
              userMessage = `${field} must contain at most ${maximum} item${maximum > 1 ? 's' : ''}. Please remove some items.`;
            } else if (type === 'number') {
              userMessage = `${field} must be at most ${maximum}. Please enter a smaller value.`;
            } else {
              userMessage = `${field} must be at most ${maximum}.`;
            }
          } else if (err.message.toLowerCase().includes('required')) {
            userMessage = `${field} is required. Please provide a value.`;
          } else if (err.code === 'custom') {
            userMessage = err.message;
          }

          return { field, message: userMessage };
        });

        const mainMessage =
          errors.length === 1
            ? errors[0].field === 'root'
              ? errors[0].message
              : `${errors[0].field}: ${errors[0].message}`
            : `Validation failed. Please fix ${errors.length} error${errors.length > 1 ? 's' : ''} in the form below.`;

        throw new BadRequestException({
          message: mainMessage,
          errors,
        });
      }

      throw new BadRequestException(
        'Validation failed. Please check your input and try again.',
      );
    }
  }
}
