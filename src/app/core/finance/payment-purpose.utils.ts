export function getPaymentPurposeLabel(paymentPurpose: string) {
  switch (paymentPurpose) {
    case 'PlanCharge':
      return 'Plan charge';
    case 'Setup':
      return 'Setup';
    case 'Amc':
      return 'AMC';
    case 'ServerCost':
      return 'Server cost';
    case 'SupportIncident':
      return 'Incident support';
    default:
      return paymentPurpose || 'Payment';
  }
}
