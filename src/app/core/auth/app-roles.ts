export const APP_ROLES = {
  superAdmin: 'SuperAdmin',
  subscriptionAdmin: 'SubscriptionAdmin',
  financeAdmin: 'FinanceAdmin',
  readOnlyAdmin: 'ReadOnlyAdmin'
} as const;

export type AppRole = (typeof APP_ROLES)[keyof typeof APP_ROLES];

export const SUBSCRIPTION_OPERATIONS_ROLES: AppRole[] = [
  APP_ROLES.superAdmin,
  APP_ROLES.subscriptionAdmin,
  APP_ROLES.readOnlyAdmin
];

export const PAYMENT_OPERATIONS_ROLES: AppRole[] = [
  APP_ROLES.superAdmin,
  APP_ROLES.subscriptionAdmin,
  APP_ROLES.financeAdmin
];

export const ALL_ADMIN_ROLES: AppRole[] = [
  APP_ROLES.superAdmin,
  APP_ROLES.subscriptionAdmin,
  APP_ROLES.financeAdmin,
  APP_ROLES.readOnlyAdmin
];
