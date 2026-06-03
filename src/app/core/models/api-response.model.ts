export interface ApiResponse<T> {
  success: boolean;
  statusCode: number;
  message: string;
  data: T | null;
  errors: string[];
  traceId?: string | null;
}

export interface PagedResponse<T> {
  data: T[];
  total: number;
  currentPage: number;
  pageSize: number;
}

export interface PagedJsonResponse {
  data: string;
  total: number;
  currentPage: number;
  pageSize: number;
}

export interface PagedResult<T> {
  items: T[];
  pageNumber: number;
  pageSize: number;
  totalCount: number;
}

export interface PagedQueryRequest {
  pageNumber: number;
  pageSize: number;
  searchTerm?: string;
  sortBy?: string;
  sortDirection?: string;
}
