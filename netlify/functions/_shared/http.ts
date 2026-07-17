import { ZodError, type ZodType } from 'zod'

export function json(data: unknown, init: ResponseInit = {}) {
  return Response.json(data, {
    ...init,
    headers: {
      'Cache-Control': 'no-store',
      ...init.headers,
    },
  })
}

export function apiError(status: number, code: string, message: string, details?: unknown) {
  return json({ error: { code, message, ...(details ? { details } : {}) } }, { status })
}

export function methodNotAllowed(allowed: string[]) {
  return apiError(405, 'method_not_allowed', `Use ${allowed.join(' or ')} for this endpoint.`)
}

export async function parseBody<T>(request: Request, schema: ZodType<T>) {
  try {
    return { data: schema.parse(await request.json()), error: null }
  } catch (error) {
    if (error instanceof ZodError) {
      return {
        data: null,
        error: apiError(400, 'invalid_request', 'Please check the submitted fields.', error.flatten()),
      }
    }
    return {
      data: null,
      error: apiError(400, 'invalid_json', 'The request body must be valid JSON.'),
    }
  }
}
