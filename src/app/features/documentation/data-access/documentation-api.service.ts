import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

import { ApiResponse } from '../../../core/models/api-response.model';
import { DocumentationContent, DocumentationDocument } from './documentation.models';

@Injectable({ providedIn: 'root' })
export class DocumentationApiService {
  private readonly http = inject(HttpClient);

  getDocuments() {
    return this.http.get<ApiResponse<DocumentationDocument[]>>('/documentation');
  }

  getDocument(slug: string) {
    return this.http.get<ApiResponse<DocumentationContent>>(`/documentation/${encodeURIComponent(slug)}`);
  }

  downloadDocument(slug: string) {
    return this.http.get(`/documentation/${encodeURIComponent(slug)}/download`, {
      responseType: 'blob'
    });
  }
}
