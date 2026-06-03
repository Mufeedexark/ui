import { Injectable, computed, inject, signal } from '@angular/core';
import { finalize, map, tap } from 'rxjs';

import { readApiErrorMessage } from '../../../core/http/api-error.utils';
import { getTotalPages } from '../../../core/pagination/pagination.utils';
import {
  AssignSupportTicketRequest,
  ChangeSupportTicketStatusRequest,
  SupportTicketPaymentFormValue,
  SupportTicket,
  SupportTicketEditorState,
  SupportTicketFormValue,
  toAssignSupportTicketRequest,
  toCreateSupportTicketRequest,
  toRecordSupportTicketPaymentRequest,
  toUpdateSupportTicketRequest
} from './support-ticket.models';
import { SupportTicketApiService } from './support-ticket-api.service';

@Injectable()
export class SupportTicketsFacade {
  private readonly supportTicketApi = inject(SupportTicketApiService);

  readonly tickets = signal<SupportTicket[]>([]);
  readonly isLoading = signal(false);
  readonly isSaving = signal(false);
  readonly errorMessage = signal('');
  readonly pageNumber = signal(1);
  readonly pageSize = signal(10);
  readonly totalCount = signal(0);
  readonly searchTerm = signal('');
  readonly sortBy = signal<string | undefined>(undefined);
  readonly sortDirection = signal<'asc' | 'desc'>('asc');
  readonly drawerState = signal<SupportTicketEditorState>({ mode: 'create', ticket: null });
  readonly isDrawerOpen = signal(false);
  readonly paymentTicket = signal<SupportTicket | null>(null);
  readonly isPaymentDrawerOpen = signal(false);

  readonly totalPages = computed(() => getTotalPages(this.totalCount(), this.pageSize()));
  readonly waitingForPaymentCount = computed(() =>
    this.tickets().filter((ticket) => ticket.status === 'WaitingForPayment').length
  );

  loadTickets() {
    this.isLoading.set(true);
    this.errorMessage.set('');

    return this.supportTicketApi
      .getPaged({
        pageNumber: this.pageNumber(),
        pageSize: this.pageSize(),
        searchTerm: this.searchTerm(),
        sortBy: this.sortBy(),
        sortDirection: this.sortDirection()
      })
      .pipe(
        tap((response) => {
          if (!response.success || !response.data) {
            throw new Error(response.message || response.errors[0] || 'Unable to load support tickets.');
          }

          this.tickets.set(response.data.items);
          this.totalCount.set(response.data.totalCount);
          this.pageNumber.set(response.data.pageNumber);
          this.pageSize.set(response.data.pageSize);
        }),
        map((response) => response.data?.items ?? []),
        finalize(() => {
          this.isLoading.set(false);
        })
      );
  }

  setSearchTerm(searchTerm: string) {
    this.searchTerm.set(searchTerm);
    this.pageNumber.set(1);
  }

  setSort(sortBy?: string, sortDirection: 'asc' | 'desc' = 'asc') {
    this.sortBy.set(sortBy);
    this.sortDirection.set(sortDirection);
    this.pageNumber.set(1);
  }

  setPage(pageNumber: number) {
    this.pageNumber.set(pageNumber);
  }

  setPageSize(pageSize: number) {
    this.pageSize.set(pageSize);
    this.pageNumber.set(1);
  }

  openCreateDrawer() {
    this.drawerState.set({ mode: 'create', ticket: null });
    this.isDrawerOpen.set(true);
  }

  openEditDrawer(ticket: SupportTicket) {
    this.drawerState.set({ mode: 'edit', ticket });
    this.isDrawerOpen.set(true);
  }

  closeDrawer() {
    this.isDrawerOpen.set(false);
  }

  openPaymentDrawer(ticket: SupportTicket) {
    this.paymentTicket.set(ticket);
    this.isPaymentDrawerOpen.set(true);
  }

  closePaymentDrawer() {
    this.isPaymentDrawerOpen.set(false);
  }

  saveTicket(formValue: SupportTicketFormValue) {
    const currentEditor = this.drawerState();
    const currentTicket = currentEditor.ticket;
    const isEdit = currentEditor.mode === 'edit' && !!currentTicket;
    const operation$ = isEdit
      ? this.supportTicketApi.update(currentTicket.id, toUpdateSupportTicketRequest(formValue))
      : this.supportTicketApi.create(toCreateSupportTicketRequest(formValue));

    this.isSaving.set(true);

    return operation$.pipe(
      map((response) => {
        if (!response.success || !response.data) {
          throw new Error(response.message || response.errors[0] || 'Unable to save support ticket.');
        }

        return response.data;
      }),
      tap(() => {
        this.closeDrawer();
      }),
      finalize(() => {
        this.isSaving.set(false);
      })
    );
  }

  changeStatus(ticket: SupportTicket, payload: ChangeSupportTicketStatusRequest) {
    this.isSaving.set(true);
    return this.supportTicketApi.changeStatus(ticket.id, payload).pipe(
      map((response) => {
        if (!response.success || !response.data) {
          throw new Error(response.message || response.errors[0] || 'Unable to update support ticket status.');
        }

        return response.data;
      }),
      finalize(() => {
        this.isSaving.set(false);
      })
    );
  }

  assignTicket(ticket: SupportTicket, assignedToUserId: number, note: string) {
    this.isSaving.set(true);
    return this.supportTicketApi.assign(ticket.id, toAssignSupportTicketRequest(assignedToUserId, note)).pipe(
      map((response) => {
        if (!response.success || !response.data) {
          throw new Error(response.message || response.errors[0] || 'Unable to update support ticket assignment.');
        }

        return response.data;
      }),
      finalize(() => {
        this.isSaving.set(false);
      })
    );
  }

  getTicket(id: number) {
    return this.supportTicketApi.getById(id).pipe(
      map((response) => {
        if (!response.success || !response.data) {
          throw new Error(response.message || response.errors[0] || 'Unable to load support ticket details.');
        }

        return response.data;
      })
    );
  }

  recordPayment(formValue: SupportTicketPaymentFormValue) {
    const ticket = this.paymentTicket();
    if (!ticket) {
      throw new Error('Select a support ticket before recording payment.');
    }

    this.isSaving.set(true);
    return this.supportTicketApi.recordPayment(ticket.id, toRecordSupportTicketPaymentRequest(formValue)).pipe(
      map((response) => {
        if (!response.success || !response.data) {
          throw new Error(response.message || response.errors[0] || 'Unable to record support payment.');
        }

        return response.data;
      }),
      tap(() => {
        this.closePaymentDrawer();
      }),
      finalize(() => {
        this.isSaving.set(false);
      })
    );
  }

  resolveError(error: unknown, fallback: string) {
    return readApiErrorMessage(error, fallback);
  }
}
