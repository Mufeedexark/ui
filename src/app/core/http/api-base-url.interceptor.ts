import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';

import { AppConfigService } from '../config/app-config.service';

export const apiBaseUrlInterceptor: HttpInterceptorFn = (request, next) => {
  const isAbsoluteUrl = /^https?:\/\//i.test(request.url);
  if (isAbsoluteUrl || !request.url.startsWith('/')) {
    return next(request);
  }

  const appConfig = inject(AppConfigService);
  const normalizedUrl = `${appConfig.apiBaseUrl}/${request.url.replace(/^\/+/, '')}`;
  return next(request.clone({ url: normalizedUrl }));
};
