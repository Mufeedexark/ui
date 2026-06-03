import { HttpErrorResponse } from '@angular/common/http';

interface ErrorPayload {
  message?: string;
  errors?: string[];
}

export function readApiErrorMessage(
  error: unknown,
  fallback = 'Something went wrong. Please try again.'
) {
  if (error instanceof HttpErrorResponse) {
    const payload = error.error as ErrorPayload | string | undefined;

    if (typeof payload === 'string' && payload.trim().length > 0) {
      return payload;
    }

    if (payload && typeof payload === 'object' && payload.errors?.length) {
      return payload.errors[0];
    }

    if (payload && typeof payload === 'object' && payload.message) {
      return payload.message;
    }
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallback;
}
