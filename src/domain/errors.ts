/** Base application error carrying a machine-readable code and optional non-sensitive context. */
export class AppError extends Error {
  public readonly code: string;
  public readonly context?: Record<string, string | number | boolean>;

  constructor(
    message: string,
    code = 'APP_ERROR',
    context?: Record<string, string | number | boolean>,
  ) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.context = context;
  }
}

/** Thrown when input arguments, dates, or form fields fail boundary validation. */
export class ValidationError extends AppError {
  constructor(message: string, context?: Record<string, string | number | boolean>) {
    super(message, 'VALIDATION_ERROR', context);
    this.name = 'ValidationError';
  }
}

/** Thrown when redaction or AI safety guardrails block an unsafe payload or endpoint. */
export class SecurityRedactionError extends AppError {
  constructor(message: string, context?: Record<string, string | number | boolean>) {
    super(message, 'SECURITY_REDACTION_ERROR', context);
    this.name = 'SecurityRedactionError';
  }
}

/** Thrown when persistence operations (e.g. quota exceeded) cannot complete. */
export class StorageError extends AppError {
  constructor(message: string, context?: Record<string, string | number | boolean>) {
    super(message, 'STORAGE_ERROR', context);
    this.name = 'STORAGE_ERROR';
  }
}

/** Thrown when an external API request exceeds its timeout or fails network transport. */
export class ApiTimeoutError extends AppError {
  constructor(message: string, context?: Record<string, string | number | boolean>) {
    super(message, 'API_TIMEOUT_ERROR', context);
    this.name = 'ApiTimeoutError';
  }
}
