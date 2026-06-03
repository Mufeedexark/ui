import { APP_PERMISSIONS } from '../auth/app-permissions';

export interface NavigationItem {
  label: string;
  description: string;
  route: string;
  icon: string;
  permissions?: string[];
}

export interface NavigationGroup {
  key: string;
  label: string;
  items: NavigationItem[];
}

export const APP_DASHBOARD_NAVIGATION_ITEM: NavigationItem = {
  label: 'Dashboard',
  description: 'Operational overview and quick actions',
  route: '/dashboard',
  icon: 'space_dashboard'
};

export const APP_NAVIGATION_GROUPS: NavigationGroup[] = [
  {
    key: 'subscription-management',
    label: 'Subscription Management',
    items: [
      {
        label: 'Subscriptions',
        description: 'Lifecycle, trials, renewal, and status',
        route: '/subscriptions',
        icon: 'all_inclusive',
        permissions: [APP_PERMISSIONS.subscriptions.view]
      },
      {
        label: 'Subscription Analysis',
        description: 'Commercial, support, and activity insights',
        route: '/subscriptions/analysis',
        icon: 'monitoring',
        permissions: [APP_PERMISSIONS.subscriptions.analysisView]
      },
      {
        label: 'Support Tickets',
        description: 'AMC, incident, and custom support work',
        route: '/support-tickets',
        icon: 'support_agent',
        permissions: [APP_PERMISSIONS.supportTickets.view]
      },
      {
        label: 'Notifications',
        description: 'Operational reminders, renewals, and follow-up alerts',
        route: '/notifications',
        icon: 'notifications_active',
        permissions: [APP_PERMISSIONS.notifications.view]
      }
    ]
  },
  {
    key: 'finance',
    label: 'Finance',
    items: [
      {
        label: 'Payments',
        description: 'Offline collection and reconciliation',
        route: '/payments',
        icon: 'credit_card',
        permissions: [APP_PERMISSIONS.payments.view]
      }
    ]
  },
  {
    key: 'masters',
    label: 'Masters',
    items: [
      {
        label: 'Tenants',
        description: 'Organizations, contacts, and activation state',
        route: '/tenants',
        icon: 'apartment',
        permissions: [APP_PERMISSIONS.tenants.view]
      },
      {
        label: 'Products',
        description: 'Catalog and pricing foundation',
        route: '/products',
        icon: 'deployed_code',
        permissions: [APP_PERMISSIONS.products.view]
      },
      {
        label: 'Plans',
        description: 'Billing cycles and country pricing',
        route: '/plans',
        icon: 'article',
        permissions: [APP_PERMISSIONS.plans.view]
      }
    ]
  },
  {
    key: 'user-management',
    label: 'User Management',
    items: [
      {
        label: 'Users',
        description: 'Admin access and identity controls',
        route: '/users',
        icon: 'shield_person',
        permissions: [APP_PERMISSIONS.users.view]
      },
      {
        label: 'Roles',
        description: 'Reusable permission bundles and access design',
        route: '/roles',
        icon: 'admin_panel_settings',
        permissions: [APP_PERMISSIONS.roles.view]
      }
    ]
  },
  {
    key: 'reports',
    label: 'Reports',
    items: [
      {
        label: 'Report Center',
        description: 'Finance, country, currency, and operational insights',
        route: '/reports',
        icon: 'query_stats',
        permissions: [APP_PERMISSIONS.reports.view]
      },
      {
        label: 'Payment Due Report',
        description: 'Subscriptions awaiting first payment, renewal collection, or overdue follow-up',
        route: '/reports/subscriptions/payment-due',
        icon: 'receipt_long',
        permissions: [APP_PERMISSIONS.reports.subscriptions.paymentDue.view]
      },
      {
        label: 'Near Expiry Report',
        description: 'Subscriptions, trials, and grace windows approaching expiry',
        route: '/reports/subscriptions/near-expiry',
        icon: 'event_upcoming',
        permissions: [APP_PERMISSIONS.reports.subscriptions.nearExpiry.view]
      },
      {
        label: 'Trial Ending Report',
        description: 'Trial conversions and urgent trial-ending follow-up',
        route: '/reports/subscriptions/trial-ending',
        icon: 'hourglass_top',
        permissions: [APP_PERMISSIONS.reports.subscriptions.trialEnding.view]
      },
      {
        label: 'Renewal Due Report',
        description: 'Upcoming renewals and payment-due renewal follow-up',
        route: '/reports/subscriptions/renewal-due',
        icon: 'autorenew',
        permissions: [APP_PERMISSIONS.reports.subscriptions.renewalDue.view]
      },
      {
        label: 'AMC Expiry Report',
        description: 'AMC contracts approaching entitlement expiry',
        route: '/reports/subscriptions/amc-expiry',
        icon: 'support',
        permissions: [APP_PERMISSIONS.reports.subscriptions.amcExpiry.view]
      },
      {
        label: 'Server Cost Due Report',
        description: 'Recurring hosting and infrastructure charges coming due',
        route: '/reports/subscriptions/server-cost-due',
        icon: 'dns',
        permissions: [APP_PERMISSIONS.reports.subscriptions.serverCostDue.view]
      },
      {
        label: 'Financial Summary Report',
        description: 'Collections, receivables, and payment mix for management review',
        route: '/reports/finance/summary',
        icon: 'payments',
        permissions: [APP_PERMISSIONS.reports.finance.summary.view]
      },
      {
        label: 'Collections Report',
        description: 'Payment activity by date, mode, and status',
        route: '/reports/finance/collections',
        icon: 'account_balance_wallet',
        permissions: [APP_PERMISSIONS.reports.finance.collections.view]
      },
      {
        label: 'Receivables Aging Report',
        description: 'Outstanding balances by aging bucket and risk',
        route: '/reports/finance/receivables-aging',
        icon: 'stacked_bar_chart',
        permissions: [APP_PERMISSIONS.reports.finance.receivablesAging.view]
      },
      {
        label: 'Support Charge Pending Report',
        description: 'Chargeable support tickets waiting for collection',
        route: '/reports/finance/support-charge-pending',
        icon: 'pending_actions',
        permissions: [APP_PERMISSIONS.reports.finance.supportChargePending.view]
      },
      {
        label: 'Tenant List Report',
        description: 'Tenant master, lifecycle, and outstanding exposure review',
        route: '/reports/tenants/list',
        icon: 'domain',
        permissions: [APP_PERMISSIONS.reports.tenants.list.view]
      },
      {
        label: 'Audit Log Report',
        description: 'User actions, entity changes, and traceable operational history',
        route: '/reports/system/audit-log',
        icon: 'history',
        permissions: [APP_PERMISSIONS.reports.system.auditLog.view]
      }
    ]
  },
  {
    key: 'help',
    label: 'Help',
    items: [
      {
        label: 'Documentation',
        description: 'Training, workflows, and quick references',
        route: '/documentation',
        icon: 'menu_book'
      }
    ]
  }
];
