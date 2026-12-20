import { HttpException } from '@nestjs/common';
import { ValidationError } from 'class-validator';
import { ErrorCode } from './error-codes.enum';
export interface FieldError {
  field: string;
  message: string;
}
export class AppException extends HttpException {
  constructor(
    readonly code: ErrorCode,
    message: string,
    status: number,
    readonly details?: FieldError[],
  ) {
    super(message, status);
  }
}
export function validationException(errors: ValidationError[]) {
  function collect(nodes: ValidationError[], prefix = ''): FieldError[] {
    return nodes.flatMap((node) => {
      const field = prefix + node.property;
      return [
        ...Object.values(node.constraints ?? {}).map((message) => ({
          field,
          message,
        })),
        ...collect(node.children ?? [], field + '.'),
      ];
    });
  }
  return new AppException(
    ErrorCode.VALIDATION_ERROR,
    'Invalid input',
    400,
    collect(errors),
  );
}
