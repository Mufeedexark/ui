import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatNativeDateModule } from '@angular/material/core';
import { debounceTime, distinctUntilChanged, finalize } from 'rxjs';

import { APP_PERMISSIONS } from '../../../../core/auth/app-permissions';
import { SessionService } from '../../../../core/auth/session.service';
import { AppConfigService } from '../../../../core/config/app-config.service';
import { readApiErrorMessage } from '../../../../core/http/api-error.utils';
import { PageHeaderComponent } from '../../../../shared/ui/page-header/page-header.component';
import {
  GenerateSubscriptionClientSettingsRequest,
  GenerateSubscriptionClientSettingsResponse,
  Subscription,
  SubscriptionValidationMode
} from '../../data-access/subscription.models';
import { SubscriptionApiService } from '../../data-access/subscription-api.service';

type SettingsGeneratorForm = FormGroup<{
  subscriptionSecret: FormControl<string>;
  mode: FormControl<SubscriptionValidationMode>;
  bypassEnabled: FormControl<boolean>;
  failClosed: FormControl<boolean>;
  baseUrl: FormControl<string>;
  validationPath: FormControl<string>;
  encryptionStaticValue: FormControl<string>;
  allowedCacheDurationMinutes: FormControl<number>;
  deniedCacheDurationMinutes: FormControl<number>;
  excludedPathsText: FormControl<string>;
  accessEndDate: FormControl<Date | null>;
}>;

