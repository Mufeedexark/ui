import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

import { ApiResponse, PagedQueryRequest, PagedResult } from '../../../core/models/api-response.model';
import { CreateProductRequest, Product, UpdateProductRequest } from './product.models';

@Injectable({ providedIn: 'root' })
export class ProductApiService {
  private readonly http = inject(HttpClient);

  getPaged(query: PagedQueryRequest) {
    let params = new HttpParams()
      .set('pageNumber', query.pageNumber)
      .set('pageSize', query.pageSize);

    if (query.searchTerm?.trim()) {
      params = params.set('searchTerm', query.searchTerm.trim());
    }

    if (query.sortBy?.trim()) {
      params = params.set('sortBy', query.sortBy.trim());
    }

    if (query.sortDirection?.trim()) {
      params = params.set('sortDirection', query.sortDirection.trim());
    }

    return this.http.get<ApiResponse<PagedResult<Product>>>('/products', { params });
  }

  create(payload: CreateProductRequest) {
    return this.http.post<ApiResponse<Product>>('/products', payload);
  }

  update(id: number, payload: UpdateProductRequest) {
    return this.http.put<ApiResponse<Product>>(`/products/${id}`, payload);
  }
}
