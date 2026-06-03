import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';

import { ApiResponse, PagedResult } from '../models/api-response.model';

export interface ProductLookupItem {
  id: number;
  productPublicId: string;
  productName: string;
  productCode: string;
  description?: string | null;
  defaultCurrency: string;
  isActive: boolean;
}

@Injectable({ providedIn: 'root' })
export class ProductCatalogService {
  private readonly http = inject(HttpClient);

  getActiveProducts() {
    const params = new HttpParams()
      .set('pageNumber', 1)
      .set('pageSize', 200)
      .set('sortBy', 'productname')
      .set('sortDirection', 'asc');

    return this.http
      .get<ApiResponse<PagedResult<ProductLookupItem>>>('/products', { params })
      .pipe(
        map((response) => (response.data?.items ?? []).filter((product) => product.isActive))
      );
  }
}
