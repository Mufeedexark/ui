import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';

import { ApiResponse } from '../models/api-response.model';

export interface Country {
  id: number;
  name: string;
  iso2Code: string;
  iso3Code: string;
  currencyCode: string;
  currencySymbol: string;
  isActive: boolean;
}

@Injectable({ providedIn: 'root' })
export class CountryApiService {
  private readonly http = inject(HttpClient);

  getActive() {
    return this.http
      .get<ApiResponse<Country[]>>('/countries')
      .pipe(map((response) => response.data ?? []));
  }
}
