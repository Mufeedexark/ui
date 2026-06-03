import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';

import { SessionService } from '../auth/session.service';

const anonymousEndpoints = [
  '/auth/login',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/auth/refresh-token'
];

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const sessionService = inject(SessionService);
  const router = inject(Router);

  const isAnonymousEndpoint = anonymousEndpoints.some((endpoint) => request.url.includes(endpoint));
  if (isAnonymousEndpoint) {
    return next(request);
  }

  return sessionService.ensureValidAccessToken().pipe(
    switchMap((token) => {
      const authorizedRequest = token
        ? request.clone({
            setHeaders: {
              Authorization: `Bearer ${token}`
            }
          })
        : request;

      return next(authorizedRequest);
    }),
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        sessionService.clearSession(false);
        void router.navigate(['/auth/login']);
      }

      return throwError(() => error);
    })
  );
};
