import { Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Browser } from '@capacitor/browser';
import { environment } from '../../environments/environment';
import { BillingService } from '../core/billing';
import { supportEmail } from '../core/config';
import { isValidSiret } from '../core/calc';
import { FileService } from '../core/files';
import { Activity, DEFAULT_CEILING, Profile } from '../core/models';
import { DataStore } from '../core/store';

@Component({
  selector: 'app-settings',
  imports: [FormsModule, RouterLink],
  template: `
    <header class="topbar"><h1>Réglages</h1></header>
    <main class="page">
      <section class="card">
        <h2>Mon entreprise</h2>
        <div class="field">
          <label for="ln">Prénom et nom *</label>
          <input id="ln" [(ngModel)]="p.legalName" autocomplete="name" />
          <span class="hint">Apparaît avec la mention « Entrepreneur individuel (EI) ».</span>
        </div>
        <div class="field">
          <label for="tn">Nom commercial (facultatif)</label>
          <input id="tn" [(ngModel)]="p.tradeName" />
        </div>
        <div class="field">
          <label for="siret">SIRET * (14 chiffres)</label>
          <input id="siret" inputmode="numeric" maxlength="17" [(ngModel)]="p.siret" />
          @if (siretWarn()) {
            <span class="err">Ce SIRET semble incorrect : vérifiez-le sur votre avis de situation Insee.</span>
          }
        </div>
        <div class="field">
          <label for="ad">Adresse *</label>
          <input id="ad" [(ngModel)]="p.address" autocomplete="street-address" />
        </div>
        <div class="row2">
          <div class="field">
            <label for="cp">Code postal</label>
            <input id="cp" inputmode="numeric" [(ngModel)]="p.postalCode" />
          </div>
          <div class="field">
            <label for="ci">Ville *</label>
            <input id="ci" [(ngModel)]="p.city" />
          </div>
        </div>
        <div class="field">
          <label for="em">E-mail</label>
          <input id="em" type="email" inputmode="email" [(ngModel)]="p.email" />
        </div>
        <div class="field">
          <label for="ph">Téléphone</label>
          <input id="ph" type="tel" [(ngModel)]="p.phone" />
        </div>
      </section>

      <section class="card">
        <h2>Activité et TVA</h2>
        <div class="field">
          <label for="act">Type d’activité</label>
          <select id="act" [ngModel]="p.activity" (ngModelChange)="onActivity($event)">
            <option value="services">Prestations de services / libéral</option>
            <option value="goods">Vente de marchandises</option>
            <option value="mixed">Mixte</option>
          </select>
        </div>
        <div class="field">
          <span class="lbl">Régime de TVA</span>
          <div class="seg">
            <button type="button" [class.on]="p.vatMode === 'franchise'" (click)="p.vatMode = 'franchise'">Franchise en base</button>
            <button type="button" [class.on]="p.vatMode === 'subject'" (click)="p.vatMode = 'subject'">Soumis à la TVA</button>
          </div>
          @if (p.vatMode === 'franchise') {
            <span class="hint">Vos documents porteront « TVA non applicable, art. 293 B du CGI ».</span>
          }
        </div>
        @if (p.vatMode === 'subject') {
          <div class="field">
            <label for="vn">N° de TVA intracommunautaire *</label>
            <input id="vn" [(ngModel)]="p.vatNumber" placeholder="FR12345678901" autocapitalize="characters" />
          </div>
          <div class="field">
            <label class="lbl" style="display:flex;gap:10px;align-items:center">
              <input type="checkbox" style="width:22px;min-height:22px" [(ngModel)]="p.vatOnDebits" />
              J’ai opté pour la TVA d’après les débits
            </label>
          </div>
        }
        <div class="field">
          <label for="ce">Plafond annuel de chiffre d’affaires (€)</label>
          <input id="ce" type="number" inputmode="numeric" [(ngModel)]="p.ceiling" />
          <span class="hint">Pré-rempli avec les plafonds micro-entreprise 2026 ; vérifiez-les chaque année.</span>
        </div>
      </section>

      <section class="card">
        <h2>Facturation</h2>
        <div class="field">
          <label for="dp">Délai de paiement par défaut (jours)</label>
          <input id="dp" type="number" inputmode="numeric" min="0" max="60" [(ngModel)]="p.defaultPaymentDays" />
          <span class="hint">La loi limite le délai à 60 jours (45 jours fin de mois).</span>
        </div>
        <div class="field">
          <label for="pen">Pénalités de retard</label>
          <input id="pen" [(ngModel)]="p.latePenalties" />
        </div>
        <div class="field">
          <label for="ib">IBAN</label>
          <input id="ib" [(ngModel)]="p.iban" autocapitalize="characters" />
        </div>
        <div class="field">
          <label for="bic">BIC</label>
          <input id="bic" [(ngModel)]="p.bic" autocapitalize="characters" />
        </div>
      </section>

      @if (saved()) {
        <div class="banner" role="status">Réglages enregistrés ✓</div>
      }
      <button type="button" class="btn primary block" (click)="save()">Enregistrer</button>

      <section class="card">
        <h2>Abonnement</h2>
        @if (billing.isPro()) {
          <p style="margin:0 0 10px"><span class="chip accent">Pro</span> Documents illimités.</p>
          <button type="button" class="btn block" (click)="manage()">Gérer mon abonnement</button>
        } @else if (billing.webOnly()) {
          <p class="muted" style="margin:0">{{ billing.freeLeft() }} document(s) gratuit(s) restant(s). L’abonnement Pro arrive bientôt.</p>
        } @else {
          <p class="muted" style="margin:0 0 10px">{{ billing.freeLeft() }} document(s) gratuit(s) restant(s).</p>
          <a class="btn primary block" routerLink="/paywall">Passer Pro</a>
          <button type="button" class="btn link block" (click)="restore()">Restaurer mes achats</button>
        }
        @if (isMock) {
          <button type="button" class="btn small block" style="margin-top:10px" (click)="billing.resetMock()">[Démo] Repasser en gratuit</button>
        }
      </section>

      <section class="card">
        <h2>Mes données</h2>
        <p class="small muted" style="margin-top:0">Tout est stocké sur ce téléphone. Exportez une sauvegarde régulièrement (désinstaller l’appli efface les données).</p>
        <div class="actions">
          <button type="button" class="btn" (click)="exportBackup()">Exporter une sauvegarde</button>
          <button type="button" class="btn" (click)="fileInput().nativeElement.click()">Importer</button>
        </div>
        <input #file type="file" accept="application/json,.json" hidden (change)="onFile($event)" />
        @if (pendingImport()) {
          <div class="banner warn" style="margin-top:10px" role="alertdialog">
            <strong>Remplacer toutes les données actuelles ?</strong>
            <div class="actions" style="margin-top:10px">
              <button type="button" class="btn danger" (click)="confirmImport()">Remplacer</button>
              <button type="button" class="btn" (click)="pendingImport.set(null)">Annuler</button>
            </div>
          </div>
        }
        @if (dataMsg()) {
          <div class="banner" style="margin-top:10px" role="status">{{ dataMsg() }}</div>
        }
      </section>

      <section class="card">
        <h2>À propos</h2>
        <div class="actions">
          <a class="btn" routerLink="/privacy">Confidentialité</a>
          @if (email) {
            <button type="button" class="btn" (click)="contact()">Nous écrire</button>
          }
        </div>
        <p class="legal" style="margin-bottom:0">
          MicroFacture génère des documents conformes aux mentions usuelles du droit français (service-public.gouv.fr)
          mais ne remplace pas l’avis d’un expert-comptable. La facturation électronique via plateforme agréée n’est pas encore prise en charge.
        </p>
      </section>
    </main>
  `,
})
export class SettingsPage {
  private readonly store = inject(DataStore);
  private readonly files = inject(FileService);
  private readonly router = inject(Router);
  protected readonly billing = inject(BillingService);
  protected readonly isMock = environment.billingMock;
  protected readonly email = supportEmail;

