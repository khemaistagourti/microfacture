import { Injectable, computed, inject, signal } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { environment } from '../../environments/environment';
import { DataStore } from './store';

export interface PricePackage {
  id: string;
  title: string;
  price: string;
  period: string;
  badge?: string;
  native?: unknown;
}

const MOCK_KEY = 'mf.mockpro';
const MOCK_PACKAGES: PricePackage[] = [
  { id: 'annual', title: 'Annuel', price: '39,99 €', period: 'par an', badge: '−33 % vs mensuel' },
  { id: 'monthly', title: 'Mensuel', price: '4,99 €', period: 'par mois' },
];

/**
 * Abonnement Pro via RevenueCat (Google Play Billing).
 * - Sur Android : RevenueCat, clé publique SDK injectée au build.
 * - En développement / démo web : achats simulés (environment.billingMock).
 * Aucune donnée personnelle n'est envoyée : RevenueCat n'utilise qu'un identifiant anonyme.
 */
@Injectable({ providedIn: 'root' })
export class BillingService {
  readonly isPro = signal(false);
  readonly packages = signal<PricePackage[]>([]);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly available = signal(false);
  /** Version web : pas d'achat intégré pour l'instant (l'abonnement passe par Google Play). */
  readonly webOnly = signal(false);

  readonly freeLimit = environment.freeDocuments;

  private readonly store = inject(DataStore);

  readonly freeLeft = computed(() => Math.max(0, this.freeLimit - this.store.issuedCount()));
  readonly canIssue = computed(() => this.isPro() || this.freeLeft() > 0);

  private get native(): boolean {
    return Capacitor.isNativePlatform();
  }

  async init(): Promise<void> {
    if (environment.billingMock) {
      this.packages.set(MOCK_PACKAGES);
      this.available.set(true);
      try {
        const { value } = await Preferences.get({ key: MOCK_KEY });
        this.isPro.set(value === '1');
      } catch {
        /* ignore */
      }
      return;
    }
    if (!this.native) {
      this.webOnly.set(true); // production web : pas d'achat possible
      return;
    }
    const key = environment.revenueCatAndroidKey;
    if (!key || key.startsWith('REPLACE_')) {
      this.error.set('Les achats ne sont pas configurés dans cette version.');
      return;
    }
    try {
      const { Purchases } = await import('@revenuecat/purchases-capacitor');
      await Purchases.configure({ apiKey: key });
      await Purchases.addCustomerInfoUpdateListener((info) => {
        this.isPro.set(!!info.entitlements.active[environment.entitlementId]);
      });
      const { customerInfo } = await Purchases.getCustomerInfo();
      this.isPro.set(!!customerInfo.entitlements.active[environment.entitlementId]);
      await this.loadOfferings();
    } catch (e) {
      this.error.set(this.message(e));
    }
  }

  private async loadOfferings(): Promise<void> {
    const { Purchases } = await import('@revenuecat/purchases-capacitor');
    const offerings = await Purchases.getOfferings();
    const pkgs = offerings.current?.availablePackages ?? [];
    this.packages.set(
      pkgs.map((p) => {
        const type = String(p.packageType);
        const annual = type === 'ANNUAL';
        return {
          id: p.identifier,
          title: annual ? 'Annuel' : type === 'MONTHLY' ? 'Mensuel' : p.product.title,
          price: p.product.priceString,
          period: annual ? 'par an' : type === 'MONTHLY' ? 'par mois' : '',
          badge: annual ? 'Meilleur prix' : undefined,
          native: p,
        };
      }),
    );
    this.available.set(pkgs.length > 0);
    if (!pkgs.length) this.error.set('Aucune offre disponible pour le moment.');
  }

  async purchase(pkg: PricePackage): Promise<boolean> {
    this.error.set(null);
    this.busy.set(true);
    try {
      if (environment.billingMock) {
        this.isPro.set(true);
        await Preferences.set({ key: MOCK_KEY, value: '1' });
        return true;
      }
      const { Purchases } = await import('@revenuecat/purchases-capacitor');
      const { customerInfo } = await Purchases.purchasePackage({ aPackage: pkg.native as never });
      const pro = !!customerInfo.entitlements.active[environment.entitlementId];
      this.isPro.set(pro);
      return pro;
    } catch (e) {
      if (!this.cancelled(e)) this.error.set(this.message(e));
      return false;
    } finally {
      this.busy.set(false);
    }
  }

  async restore(): Promise<boolean> {
    this.error.set(null);
    this.busy.set(true);
    try {
      if (environment.billingMock) {
        const { value } = await Preferences.get({ key: MOCK_KEY });
        this.isPro.set(value === '1');
        return this.isPro();
      }
      const { Purchases } = await import('@revenuecat/purchases-capacitor');
      const { customerInfo } = await Purchases.restorePurchases();
      const pro = !!customerInfo.entitlements.active[environment.entitlementId];
      this.isPro.set(pro);
      if (!pro) this.error.set('Aucun abonnement actif trouvé pour ce compte Google Play.');
      return pro;
    } catch (e) {
      this.error.set(this.message(e));
      return false;
    } finally {
      this.busy.set(false);
    }
  }

  /** Démo uniquement : repasse en gratuit pour tester le paywall. */
  async resetMock(): Promise<void> {
    if (!environment.billingMock) return;
    this.isPro.set(false);
    await Preferences.remove({ key: MOCK_KEY });
  }

  private cancelled(e: unknown): boolean {
    return !!(e as { userCancelled?: boolean })?.userCancelled;
  }

  private message(e: unknown): string {
    const m = (e as { message?: string })?.message;
    return m ? `Achat impossible : ${m}` : 'Une erreur est survenue, réessayez.';
  }
}
