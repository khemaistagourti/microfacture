import { Location } from '@angular/common';
import { Component, effect, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Browser } from '@capacitor/browser';
import { environment } from '../../environments/environment';
import { BillingService, PricePackage } from '../core/billing';
import { supportEmail } from '../core/config';

@Component({
  selector: 'app-paywall',
  imports: [RouterLink],
  template: `
    <header class="topbar">
      <button type="button" class="back" (click)="close()">✕ Fermer</button>
      <h1>MicroFacture Pro</h1>
    </header>
    <main class="page">
      @if (billing.isPro()) {
        <section class="card">
          <h2>Vous êtes Pro ✓</h2>
          <p class="muted" style="margin:0">Merci ! Vos documents sont illimités.</p>
        </section>
      } @else if (billing.webOnly()) {
        <section class="card">
          <h2 style="font-size:1.25rem;margin-bottom:6px">Pro arrive bientôt</h2>
          <p class="muted" style="margin:0 0 12px">{{ billing.freeLeft() === 0 ? 'Vous avez utilisé vos ' + billing.freeLimit + ' documents gratuits. ' : 'Il vous reste ' + billing.freeLeft() + ' document(s) gratuit(s). ' }}L’abonnement Pro (documents illimités) sera disponible d’abord dans l’application Android, puis sur le web.</p>
          <ul class="checks">
            <li>Devis et factures <strong>illimités</strong></li>
            <li>PDF professionnel avec toutes les mentions légales françaises</li>
            <li>Suivi des paiements, des retards et du plafond micro-entreprise</li>
          </ul>
        </section>
        @if (email) {
          <a class="btn primary block" [href]="'mailto:' + email + '?subject=MicroFacture Pro : me prévenir'">Être prévenu de la sortie</a>
        }
        <p class="legal">Vos brouillons et documents déjà émis restent disponibles et exportables en PDF.</p>
      } @else {
        <section class="card">
          <h2 style="font-size:1.25rem;margin-bottom:6px">Facturez sans limite</h2>
          <p class="muted" style="margin:0 0 12px">{{ billing.freeLeft() === 0 ? 'Vous avez utilisé vos ' + billing.freeLimit + ' documents gratuits.' : 'Il vous reste ' + billing.freeLeft() + ' document(s) gratuit(s) ; les brouillons sont illimités.' }}</p>
          <ul class="checks">
            <li>Devis et factures <strong>illimités</strong></li>
            <li>PDF professionnel avec toutes les mentions légales françaises</li>
            <li>Numérotation continue, suivi des paiements et des retards</li>
            <li>Suivi du plafond de chiffre d’affaires micro-entreprise</li>
            <li>Sauvegarde et restauration de vos données</li>
          </ul>
        </section>

        <div class="list" role="radiogroup" aria-label="Choisir une formule">
          @for (p of billing.packages(); track p.id) {
            <button type="button" class="price" role="radio" [attr.aria-checked]="selected()?.id === p.id" [class.on]="selected()?.id === p.id" (click)="selected.set(p)">
              <div>
                <div class="pt">{{ p.title }}</div>
                @if (p.badge) {
                  <span class="chip accent">{{ p.badge }}</span>
                }
              </div>
              <div class="pp">{{ p.price }}<small>{{ p.period }}</small></div>
            </button>
          }
        </div>

        @if (billing.error()) {
          <div class="banner danger" role="alert">{{ billing.error() }}</div>
        }
        @if (billing.packages().length === 0 && !billing.error()) {
          <div class="banner">Chargement des offres…</div>
        }

        <button type="button" class="btn primary block" [disabled]="!selected() || billing.busy()" (click)="buy()">
          {{ billing.busy() ? 'Patientez…' : 'S’abonner' }}
        </button>
        <button type="button" class="btn link block" [disabled]="billing.busy()" (click)="restore()">Restaurer mes achats</button>

        <p class="legal">
          L’abonnement est débité sur votre compte Google Play à la confirmation de l’achat et se renouvelle automatiquement,
          au même prix, sauf annulation au moins 24 h avant la fin de la période en cours. Vous pouvez le gérer ou le résilier
          à tout moment dans Google Play › Paiements et abonnements › Abonnements.
        </p>
        <p class="legal">
          <a routerLink="/privacy">Politique de confidentialité</a> ·
          <a href="#" (click)="openTerms($event)">Conditions d’utilisation</a>
        </p>
      }
    </main>
  `,
})
export class PaywallPage {
  protected readonly billing = inject(BillingService);
  private readonly location = inject(Location);
  private readonly router = inject(Router);
  protected readonly selected = signal<PricePackage | null>(null);
  protected readonly email = supportEmail;

  constructor() {
    effect(() => {
      const list = this.billing.packages();
      if (!this.selected() && list.length) this.selected.set(list[0]);
    });
  }

  protected async buy(): Promise<void> {
    const p = this.selected();
    if (!p) return;
    if (await this.billing.purchase(p)) this.close();
  }
  protected async restore(): Promise<void> {
    if (await this.billing.restore()) this.close();
  }
  protected close(): void {
    if (window.history.length > 1) this.location.back();
    else void this.router.navigateByUrl('/');
  }
  protected openTerms(e: Event): void {
    e.preventDefault();
    void Browser.open({ url: environment.termsUrl });
  }
}