  protected p: Profile = { ...this.store.profile() };
  protected readonly saved = signal(false);
  protected readonly dataMsg = signal('');
  protected readonly pendingImport = signal<string | null>(null);
  protected readonly fileInput = viewChild.required<ElementRef<HTMLInputElement>>('file');

  protected siretWarn(): boolean {
    const s = this.p.siret.replace(/\s/g, '');
    return s.length === 14 && !isValidSiret(s);
  }

  protected onActivity(a: Activity): void {
    if (this.p.ceiling === DEFAULT_CEILING[this.p.activity]) this.p.ceiling = DEFAULT_CEILING[a];
    this.p.activity = a;
  }

  protected save(): void {
    this.p.siret = this.p.siret.replace(/\s/g, '');
    this.store.saveProfile(this.p);
    this.saved.set(true);
    setTimeout(() => this.saved.set(false), 2500);
  }

  protected async restore(): Promise<void> {
    await this.billing.restore();
  }

  protected manage(): void {
    void Browser.open({ url: 'https://play.google.com/store/account/subscriptions' });
  }

  protected contact(): void {
    window.location.href = `mailto:${supportEmail}?subject=MicroFacture`;
  }

  protected async exportBackup(): Promise<void> {
    const blob = new Blob([JSON.stringify(this.store.exportBackup(), null, 2)], { type: 'application/json' });
    const stamp = new Date().toISOString().slice(0, 10);
    try {
      await this.files.deliver(blob, `MicroFacture-sauvegarde-${stamp}.json`, 'Enregistrer la sauvegarde');
      this.dataMsg.set('Sauvegarde exportée ✓');
    } catch {
      this.dataMsg.set('Export annulé.');
    }
  }

  protected async onFile(ev: Event): Promise<void> {
    const input = ev.target as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    this.pendingImport.set(await f.text());
  }

  protected confirmImport(): void {
    const raw = this.pendingImport();
    this.pendingImport.set(null);
    if (!raw) return;
    const res = this.store.importBackup(raw);
    if (res.ok) {
      this.p = { ...this.store.profile() };
      this.dataMsg.set('Sauvegarde restaurée ✓');
    } else {
      this.dataMsg.set(res.error);
    }
  }

  protected goPaywall(): void {
    void this.router.navigateByUrl('/paywall');
  }
}
