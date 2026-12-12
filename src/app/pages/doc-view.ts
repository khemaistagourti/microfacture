import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { eur, frDate, lineTotalHt, todayIso } from '../core/calc';
import { IssueService } from '../core/issue';
import { legalMentions, operationLabel } from '../core/mentions';
import { Client, Doc, DocLine } from '../core/models';
import { PdfService } from '../core/pdf';
import { DataStore } from '../core/store';
import { docTotals, statusInfo, typeLabel } from '../shared/helpers';

@Component({
  selector: 'app-doc-view',
  imports: [RouterLink, FormsModule],
  template: `
    <header class="topbar">
      <a class="back" routerLink="/documents" style="text-decoration:none">‹ Documents</a>
      <h1>{{ doc()?.number ?? 'Brouillon' }}</h1>
    </header>
    @if (doc(); as d) {
      <main class="page">
        <section class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
            <strong>{{ label(d) }}</strong>
            <span [class]="'chip ' + status(d).cls">{{ status(d).label }}</span>
          </div>
          <div style="font-weight:650">{{ client()?.name ?? 'Client à choisir' }}</div>
          @if (client(); as c) {
            <div class="small muted">{{ c.address }}, {{ c.postalCode }} {{ c.city }}</div>
          }
          <dl class="kv" style="margin:12px 0 0">
            <dt>Émission</dt><dd>{{ frDate(d.issueDate) }}</dd>
            @if (d.type === 'facture') {
              <dt>Prestation</dt><dd>{{ frDate(d.serviceDate) }}</dd>
              <dt>Échéance</dt><dd>{{ frDate(d.dueDate) }}</dd>
            } @else {
              <dt>Valable jusqu’au</dt><dd>{{ frDate(d.dueDate) }}</dd>
            }
            @if (d.paidDate) {
              <dt>Payée le</dt><dd>{{ frDate(d.paidDate) }}</dd>
            }
            <dt>Opération</dt><dd>{{ operation(d) }}</dd>
          </dl>
        </section>

        <section class="card">
          <h2>Détail</h2>
          @for (l of d.lines; track l.id) {
            <div style="display:flex;justify-content:space-between;gap:12px;padding:6px 0;border-bottom:1px solid var(--line)">
              <div>
                <div>{{ l.description || '—' }}</div>
                <div class="small muted">{{ l.quantity }}{{ l.unit ? ' ' + l.unit : '' }} × {{ eur(l.unitPriceHt) }}{{ vatMode() === 'subject' ? ' · TVA ' + l.vatRate + ' %' : '' }}</div>
              </div>
              <div style="font-weight:650;white-space:nowrap">{{ eur(lineHt(l)) }}</div>
            </div>
          }
          <div class="totals" style="margin-top:12px">
            <div><span>Total HT</span><span>{{ eur(totals().totalHt) }}</span></div>
            @if (vatMode() === 'subject') {
              @for (g of totals().vat; track g.rate) {
                <div class="muted"><span>TVA {{ g.rate }} %</span><span>{{ eur(g.amount) }}</span></div>
              }
            }
            <div class="grand"><span>{{ vatMode() === 'subject' ? 'Total TTC' : 'Net à payer' }}</span><span>{{ eur(totals().totalTtc) }}</span></div>
          </div>
        </section>

        @if (mentions().length) {
          <section class="card">
            <h2>Mentions légales</h2>
            @for (m of mentions(); track m) {
              <p class="legal" style="margin:0 0 4px">{{ m }}</p>
            }
          </section>
        }

        @if (error()) {
          <div class="banner danger" role="alert">{{ error() }}</div>
        }
        @if (problems().length) {
          <div class="banner danger" role="alert">
            <strong>Avant d’émettre, il manque :</strong>
            <ul>@for (p of problems(); track p) { <li>{{ p }}</li> }</ul>
          </div>
        }

        @if (paying()) {
          <section class="card">
            <h2>Date de paiement</h2>
            <div class="field"><input type="date" [(ngModel)]="payDate" aria-label="Date de paiement" /></div>
            <div class="actions">
              <button type="button" class="btn primary" (click)="confirmPaid()">Valider</button>
              <button type="button" class="btn" (click)="paying.set(false)">Annuler</button>
            </div>
          </section>
        } @else if (deleting()) {
          <div class="banner danger">
            <strong>Supprimer ce brouillon ?</strong>
            <div class="actions" style="margin-top:10px">
              <button type="button" class="btn danger" (click)="remove()">Supprimer</button>
              <button type="button" class="btn" (click)="deleting.set(false)">Annuler</button>
            </div>
          </div>
        } @else {
          <div class="actions">
            @if (d.status === 'brouillon') {
              <a class="btn" [routerLink]="['/documents', d.id, 'edit']">Modifier</a>
              <button type="button" class="btn primary" (click)="issue()">Émettre…</button>
              <button type="button" class="btn danger" (click)="deleting.set(true)">Supprimer</button>
            } @else {
              <button type="button" class="btn primary" [disabled]="busy()" (click)="pdf()">{{ busy() ? 'Création du PDF…' : 'PDF · Partager' }}</button>
              @if (d.type === 'facture' && d.status === 'emis') {
                <button type="button" class="btn" (click)="startPaid()">Marquer payée</button>
              }
              @if (d.type === 'facture' && d.status === 'paye') {
                <button type="button" class="btn" (click)="unpay()">Annuler le paiement</button>
              }
              @if (d.type === 'devis' && d.status === 'emis') {
                <button type="button" class="btn" (click)="setQuote('accepte')">Accepté</button>
                <button type="button" class="btn" (click)="setQuote('refuse')">Refusé</button>
              }
              @if (d.type === 'devis' && d.status === 'accepte') {
                <button type="button" class="btn" (click)="toInvoice()">Créer la facture</button>
              }
              @if (d.type === 'devis' && d.status !== 'emis') {
                <button type="button" class="btn small" (click)="setQuote('emis')">Remettre « envoyé »</button>
              }
              <button type="button" class="btn" (click)="duplicate()">Dupliquer</button>
            }
          </div>
        }
      </main>
    } @else {
      <main class="page"><div class="empty card">Document introuvable.</div></main>
    }
  `,
})
export class DocViewPage {
  private readonly store = inject(DataStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly issueSvc = inject(IssueService);
  private readonly pdfSvc = inject(PdfService);

  // Signal (et non snapshot) : Angular réutilise le composant quand seul l'identifiant change.
  private readonly idSig = toSignal(this.route.paramMap.pipe(map((p) => p.get('id') ?? '')), {
    initialValue: this.route.snapshot.paramMap.get('id') ?? '',
  });
  protected readonly doc = computed<Doc | undefined>(() => this.store.docs().find((d) => d.id === this.idSig()));
  protected readonly client = computed<Client | undefined>(() => {
    const d = this.doc();
    return d ? (d.clientSnapshot ?? this.store.client(d.clientId)) : undefined;
  });
  protected readonly totals = computed(() => {
    const d = this.doc();
    return docTotals(d ?? this.store.blankDoc('facture'), this.store.profile());
  });
  protected readonly mentions = computed(() => {
    const d = this.doc();
    return d && d.sellerSnapshot && d.clientSnapshot ? legalMentions(d, d.sellerSnapshot, d.clientSnapshot) : [];
  });

  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly problems = signal<string[]>([]);
  protected readonly paying = signal(false);
  protected readonly deleting = signal(false);
  protected payDate = todayIso();

  protected readonly eur = eur;
  protected readonly frDate = frDate;
  protected readonly status = statusInfo;
  protected readonly label = typeLabel;

  protected vatMode() {
    return (this.doc()?.sellerSnapshot ?? this.store.profile()).vatMode;
  }
  protected operation(d: Doc): string {
    return operationLabel(d.operation);
  }
  protected lineHt(l: DocLine): number {
    return lineTotalHt(l);
  }

  protected async pdf(): Promise<void> {
    const d = this.doc();
    if (!d) return;
    this.error.set('');
    this.busy.set(true);
    try {
      await this.pdfSvc.export(d);
    } catch (e) {
      const m = (e as { message?: string })?.message ?? '';
      if (!/cancel/i.test(m)) this.error.set('Impossible de créer le PDF. Réessayez.');
    } finally {
      this.busy.set(false);
    }
  }

  protected issue(): void {
    const res = this.issueSvc.check(this.idSig());
    if (res.ok) {
      // Confirmation dans l'éditeur pour avoir un écran unique et clair.
      void this.router.navigate(['/documents', this.idSig(), 'edit'], { queryParams: { issue: 1 } });
    } else if (res.reason === 'paywall') {
      void this.router.navigateByUrl('/paywall');
    } else {
      this.problems.set(res.problems);
    }
  }

  protected startPaid(): void {
    this.payDate = todayIso();
    this.paying.set(true);
  }
  protected confirmPaid(): void {
    this.store.setStatus(this.idSig(), 'paye', this.payDate || todayIso());
    this.paying.set(false);
  }
  protected unpay(): void {
    this.store.setStatus(this.idSig(), 'emis');
  }
  protected setQuote(s: 'accepte' | 'refuse' | 'emis'): void {
    this.store.setStatus(this.idSig(), s);
  }
  protected toInvoice(): void {
    const id = this.store.quoteToInvoice(this.idSig());
    if (id) void this.router.navigate(['/documents', id, 'edit']);
  }
  protected duplicate(): void {
    const id = this.store.duplicate(this.idSig());
    if (id) void this.router.navigate(['/documents', id, 'edit']);
  }
  protected remove(): void {
    this.store.deleteDraft(this.idSig());
    void this.router.navigateByUrl('/documents');
  }
}
