// Version WEB (PWA installable) : build de production, sans achat intégré pour l'instant.
//  est remplacé par tools/inject-env.mjs (variable SUPPORT_EMAIL).
export const environment = {
  production: true,
  serviceWorker: true,
  billingMock: false,
  revenueCatAndroidKey: '',
  entitlementId: 'pro',
  freeDocuments: 3,
  supportEmail: '',
  privacyPolicyUrl: '',
  termsUrl: 'https://www.google.com/intl/fr/policies/terms/',
};
