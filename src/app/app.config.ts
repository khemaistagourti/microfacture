import { ApplicationConfig, inject, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideServiceWorker } from '@angular/service-worker';
import { Capacitor } from '@capacitor/core';
import { environment } from '../environments/environment';
import { provideRouter, withHashLocation, withInMemoryScrolling } from '@angular/router';
import { routes } from './app.routes';
import { BillingService } from './core/billing';
import { DataStore } from './core/store';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withHashLocation(), withInMemoryScrolling({ scrollPositionRestoration: 'top' })),
    // Version web installable : fonctionne hors ligne. Inutile (et désactivé) dans l'appli Android.
    provideServiceWorker('ngsw-worker.js', {
      enabled: environment.serviceWorker && !Capacitor.isNativePlatform(),
      registrationStrategy: 'registerWhenStable:15000',
    }),
    provideAppInitializer(async () => {
      const store = inject(DataStore);
      const billing = inject(BillingService);
      await store.init();
      // Ne bloque pas le démarrage : la boutique répond parfois lentement.
      void billing.init();
    }),
  ],
};
