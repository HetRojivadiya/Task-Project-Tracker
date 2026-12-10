import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

export const projectIdGuard: CanActivateFn = (route) => {
  const router = inject(Router);
  const userId = Number(route.paramMap.get('userId'));

  return Number.isInteger(userId) && userId > 0
    ? true
    : router.createUrlTree(['/projects']);
};
