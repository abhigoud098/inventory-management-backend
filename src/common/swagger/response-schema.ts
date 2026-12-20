import { applyDecorators, Type } from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiExtraModels,
  getSchemaPath,
  OpenAPIObject,
} from '@nestjs/swagger';
import { SuccessDto } from '../dto/success.dto';
import { ErrorResponseDto } from '../dto/error-response.dto';
import { PageMetaDto } from '../dto/page-meta.dto';
function envelope(data: object, page = false, write = false) {
  return {
    allOf: [
      { $ref: getSchemaPath(SuccessDto) },
      {
        type: 'object',
        required: page ? ['data', 'meta'] : ['data'],
        properties: {
          data: page ? { type: 'array', items: data } : data,
          ...(page ? { meta: { $ref: getSchemaPath(PageMetaDto) } } : {}),
          ...(write ? { message: { type: 'string' } } : {}),
        },
      },
    ],
  };
}
export function ApiData(
  model: Type<unknown>,
  kind: 'single' | 'page' | 'created' | 'updated' = 'single',
) {
  const response = kind === 'created' ? ApiCreatedResponse : ApiOkResponse;
  return applyDecorators(
    ApiExtraModels(model, SuccessDto, PageMetaDto),
    response({
      schema: envelope(
        { $ref: getSchemaPath(model) },
        kind === 'page',
        kind === 'created' || kind === 'updated',
      ),
    }),
  );
}
export const responseModels = [SuccessDto, PageMetaDto, ErrorResponseDto];
export function documentResponses(doc: OpenAPIObject) {
  for (const item of Object.values(doc.paths)) {
    if (!item) continue;
    for (const method of ['get', 'post', 'patch', 'put', 'delete'] as const) {
      const op = item[method];
      if (!op) continue;
      const page =
        method === 'get' &&
        op.parameters?.some((p) => 'name' in p && p.name === 'page');
      for (const [status, response] of Object.entries(op.responses)) {
        if (
          !response ||
          '$ref' in response ||
          !status.startsWith('2') ||
          response.content
        )
          continue;
        response.content = {
          'application/json': {
            schema: envelope({ nullable: true }, page, method !== 'get'),
          },
        };
      }
      for (const status of [400, 401, 403, 404, 409, 422, 429, 500]) {
        op.responses[status] ??= {
          description: 'Request failed',
          content: {
            'application/json': {
              schema: { $ref: getSchemaPath(ErrorResponseDto) },
            },
          },
        };
      }
    }
  }
}
