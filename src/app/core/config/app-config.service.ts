import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';

import { environment } from '../../../environments/environment';

export interface AppRuntimeConfig {
  appName: string;
  apiBaseUrl: string;
  enableDebugLogging: boolean;
}

const DEFAULT_APP_CONFIG: AppRuntimeConfig = {
  appName: environment.appName,
  apiBaseUrl: environment.apiBaseUrl,
  enableDebugLogging: false
};

@Injectable({ providedIn: 'root' })
export class AppConfigService {
  private readonly document = inject(DOCUMENT);
  private config: AppRuntimeConfig = DEFAULT_APP_CONFIG;

  get appName() {
    return this.config.appName;
  }

  get apiBaseUrl() {
    return this.config.apiBaseUrl;
  }

  get enableDebugLogging() {
    return this.config.enableDebugLogging;
  }

  async load() {
    const configUrl = new URL('app-config.json', this.document.baseURI);
    configUrl.searchParams.set('v', Date.now().toString());

    try {
      const response = await fetch(configUrl.toString(), { cache: 'no-store' });
      if (!response.ok) {
        throw new Error(`Runtime config request failed with status ${response.status}.`);
      }

      const runtimeConfig = (await response.json()) as Partial<AppRuntimeConfig>;
      this.config = {
        ...DEFAULT_APP_CONFIG,
        ...runtimeConfig,
        appName: runtimeConfig.appName?.trim() || DEFAULT_APP_CONFIG.appName,
        apiBaseUrl: this.normalizeApiBaseUrl(runtimeConfig.apiBaseUrl || DEFAULT_APP_CONFIG.apiBaseUrl),
        enableDebugLogging: runtimeConfig.enableDebugLogging ?? DEFAULT_APP_CONFIG.enableDebugLogging
      };
    } catch {
      this.config = DEFAULT_APP_CONFIG;
    }
  }

  private normalizeApiBaseUrl(value: string) {
    return value.trim().replace(/\/+$/, '');
  }
}
