import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { SessionService } from '../auth/session.service';

export const permissionGuard: CanActivateFn = (route) => {
  const sessionService = inject(SessionService);
  const router = inject(Router);
  const requiredPermissions = route.data?.['permissions'] as string[] | undefined;

  if (!requiredPermissions?.length) {
    return true;
  }

  if (sessionService.hasPermission(...requiredPermissions)) {
    return true;
  }

  return router.createUrlTree(['/dashboard']);
};
