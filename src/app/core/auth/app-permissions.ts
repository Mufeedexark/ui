export const APP_PERMISSIONS = {
  dashboard: {
    view: 'dashboard.view',
    paymentDueView: 'dashboard.payment-due.view',
    overdueView: 'dashboard.overdue.view',
    nearExpiryView: 'dashboard.near-expiry.view',
    renewalDueView: 'dashboard.renewal-due.view',
    amcExpiryView: 'dashboard.amc-expiry.view',
    serverCostDueView: 'dashboard.server-cost-due.view',
    supportChargePendingView: 'dashboard.support-charge-pending.view',
    trialEndingView: 'dashboard.trial-ending.view',
    graceEndingView: 'dashboard.grace-ending.view',
    outstandingReceivablesView: 'dashboard.outstanding-receivables.view',
    collectionsView: 'dashboard.collections.view',
    activeSubscriptionsView: 'dashboard.active-subscriptions.view',
    tenantCoverageView: 'dashboard.tenant-coverage.view',
    operationalPostureView: 'dashboard.operational-posture.view',
    financeSnapshotView: 'dashboard.finance-snapshot.view',
    recentPaymentsView: 'dashboard.recent-payments.view',
    recentSubscriptionsView: 'dashboard.recent-subscriptions.view',
    riskTenantsView: 'dashboard.risk-tenants.view'
  },
  tenants: {
    view: 'tenants.view',
    create: 'tenants.create',
    edit: 'tenants.edit',
    manageStatus: 'tenants.status.manage'
  },
  products: {
    view: 'products.view',
    create: 'products.create',
    edit: 'products.edit'
  },
  plans: {
    view: 'plans.view',
    create: 'plans.create',
    edit: 'plans.edit',
    manageCountryPricing: 'plans.country-pricing.manage'
  },
  subscriptions: {
    view: 'subscriptions.view',
    analysisView: 'subscriptions.analysis.view',
    create: 'subscriptions.create',
    edit: 'subscriptions.edit',
    activateTrial: 'subscriptions.activate-trial',
    cancel: 'subscriptions.cancel',
    reissueSecret: 'subscriptions.reissue-secret',
    viewConfiguration: 'subscriptions.configuration.view',
    manageConfiguration: 'subscriptions.configuration.manage'
  },
  payments: {
    view: 'payments.view',
    record: 'payments.record'
  },
  supportTickets: {
    view: 'supporttickets.view',
    viewAll: 'supporttickets.view-all',
    create: 'supporttickets.create',
    edit: 'supporttickets.edit',
    assign: 'supporttickets.assign',
    changeStatus: 'supporttickets.status.manage',
    overrideCharge: 'supporttickets.charge.override',
    export: 'supporttickets.export'
  },
  notifications: {
    view: 'notifications.view'
  },
  reports: {
    view: 'reports.view',
    subscriptions: {
      paymentDue: {
        view: 'reports.subscriptions.payment-due.view',
        export: 'reports.subscriptions.payment-due.export'
      },
      nearExpiry: {
        view: 'reports.subscriptions.near-expiry.view',
        export: 'reports.subscriptions.near-expiry.export'
      },
      trialEnding: {
        view: 'reports.subscriptions.trial-ending.view',
        export: 'reports.subscriptions.trial-ending.export'
      },
      renewalDue: {
        view: 'reports.subscriptions.renewal-due.view',
        export: 'reports.subscriptions.renewal-due.export'
      },
      amcExpiry: {
        view: 'reports.subscriptions.amc-expiry.view',
        export: 'reports.subscriptions.amc-expiry.export'
      },
      serverCostDue: {
        view: 'reports.subscriptions.server-cost-due.view',
        export: 'reports.subscriptions.server-cost-due.export'
      }
    },
    finance: {
      summary: {
        view: 'reports.finance.summary.view',
        export: 'reports.finance.summary.export'
      },
      collections: {
        view: 'reports.finance.collections.view',
        export: 'reports.finance.collections.export'
      },
      receivablesAging: {
        view: 'reports.finance.receivables-aging.view',
        export: 'reports.finance.receivables-aging.export'
      },
      supportChargePending: {
        view: 'reports.finance.support-charge-pending.view',
        export: 'reports.finance.support-charge-pending.export'
      }
    },
    tenants: {
      list: {
        view: 'reports.tenants.list.view',
        export: 'reports.tenants.list.export'
      }
    },
    system: {
      auditLog: {
        view: 'reports.system.audit-log.view',
        export: 'reports.system.audit-log.export'
      }
    }
  },
  users: {
    view: 'users.view',
    create: 'users.create',
    manageRole: 'users.role.manage',
    manageStatus: 'users.status.manage'
  },
  roles: {
    view: 'roles.view',
    manage: 'roles.manage'
  }
} as const;
