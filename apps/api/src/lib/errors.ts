export class AppError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly statusCode: number,
    public readonly details?: unknown
  ) {
    super(message)
    this.name = 'AppError'
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: unknown) {
    super('VALIDATION_ERROR', message, 400, details)
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Resource not found') {
    super('NOT_FOUND', message, 404)
  }
}

export class GithubFetchError extends AppError {
  constructor(
    message: string,
    statusCode: number,
    code = 'GITHUB_FETCH_ERROR'
  ) {
    super(code, message, statusCode)
  }
}

export class AiReviewError extends AppError {
  constructor(message: string) {
    super('AI_REVIEW_ERROR', message, 502)
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'GitHub connection required') {
    super('UNAUTHORIZED', message, 401)
  }
}

export class ForbiddenError extends AppError {
  constructor(message: string, code = 'FORBIDDEN') {
    super(code, message, 403)
  }
}
