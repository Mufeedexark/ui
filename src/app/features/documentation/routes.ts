import { Routes } from '@angular/router';

export const DOCUMENTATION_ROUTES: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () =>
      import('./pages/documentation-page/documentation-page.component').then((m) => m.DocumentationPageComponent)
  }
];
