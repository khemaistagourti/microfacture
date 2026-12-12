import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { eur, frDate } from '../core/calc';
import { DocType } from '../core/models';
import { DataStore } from '../core/store';
import { docTotals, statusInfo, typeLabel } from '../shared/helpers';

@Component({
  selector: 'app-docs',
  imports: [RouterLink, FormsModule],
  template: `
    <header class="topbar"><h1>Documents</h1></header>
    <main class="page">
      <div class="actions">
        <a class="btn primary" routerLink="/documents/new/facture">＋ Facture</a>
        <a class="btn" routerLink="/documents/new/devis">＋ Devis</a>
      </div>
      <div class="seg" role="tablist">
        @for (f of filters; track f.id) {
          <button type="button" role="tab" [class.on]="filter() === f.id" [attr.aria-selected]="filter() === f.id" (click)="filter.set(f.id)">{{ f.label }}</button>
        }
      </div>
      <div class="field" style="margin:0">
        <input type="search" placeholder="Rechercher un client ou un numéro" [ngModel]="query()" (ngModelChange)="query.set($event)" aria-label="Rechercher" />
      </div>

      @if (items().length === 0) {
        <div class="empty card">Aucun document {{ query() ? 'ne correspond à la recherche' : 'ici pour l’instant' }}.</div>
      } @else {
        <div class="list">
          @for (d of items(); track d.id) {
            <a class="item" [routerLink]="['/documents', d.id]">
              <div class="main">
                <div class="title">{{ d.number ?? 'Brouillon' }} · {{ clientName(d.clientId) }}</div>
                <div class="sub">{{ label(d) }} · {{ frDate(d.issueDate) }}</div>
              </div>
              <div style="text-align:right">
                <div class="amount">{{ eur(total(d)) }}</div>
                <span [class]="'chip ' + status(d).cls">{{ status(d).label }}</span>
              </div>
            </a>
          }
        </div>
      }
    </main>
  `,
})
export class DocsPage {
  protected readonly store = inject(DataStore);
  protected readonly eur = eur;
  protected readonly frDate = frDate;
  protected readonly status = statusInfo;
  protected readonly label = typeLabel;
  protected readonly filters: { id: 'all' | DocType; label: string }[] = [
    { id: 'all', label: 'Tous' },
    { id: 'facture', label: 'Factures' },
    { id: 'devis', label: 'Devis' },
  ];
  protected readonly filter = signal<'all' | DocType>('all');
  protected readonly query = signal('');

  protected readonly items = computed(() => {
    const q = this.query().trim().toLowerCase();
    const f = this.filter();
    return [...this.store.docs()]
      .filter((d) => f === 'all' || d.type === f)
      .filter((d) => !q || (d.number ?? '').toLowerCase().includes(q) || this.clientName(d.clientId).toLowerCase().includes(q))
      .sort((a, b) => (b.issueDate + b.id).localeCompare(a.issueDate + a.id));
  });

  protected clientName(id: string): string {
    return this.store.client(id)?.name ?? 'Client à choisir';
  }
  protected total(d: Parameters<typeof docTotals>[0]): number {
    return docTotals(d, this.store.profile()).totalTtc;
  }
}