@Component({
  selector: 'app-subscription-client-settings-page',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatCardModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatNativeDateModule,
    MatProgressBarModule,
    MatSelectModule,
    MatSlideToggleModule,
    MatSnackBarModule,
    PageHeaderComponent
  ],
  templateUrl: './subscription-client-settings-page.component.html',
  styleUrl: './subscription-client-settings-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SubscriptionClientSettingsPageComponent {
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly snackBar = inject(MatSnackBar);
  private readonly sessionService = inject(SessionService);
  private readonly appConfig = inject(AppConfigService);
  private readonly subscriptionApi = inject(SubscriptionApiService);

  protected readonly searchControl = new FormControl('', { nonNullable: true });
  protected readonly candidates = signal<Subscription[]>([]);
  protected readonly selectedSubscription = signal<Subscription | null>(null);
  protected readonly generatedConfig = signal<GenerateSubscriptionClientSettingsResponse | null>(null);
  protected readonly isCandidateLoading = signal(false);
  protected readonly isSubscriptionLoading = signal(false);
  protected readonly isDefaultsLoading = signal(false);
  protected readonly isGenerating = signal(false);
  protected readonly isReissuing = signal(false);
  protected readonly candidateErrorMessage = signal('');
  protected readonly actionErrorMessage = signal('');
  protected readonly storedSecretHint = signal('');
  protected readonly secretVisible = signal(false);

  protected readonly canReissueSecret = computed(() =>
    this.sessionService.hasPermission(APP_PERMISSIONS.subscriptions.reissueSecret)
  );

  protected readonly form: SettingsGeneratorForm = new FormGroup({
    subscriptionSecret: new FormControl('', { nonNullable: true }),
    mode: new FormControl<SubscriptionValidationMode>('Api', { nonNullable: true, validators: [Validators.required] }),
    bypassEnabled: new FormControl(false, { nonNullable: true }),
    failClosed: new FormControl(true, { nonNullable: true }),
    baseUrl: new FormControl(this.deriveValidationBaseUrl(), { nonNullable: true }),
    validationPath: new FormControl('api/v1/validation/subscriptions/secure', { nonNullable: true }),
    encryptionStaticValue: new FormControl('', { nonNullable: true }),
    allowedCacheDurationMinutes: new FormControl(5, { nonNullable: true, validators: [Validators.min(1)] }),
    deniedCacheDurationMinutes: new FormControl(1, { nonNullable: true, validators: [Validators.min(1)] }),
    excludedPathsText: new FormControl('/health\n/openapi\n/swagger', { nonNullable: true }),
    accessEndDate: new FormControl<Date | null>(null)
  });

  protected readonly selectedMode = signal<SubscriptionValidationMode>(this.form.controls.mode.value);
  protected readonly hasSelection = computed(() => !!this.selectedSubscription());

  constructor() {
    const query = this.route.snapshot.queryParamMap;
    const initialSearchTerm = query.get('searchTerm')?.trim() ?? '';
    const initialSubscriptionId = this.parseNumber(query.get('subscriptionId'));

    this.searchControl.setValue(initialSearchTerm, { emitEvent: false });

    this.searchControl.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.persistQueryParams();
        this.loadCandidates();
      });

    this.form.controls.mode.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((mode) => {
        this.selectedMode.set(mode);

        if (this.form.controls.mode.value === 'UnixTimestamp') {
          const selected = this.selectedSubscription();
          if (selected) {
            this.applySubscriptionDefaults(selected);
          }
        }

        this.applyModeValidators();
        this.generatedConfig.set(null);
        this.actionErrorMessage.set('');
      });

    this.form.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.generatedConfig.set(null);
      });

    this.loadCandidates(initialSubscriptionId === null);
    this.loadDefaults();

    if (initialSubscriptionId) {
      this.loadSubscription(initialSubscriptionId);
    }

    this.applyModeValidators();
  }

  protected clearSearch() {
    this.searchControl.setValue('', { emitEvent: false });
    this.persistQueryParams();
    this.loadCandidates(true);
  }

  protected selectSubscription(subscription: Subscription) {
    this.selectedSubscription.set(subscription);
    this.form.controls.subscriptionSecret.setValue('');
    this.applySubscriptionDefaults(subscription);
    this.generatedConfig.set(null);
    this.actionErrorMessage.set('');
    this.storedSecretHint.set('');
    this.persistQueryParams();
    this.loadStoredSecret(subscription.id);
  }

  protected async copyText(value: string, label: string) {
    if (!value.trim()) {
      return;
    }

    try {
      await navigator.clipboard.writeText(value);
      this.snackBar.open(`${label} copied.`, 'Dismiss', { duration: 3000 });
    } catch {
      this.snackBar.open(`Unable to copy ${label.toLowerCase()}.`, 'Dismiss', { duration: 4000 });
    }
  }

  protected toggleSecretVisibility() {
    this.secretVisible.update((current) => !current);
  }

  protected downloadConfigurationFile() {
    const generated = this.generatedConfig();
    if (!generated?.configurationFileContent?.trim()) {
      this.snackBar.open('Generate the client configuration file first.', 'Dismiss', { duration: 3000 });
      return;
    }

    const fileName = 'runtime-state.dat';
    const blob = new Blob([generated.configurationFileContent], { type: 'application/octet-stream' });
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement('a');

    anchor.href = objectUrl;
    anchor.download = fileName;
    anchor.click();

    URL.revokeObjectURL(objectUrl);
    this.snackBar.open(`${fileName} downloaded.`, 'Dismiss', { duration: 3000 });
  }

  protected reissueSecret() {
    const subscription = this.selectedSubscription();
    if (!subscription) {
      return;
    }

    this.isReissuing.set(true);
    this.actionErrorMessage.set('');

    this.subscriptionApi
      .reissueSecret(subscription.id)
      .pipe(finalize(() => this.isReissuing.set(false)))
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            throw new Error(response.message || response.errors[0] || 'Unable to reissue the secret.');
          }

          this.form.controls.subscriptionSecret.setValue(response.data.subscriptionSecret);
          this.secretVisible.set(true);
          this.generatedConfig.set(null);
          this.storedSecretHint.set('A newly issued secret has been loaded into the generator.');
          this.snackBar.open('A new subscription secret was issued. Update the client configuration with this value.', 'Dismiss', {
            duration: 5000
          });
        },
        error: (error: unknown) => {
          this.actionErrorMessage.set(readApiErrorMessage(error, 'Unable to reissue the subscription secret.'));
        }
      });
  }

  protected generate() {
    const subscription = this.selectedSubscription();
    if (!subscription) {
      this.actionErrorMessage.set('Select a subscription before generating the client configuration file.');
      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.actionErrorMessage.set(this.resolveValidationMessage());
      return;
    }

    const payload = this.buildGenerateRequest(subscription.id);
    this.isGenerating.set(true);
    this.actionErrorMessage.set('');

    this.subscriptionApi
      .generateClientSettings(payload)
      .pipe(finalize(() => this.isGenerating.set(false)))
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            throw new Error(response.message || response.errors[0] || 'Unable to generate the client configuration file.');
          }

          this.generatedConfig.set(response.data);
          this.snackBar.open('Client configuration file generated.', 'Dismiss', { duration: 3000 });
        },
        error: (error: unknown) => {
          this.actionErrorMessage.set(readApiErrorMessage(error, 'Unable to generate the client configuration file.'));
        }
      });
  }

  private buildGenerateRequest(subscriptionId: number): GenerateSubscriptionClientSettingsRequest {
    const rawExcludedPaths = this.form.controls.excludedPathsText.value
      .split(/\r?\n|,/)
      .map((item) => item.trim())
      .filter((item) => item.length > 0);

    return {
      subscriptionId,
      subscriptionSecret: this.form.controls.subscriptionSecret.value.trim(),
      mode: this.form.controls.mode.value,
      bypassEnabled: this.form.controls.bypassEnabled.value,
      failClosed: this.form.controls.failClosed.value,
      baseUrl: this.form.controls.baseUrl.value.trim(),
      validationPath: this.form.controls.validationPath.value.trim(),
      encryptionStaticValue: this.form.controls.encryptionStaticValue.value.trim(),
      allowedCacheDurationMinutes: this.form.controls.allowedCacheDurationMinutes.value,
      deniedCacheDurationMinutes: this.form.controls.deniedCacheDurationMinutes.value,
      excludedPaths: rawExcludedPaths,
      accessEndUnixTimestamp: this.form.controls.mode.value === 'UnixTimestamp'
        ? this.toUnixTimestamp(this.form.controls.accessEndDate.value)
        : null
    };
  }

  private loadCandidates(selectFirst = false) {
    this.isCandidateLoading.set(true);
    this.candidateErrorMessage.set('');

    this.subscriptionApi
      .getPaged({
        pageNumber: 1,
        pageSize: 16,
        searchTerm: this.searchControl.value.trim()
      })
      .pipe(finalize(() => this.isCandidateLoading.set(false)))
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            throw new Error(response.message || response.errors[0] || 'Unable to load subscriptions.');
          }

          this.candidates.set(response.data.items);

          const selected = this.selectedSubscription();
          if (selected && response.data.items.some((item) => item.id === selected.id)) {
            return;
          }

          if (selectFirst && response.data.items.length > 0) {
            this.selectSubscription(response.data.items[0]);
          }
        },
        error: (error: unknown) => {
          this.candidateErrorMessage.set(readApiErrorMessage(error, 'Unable to load subscriptions.'));
        }
      });
  }

  private loadSubscription(subscriptionId: number) {
    this.isSubscriptionLoading.set(true);
    this.actionErrorMessage.set('');

    this.subscriptionApi
      .getById(subscriptionId)
      .pipe(finalize(() => this.isSubscriptionLoading.set(false)))
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            throw new Error(response.message || response.errors[0] || 'Unable to load the selected subscription.');
          }

          this.selectedSubscription.set(response.data);
          this.applySubscriptionDefaults(response.data);
          this.persistQueryParams();
          this.loadStoredSecret(response.data.id);
        },
        error: (error: unknown) => {
          this.actionErrorMessage.set(readApiErrorMessage(error, 'Unable to load the selected subscription.'));
        }
      });
  }

  private persistQueryParams() {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        searchTerm: this.searchControl.value.trim() || null,
        subscriptionId: this.selectedSubscription()?.id ?? null
      },
      queryParamsHandling: 'merge',
      replaceUrl: true
    });
  }

  private deriveValidationBaseUrl() {
    return this.appConfig.apiBaseUrl.replace(/\/api\/v1$/i, '');
  }

  private loadDefaults() {
    this.isDefaultsLoading.set(true);

    this.subscriptionApi
      .getClientSettingsDefaults()
      .pipe(finalize(() => this.isDefaultsLoading.set(false)))
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            return;
          }

          this.form.patchValue(
            {
              baseUrl: response.data.baseUrl?.trim() || this.deriveValidationBaseUrl(),
              validationPath: response.data.validationPath?.trim() || 'api/v1/validation/subscriptions/secure',
              encryptionStaticValue: response.data.encryptionStaticValue?.trim() || '',
              excludedPathsText: response.data.excludedPaths?.length
                ? response.data.excludedPaths.join('\n')
                : '/health\n/openapi\n/swagger'
            },
            { emitEvent: false }
          );
        },
        error: () => {
          this.form.patchValue(
            {
              baseUrl: this.deriveValidationBaseUrl(),
              validationPath: 'api/v1/validation/subscriptions/secure',
              excludedPathsText: '/health\n/openapi\n/swagger'
            },
            { emitEvent: false }
          );
        }
      });
  }

  private loadStoredSecret(subscriptionId: number) {
    if (!this.canReissueSecret()) {
      return;
    }

    this.subscriptionApi.getStoredClientSecret(subscriptionId).subscribe({
      next: (response) => {
        if (!response.success || !response.data) {
          return;
        }

        if (response.data.hasStoredSecret && response.data.subscriptionSecret) {
          this.form.controls.subscriptionSecret.setValue(response.data.subscriptionSecret);
          this.storedSecretHint.set('Stored secret loaded from the subscription record. You can still reissue it if needed.');
          return;
        }

        this.form.controls.subscriptionSecret.setValue('');
        this.storedSecretHint.set('No reversible secret is available for this subscription yet. Paste the secret manually or reissue it once to store a protected copy.');
      },
      error: () => {
        this.form.controls.subscriptionSecret.setValue('');
        this.storedSecretHint.set('Stored secret could not be loaded. You can paste it manually or reissue it.');
      }
    });
  }

  private applyModeValidators() {
    const mode = this.form.controls.mode.value;

    if (mode === 'Api') {
      this.form.controls.subscriptionSecret.setValidators([Validators.required]);
      this.form.controls.baseUrl.setValidators([Validators.required]);
      this.form.controls.encryptionStaticValue.setValidators([Validators.required]);
      this.form.controls.accessEndDate.clearValidators();
    } else if (mode === 'UnixTimestamp') {
      this.form.controls.subscriptionSecret.clearValidators();
      this.form.controls.baseUrl.clearValidators();
      this.form.controls.encryptionStaticValue.clearValidators();
      this.form.controls.accessEndDate.setValidators([Validators.required]);
    } else {
      this.form.controls.subscriptionSecret.clearValidators();
      this.form.controls.baseUrl.clearValidators();
      this.form.controls.encryptionStaticValue.clearValidators();
      this.form.controls.accessEndDate.clearValidators();
    }

    this.form.controls.subscriptionSecret.updateValueAndValidity({ emitEvent: false });
    this.form.controls.baseUrl.updateValueAndValidity({ emitEvent: false });
    this.form.controls.encryptionStaticValue.updateValueAndValidity({ emitEvent: false });
    this.form.controls.accessEndDate.updateValueAndValidity({ emitEvent: false });
  }

  private applySubscriptionDefaults(subscription: Subscription) {
    this.form.patchValue(
      {
        accessEndDate: this.toDateValue(
          subscription.graceUntil
          ?? subscription.currentPeriodEnd
          ?? subscription.trialEnd
          ?? null
        )
      },
      { emitEvent: false }
    );
  }

  private resolveValidationMessage() {
    if (this.form.controls.mode.value === 'UnixTimestamp' && this.form.controls.accessEndDate.invalid) {
      return 'Access end date is required for Unix timestamp mode. If no default expiry was loaded, select it manually.';
    }

    if (this.form.controls.mode.value === 'Api') {
      if (this.form.controls.subscriptionSecret.invalid) {
        return 'Subscription secret is required for API mode.';
      }

      if (this.form.controls.baseUrl.invalid) {
        return 'Validation API base URL is required for API mode.';
      }

      if (this.form.controls.encryptionStaticValue.invalid) {
        return 'Encryption static value is required for API mode.';
      }
    }

    return 'Complete the required fields before generating the client configuration file.';
  }

  private parseNumber(value: string | null) {
    if (!value) {
      return null;
    }

    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }

  private toDateValue(value: string | null) {
    if (!value?.trim()) {
      return null;
    }

    const date = new Date(`${value}T00:00:00Z`);
    if (Number.isNaN(date.getTime())) {
      return null;
    }

    return date;
  }

  private toUnixTimestamp(value: Date | null) {
    if (!value) {
      return null;
    }

    const date = new Date(Date.UTC(value.getFullYear(), value.getMonth(), value.getDate()));
    return Math.trunc(date.getTime() / 1000);
  }
}
