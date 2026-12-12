import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BillingService } from '../core/billing';
import { eur, frDate } from '../core/calc';
import { DataStore } from '../core/store';
import { docTotals, statusInfo, typeLabel } from '../shared/helpers';

@Component({
  selector: 'app-home',
  imports: [RouterLink],
  template: `
    <header class="topbar">
      <h1>MicroFacture</h1>
      @if (billing.isPro()) {
        <span class="chip accent">Pro</span>
      }
    </header>
    <main class="page">
      @if (!store.profileComplete()) {
        <div class="banner warn">
          <strong>Complétez votre profil entreprise</strong>
          <div class="small">Nom, SIRET et adresse sont obligatoires sur chaque facture.</div>
          <a class="btn small primary" style="margin-top:10px" routerLink="/settings">Renseigner mon profil</a>
        </div>
      }

      <div class="grid2">
        <div class="stat">
          <div class="label">Encaissé en {{ store.year }}</div>
          <div class="value">{{ eur(store.stats().encaisse) }}</div>
        </div>
        <div class="stat">
          <div class="label">À encaisser</div>
          <div class="value">{{ eur(store.stats().aEncaisser) }}</div>
        </div>
      </div>

      @if (store.stats().enRetard > 0) {
        <div class="stat alert">
          <div class="label">Factures en retard</div>
          <div class="value">{{ store.stats().enRetard }} · {{ eur(store.stats().enRetardMontant) }}</div>
        </div>
      }

      <section class="card" aria-label="Plafond de chiffre d'affaires">
        <h2>Plafond micro-entreprise {{ store.year }}</h2>
        <div class="meter" [class.warn]="pct() >= 80 && pct() < 100" [class.danger]="pct() >= 100"
             role="progressbar" [attr.aria-valuenow]="pct()" aria-valuemin="0" aria-valuemax="100">
          <span [style.width.%]="pct()"></span>
        </div>
        <div class="small muted">
          {{ eur(store.stats().encaisse) }} sur {{ eur(store.profile().ceiling) }}
          ({{ pct() }} %). Reste {{ eur(remaining()) }}.
        </div>
      </section>

      @if (!billing.isPro()) {
        <section class="banner">
          @if (billing.freeLeft() > 0) {
            <strong>{{ billing.freeLeft() }} document{{ billing.freeLeft() > 1 ? 's' : '' }} gratuit{{ billing.freeLeft() > 1 ? 's' : '' }} restant{{ billing.freeLeft() > 1 ? 's' : '' }}</strong>
            <div class="small">Les brouillons sont illimités. L’émission compte dans votre quota.</div>
          } @else {
            <strong>Quota gratuit atteint</strong>
            <div class="small">Passez Pro pour émettre des devis et factures sans limite.</div>
          }
          <a class="btn small primary" style="margin-top:10px" routerLink="/paywall">Découvrir MicroFacture Pro</a>
        </section>
      }

      <div class="actions">
        <a class="btn primary" routerLink="/documents/new/facture">＋ Facture</a>
        <a class="btn" routerLink="/documents/new/devis">＋ Devis</a>
      </div>

      <section>
        <h2 style="font-size:1rem;margin:4px 0 10px">Derniers documents</h2>
        @if (recent().length === 0) {
          <div class="empty card">Aucun document pour l’instant.<br />Créez votre première facture en 1 minute.</div>
        } @else {
          <div class="list">
            @for (d of recent(); track d.id) {
              <a class="item" [routerLink]="['/documents', d.id]">
                <div class="main">
                  <div class="title">{{ d.number ?? 'Brouillon' }} · {{ clientName(d.clientId) }}</div>
                  <div class="sub">{{ label(d) }} · {{ frDate(d.issueDate) }}</div>
                </div>
                <div style="text-align:right">
                  <div class="amount">{{ eur(total(d)) }}</div>
                  <span class="chip" [class]="'chip ' + status(d).cls">{{ status(d).label }}</span>
                </div>
              </a>
            }
          </div>
        }
      </section>
    </main>
  `,
})
export class HomePage {
  protected readonly store = inject(DataStore);
  protected readonly billing = inject(BillingService);
  protected readonly eur = eur;
  protected readonly frDate = frDate;
  protected readonly status = statusInfo;
  protected readonly label = typeLabel;

  protected readonly pct = computed(() => {
    const c = this.store.profile().ceiling || 1;
    return Math.min(100, Math.round((this.store.stats().encaisse / c) * 100));
  });
  protected readonly remaining = computed(() => Math.max(0, this.store.profile().ceiling - this.store.stats().encaisse));
  protected readonly recent = computed(() =>
    [...this.store.docs()].sort((a, b) => (b.issueDate + b.id).localeCompare(a.issueDate + a.id)).slice(0, 5),
  );

  protected clientName(id: string): string {
    return this.store.client(id)?.name ?? 'Client à choisir';
  }
  protected total(d: Parameters<typeof docTotals>[0]): number {
    return docTotals(d, this.store.profile()).totalTtc;
  }
}
