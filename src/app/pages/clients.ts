import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { DataStore } from '../core/store';

@Component({
  selector: 'app-clients',
  imports: [RouterLink, FormsModule],
  template: `
    <header class="topbar"><h1>Clients</h1></header>
    <main class="page">
      <a class="btn primary" routerLink="/clients/new">＋ Nouveau client</a>
      @if (store.clients().length > 4) {
        <div class="field" style="margin:0">
          <input type="search" placeholder="Rechercher un client" [ngModel]="query()" (ngModelChange)="query.set($event)" aria-label="Rechercher un client" />
        </div>
      }
      @if (items().length === 0) {
        <div class="empty card">{{ store.clients().length ? 'Aucun résultat.' : 'Ajoutez votre premier client pour créer un document.' }}</div>
      } @else {
        <div class="list">
          @for (c of items(); track c.id) {
            <a class="item" [routerLink]="['/clients', c.id]">
              <div class="main">
                <div class="title">{{ c.name }}</div>
                <div class="sub">{{ c.isCompany ? 'Entreprise' : 'Particulier' }}{{ c.city ? ' · ' + c.city : '' }}</div>
              </div>
              <span class="chip">{{ count(c.id) }} doc.</span>
            </a>
          }
        </div>
      }
    </main>
  `,
})
export class ClientsPage {
  protected readonly store = inject(DataStore);
  protected readonly query = signal('');
  protected readonly items = computed(() => {
    const q = this.query().trim().toLowerCase();
    return [...this.store.clients()]
      .filter((c) => !q || c.name.toLowerCase().includes(q) || c.city.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  });
  protected count(id: string): number {
    return this.store.docs().filter((d) => d.clientId === id).length;
  }
}
