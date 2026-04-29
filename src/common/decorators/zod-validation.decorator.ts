import { Param, Body, Query } from '@nestjs/common';
import { ZodSchema } from 'zod';
import { ZodValidationPipe } from '../pipes/zod-validation.pipe';

export const ZodBody = (schema: ZodSchema) =>
  Body(new ZodValidationPipe(schema));
export const ZodParam = (schema: ZodSchema) =>
  Param(new ZodValidationPipe(schema));
export const ZodQuery = (schema: ZodSchema) =>
  Query(new ZodValidationPipe(schema));
