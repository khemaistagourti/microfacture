import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { isValidSiren } from '../core/calc';
import { Client, emptyClient } from '../core/models';
import { DataStore } from '../core/store';

@Component({
  selector: 'app-client-form',
  imports: [FormsModule],
  template: `
    <header class="topbar">
      <button type="button" class="back" (click)="back()">‹ Retour</button>
      <h1>{{ client.id ? 'Client' : 'Nouveau client' }}</h1>
    </header>
    <main class="page">
      <section class="card">
        <div class="field">
          <span class="lbl">Type de client</span>
          <div class="seg">
            <button type="button" [class.on]="client.isCompany" (click)="client.isCompany = true">Entreprise</button>
            <button type="button" [class.on]="!client.isCompany" (click)="client.isCompany = false">Particulier</button>
          </div>
        </div>
        <div class="field">
          <label for="name">{{ client.isCompany ? 'Raison sociale' : 'Nom et prénom' }} *</label>
          <input id="name" [(ngModel)]="client.name" autocomplete="off" />
        </div>
        @if (client.isCompany) {
          <div class="row2">
            <div class="field">
              <label for="siren">SIREN</label>
              <input id="siren" inputmode="numeric" maxlength="11" [(ngModel)]="client.siren" placeholder="9 chiffres" />
              @if (sirenError()) {
                <span class="err">SIREN invalide (9 chiffres, clé de contrôle incorrecte).</span>
              }
            </div>
            <div class="field">
              <label for="tva">N° de TVA</label>
              <input id="tva" [(ngModel)]="client.vatNumber" placeholder="FR…" autocapitalize="characters" />
            </div>
          </div>
        }
        <div class="field">
          <label for="addr">Adresse *</label>
          <input id="addr" [(ngModel)]="client.address" autocomplete="street-address" />
        </div>
        <div class="row2">
          <div class="field">
            <label for="cp">Code postal</label>
            <input id="cp" inputmode="numeric" [(ngModel)]="client.postalCode" />
          </div>
          <div class="field">
            <label for="city">Ville *</label>
            <input id="city" [(ngModel)]="client.city" />
          </div>
        </div>
        <div class="field">
          <label for="mail">E-mail</label>
          <input id="mail" type="email" inputmode="email" [(ngModel)]="client.email" />
        </div>
        <div class="field">
          <label for="tel">Téléphone</label>
          <input id="tel" type="tel" [(ngModel)]="client.phone" />
        </div>
      </section>

      @if (message()) {
        <div class="banner danger">{{ message() }}</div>
      }
      <button type="button" class="btn primary block" (click)="save()">Enregistrer</button>
      @if (client.id) {
        <button type="button" class="btn danger block" (click)="remove()">Supprimer ce client</button>
      }
    </main>
  `,
})
export class ClientFormPage {
  private readonly store = inject(DataStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected client: Client = emptyClient();
  protected readonly message = signal('');
  private readonly docId: string | null = this.route.snapshot.queryParamMap.get('docId');

  constructor() {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      const found = this.store.client(id);
      if (found) this.client = { ...found };
      else void this.router.navigateByUrl('/clients');
    }
  }

  protected sirenError(): boolean {
    const s = this.client.siren.replace(/\s/g, '');
    return s.length > 0 && !isValidSiren(s);
  }

  protected save(): void {
    if (!this.client.name.trim()) return void this.message.set('Le nom du client est obligatoire.');
    if (this.client.isCompany && this.sirenError()) return void this.message.set('Corrigez le SIREN ou laissez-le vide.');
    this.client.siren = this.client.siren.replace(/\s/g, '');
    const id = this.store.saveClient({ ...this.client, name: this.client.name.trim() });
    if (this.docId) {
      const d = this.store.doc(this.docId);
      if (d && d.status === 'brouillon') this.store.saveDoc({ ...d, clientId: id });
      void this.router.navigate(['/documents', this.docId, 'edit']);
    } else {
      void this.router.navigateByUrl('/clients');
    }
  }

  protected remove(): void {
    if (!this.store.deleteClient(this.client.id)) {
      this.message.set('Ce client est utilisé dans des documents : il ne peut pas être supprimé.');
      return;
    }
    void this.router.navigateByUrl('/clients');
  }

  protected back(): void {
    if (this.docId) void this.router.navigate(['/documents', this.docId, 'edit']);
    else void this.router.navigateByUrl('/clients');
  }
}
