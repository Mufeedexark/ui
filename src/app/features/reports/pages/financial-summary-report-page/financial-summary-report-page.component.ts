import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { finalize } from 'rxjs';

import { APP_PERMISSIONS } from '../../../../core/auth/app-permissions';
import { SessionService } from '../../../../core/auth/session.service';
import { readApiErrorMessage } from '../../../../core/http/api-error.utils';
import { AmountByCurrency } from '../../../../core/models/amount-by-currency.model';
import { Country, CountryApiService } from '../../../../core/services/country-api.service';
import { GridExportService } from '../../../../core/services/grid-export.service';
import { MetricCardComponent } from '../../../../shared/ui/metric-card/metric-card.component';
import { PageHeaderComponent } from '../../../../shared/ui/page-header/page-header.component';
import { SearchableSelectComponent } from '../../../../shared/ui/searchable-select/searchable-select.component';
import {
  createCountrySelectOptions,
  createCurrencyCodeOptions
} from '../../../../shared/ui/searchable-select/searchable-select.utils';
import { ReportsApiService } from '../../data-access/reports-api.service';
import { FinancialSummaryReport } from '../../data-access/reports.models';

interface FinancialExportRow {
  section: string;
  label: string;
  count: number | '';
  amount: number | string | '';
}

@Component({
  selector: 'app-financial-summary-report-page',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressBarModule,
    MatSelectModule,
    MatSnackBarModule,
    MetricCardComponent,
    PageHeaderComponent,
    SearchableSelectComponent,
    RouterLink
  ],
  templateUrl: './financial-summary-report-page.component.html',
  styleUrl: './financial-summary-report-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class FinancialSummaryReportPageComponent {
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly reportsApi = inject(ReportsApiService);
  private readonly countryApi = inject(CountryApiService);
  private readonly exportService = inject(GridExportService);
  private readonly snackBar = inject(MatSnackBar);
  protected readonly sessionService = inject(SessionService);
  private readonly decimalFormatter = new Intl.NumberFormat(undefined, {
    maximumFractionDigits: 2,
    minimumFractionDigits: 0
  });

  protected readonly fromDateControl = new FormControl(this.getRelativeDateValue(29), { nonNullable: true });
  protected readonly toDateControl = new FormControl(this.getRelativeDateValue(0), { nonNullable: true });
  protected readonly countryIdControl = new FormControl<number | null>(null);
  protected readonly currencyCodeControl = new FormControl('', { nonNullable: true });

  protected readonly isLoading = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly report = signal<FinancialSummaryReport | null>(null);
  protected readonly canExport = this.sessionService.hasPermission(APP_PERMISSIONS.reports.finance.summary.export);
  protected readonly countries = signal<Country[]>([]);
  protected readonly currencyOptions = computed(() =>
    Array.from(
      new Set(
        this.countries()
          .map((country) => country.currencyCode)
          .filter((value): value is string => !!value)
      )
    ).sort((left, right) => left.localeCompare(right))
  );
  protected readonly countrySelectOptions = computed(() => createCountrySelectOptions(this.countries()));
  protected readonly currencySelectOptions = computed(() => createCurrencyCodeOptions(this.currencyOptions()));

  protected readonly summaryCards = computed(() => {
    const report = this.report();

    return [
      {
        label: 'Payment records',
        value: `${report?.paymentRecordCount ?? 0}`,
        supportingText: 'All payment records captured inside the selected date range.',
        accent: 'brand' as const
      },
      {
        label: 'Confirmed payments',
        value: `${report?.confirmedPaymentCount ?? 0}`,
        supportingText: 'Confirmed collections ready for finance and management review.',
        accent: 'success' as const
      },
      {
        label: 'Confirmed value',
        value: this.formatCurrencySummary(report?.confirmedCollectionsByCurrency ?? []),
        supportingText: 'Confirmed collections grouped by payment currency.',
        accent: 'info' as const
      },
      {
        label: 'Outstanding receivables',
        value: this.formatCurrencySummary(report?.outstandingReceivablesByCurrency ?? []),
        supportingText: 'Current pending exposure grouped by subscription currency.',
        accent: 'warning' as const
      },
      {
        label: 'First payments',
        value: `${report?.firstPaymentCount ?? 0}`,
        supportingText: `${report?.renewalPaymentCount ?? 0} renewals were also recorded in this date range.`,
        accent: 'brand' as const
      },
      {
        label: 'Average confirmed collection',
        value: this.formatCurrencySummary(report?.averageConfirmedCollectionByCurrency ?? []),
        supportingText: 'Average confirmed collection grouped by currency.',
        accent: 'success' as const
      }
    ];
  });

  protected readonly rangeLabel = computed(() => {
    const report = this.report();
    if (!report) {
      return '';
    }

    return `${report.fromDate} to ${report.toDate}`;
  });

  constructor() {
    const fromDate = this.route.snapshot.queryParamMap.get('fromDate');
    const toDate = this.route.snapshot.queryParamMap.get('toDate');
    const countryIdParam = this.route.snapshot.queryParamMap.get('countryId');
    const currencyCodeParam = this.route.snapshot.queryParamMap.get('currencyCode');

    if (fromDate) {
      this.fromDateControl.setValue(fromDate, { emitEvent: false });
    }

    if (toDate) {
      this.toDateControl.setValue(toDate, { emitEvent: false });
    }

    if (countryIdParam && !Number.isNaN(Number(countryIdParam))) {
      this.countryIdControl.setValue(Number(countryIdParam), { emitEvent: false });
    }

    if (currencyCodeParam) {
      this.currencyCodeControl.setValue(currencyCodeParam, { emitEvent: false });
    }

    this.loadCountries();
    this.loadReport();
  }

  protected refresh() {
    this.loadReport(true);
  }

  protected applyFilters() {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        fromDate: this.fromDateControl.value || null,
        toDate: this.toDateControl.value || null,
        countryId: this.countryIdControl.value ?? null,
        currencyCode: this.currencyCodeControl.value || null
      },
      queryParamsHandling: 'merge'
    });

    this.loadReport(true);
  }

  protected exportRows() {
    const report = this.report();
    if (!report) {
      this.snackBar.open('No financial summary data is available to export.', 'Close', { duration: 3000 });
      return;
    }

    const rows: FinancialExportRow[] = [
      { section: 'Summary', label: 'Payment records', count: report.paymentRecordCount, amount: '' },
      { section: 'Summary', label: 'Confirmed payments', count: report.confirmedPaymentCount, amount: '' },
      { section: 'Summary', label: 'Confirmed collections amount', count: '', amount: report.confirmedCollectionsAmount },
      {
        section: 'Summary',
        label: 'Confirmed collections by currency',
        count: '',
        amount: this.formatCurrencySummary(report.confirmedCollectionsByCurrency)
      },
      { section: 'Summary', label: 'First payments', count: report.firstPaymentCount, amount: '' },
      { section: 'Summary', label: 'Renewal payments', count: report.renewalPaymentCount, amount: '' },
      { section: 'Summary', label: 'Outstanding receivables amount', count: '', amount: report.outstandingReceivablesAmount },
      {
        section: 'Summary',
        label: 'Outstanding receivables by currency',
        count: '',
        amount: this.formatCurrencySummary(report.outstandingReceivablesByCurrency)
      },
      { section: 'Summary', label: 'Average confirmed collection amount', count: '', amount: report.averageConfirmedCollectionAmount },
      {
        section: 'Summary',
        label: 'Average confirmed collection by currency',
        count: '',
        amount: this.formatCurrencySummary(report.averageConfirmedCollectionByCurrency)
      },
      ...report.paymentModeBreakdown.map((item) => ({
        section: 'Payment mode',
        label: item.label,
        count: item.count,
        amount: this.formatCurrencySummary(item.amountsByCurrency)
      })),
      ...report.paymentStatusBreakdown.map((item) => ({
        section: 'Payment status',
        label: item.label,
        count: item.count,
        amount: this.formatCurrencySummary(item.amountsByCurrency)
      }))
    ];

    const count = this.exportService.exportCsv({
      fileName: 'financial-summary-report',
      rows,
      columns: [
        { header: 'Section', value: (row) => row.section },
        { header: 'Label', value: (row) => row.label },
        { header: 'Count', value: (row) => row.count },
        { header: 'Amount', value: (row) => row.amount }
      ]
    });

    this.snackBar.open(count ? `Exported ${count} financial summary row(s).` : 'No rows available to export.', 'Close', {
      duration: 3000
    });
  }

  private loadReport(showToast = false) {
    this.isLoading.set(true);
    this.errorMessage.set('');

    this.reportsApi
      .getFinancialSummary({
        fromDate: this.fromDateControl.value,
        toDate: this.toDateControl.value,
        countryId: this.countryIdControl.value ?? undefined,
        currencyCode: this.currencyCodeControl.value || undefined
      })
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            throw new Error(response.message || response.errors[0] || 'Unable to load financial summary report.');
          }

          this.report.set(response.data);
        },
        error: (error: unknown) => {
          const message = readApiErrorMessage(error, 'Unable to load financial summary report.');
          this.errorMessage.set(message);
          if (showToast) {
            this.snackBar.open(message, 'Dismiss', { duration: 5000 });
          }
        }
      });
  }

  private loadCountries() {
    this.countryApi
      .getActive()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (countries) => this.countries.set(countries),
        error: () => this.countries.set([])
      });
  }

  protected formatCurrencySummary(amounts: AmountByCurrency[]) {
    if (!amounts.length) {
      return '0';
    }

    return amounts.map((item) => `${item.currencyCode} ${this.decimalFormatter.format(item.amount)}`).join(' | ');
  }

  private getRelativeDateValue(daysAgo: number) {
    const value = new Date();
    value.setDate(value.getDate() - daysAgo);

    const year = value.getFullYear();
    const month = `${value.getMonth() + 1}`.padStart(2, '0');
    const day = `${value.getDate()}`.padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}
