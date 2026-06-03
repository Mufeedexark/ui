import { Routes } from '@angular/router';

export const PRODUCT_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/product-list-page/product-list-page.component').then(
        (m) => m.ProductListPageComponent
      ),
    data: {
      eyebrow: 'Catalog management',
      title: 'Products',
      description: 'Shape the subscription-enabled product catalog and the commercial metadata behind every plan.'
    }
  }
];
