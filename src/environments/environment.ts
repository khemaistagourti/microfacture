// Configuration de PRODUCTION (build Play Store).
// Les valeurs REPLACE_* sont remplacées par le workflow GitHub Actions (voir README).
export const environment = {
  production: true,
  serviceWorker: false,
  billingMock: false,
  revenueCatAndroidKey: 'REPLACE_REVENUECAT_ANDROID_KEY',
  entitlementId: 'pro',
  freeDocuments: 3,
  supportEmail: 'REPLACE_SUPPORT_EMAIL',
  privacyPolicyUrl: 'REPLACE_PRIVACY_POLICY_URL',
  termsUrl: 'https://www.google.com/intl/fr/policies/terms/',
};
