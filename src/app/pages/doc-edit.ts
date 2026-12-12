import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { addDays, eur, lineTotalHt } from '../core/calc';
import { Doc, DocLine, DocType, newId } from '../core/models';
import { IssueService } from '../core/issue';
import { DataStore } from '../core/store';
import { docTotals } from '../shared/helpers';

@Component({
  selector: 'app-doc-edit',
  imports: [FormsModule, RouterLink],
  template: `
    <header class="topbar">
      <button type="button" class="back" (click)="cancel()">‹ Retour</button>
      <h1>{{ doc.type === 'facture' ? 'Facture' : 'Devis' }} — brouillon</h1>
    </header>
    <main class="page">
      @if (!store.profileComplete()) {
        <div class="banner warn">
          Profil entreprise incomplet : vous pouvez préparer ce brouillon, mais il faudra le compléter pour émettre.
          <a routerLink="/settings">Ouvrir les réglages</a>
        </div>
      }

      <section class="card">
        <h2>Client</h2>
        <div class="field">
          <select [(ngModel)]="doc.clientId" aria-label="Client">
            <option value="">— Choisir un client —</option>
            @for (c of store.clients(); track c.id) {
              <option [value]="c.id">{{ c.name }}</option>
            }
          </select>
        </div>
        <button type="button" class="btn small" (click)="newClient()">＋ Nouveau client</button>
      </section>

      <section class="card">
        <h2>Dates</h2>
        <div class="row2">
          <div class="field">
            <label for="issue">Date d’émission</label>
            <input id="issue" type="date" [(ngModel)]="doc.issueDate" />
          </div>
          @if (doc.type === 'facture') {
            <div class="field">
              <label for="svc">Date de la prestation</label>
              <input id="svc" type="date" [(ngModel)]="doc.serviceDate" />
            </div>
          }
        </div>
        <div class="row2">
          <div class="field">
            <label for="due">{{ doc.type === 'facture' ? 'Échéance de paiement' : 'Valable jusqu’au' }}</label>
            <input id="due" type="date" [(ngModel)]="doc.dueDate" />
          </div>
          <div class="field">
            <label for="delay">Délai rapide</label>
            <select id="delay" (change)="setDelay($any($event.target).value)">
              <option value="">—</option>
              <option value="0">À réception</option>
              <option value="15">15 jours</option>
              <option value="30">30 jours</option>
              <option value="45">45 jours</option>
              <option value="60">60 jours</option>
            </select>
          </div>
        </div>
      </section>

      <section class="card">
        <h2>Lignes</h2>
        @for (l of doc.lines; track l.id; let i = $index) {
          <div class="line">
            <div class="head">
              <span>Ligne {{ i + 1 }}</span>
              @if (doc.lines.length > 1) {
                <button type="button" class="btn link small" (click)="removeLine(i)">Retirer</button>
              }
            </div>
            <div class="field">
              <textarea rows="2" placeholder="Description de la prestation ou du produit" [(ngModel)]="l.description" [attr.aria-label]="'Description ligne ' + (i + 1)"></textarea>
            </div>
            <div class="row3">
              <div class="field">
                <label>Quantité</label>
                <input type="number" inputmode="decimal" step="0.01" min="0" [(ngModel)]="l.quantity" />
              </div>
              <div class="field">
                <label>Unité</label>
                <input [(ngModel)]="l.unit" placeholder="h, jour…" />
              </div>
              <div class="field">
                <label>P.U. HT (€)</label>
                <input type="number" inputmode="decimal" step="0.01" min="0" [(ngModel)]="l.unitPriceHt" />
              </div>
            </div>
            @if (vatMode() === 'subject') {
              <div class="field">
                <label>Taux de TVA</label>
                <select [(ngModel)]="l.vatRate">
                  @for (r of vatRates; track r) {
                    <option [ngValue]="r">{{ r }} %</option>
                  }
                </select>
              </div>
            }
            <div class="small muted" style="text-align:right">Total HT : <strong>{{ eur(lineHt(l)) }}</strong></div>
          </div>
        }
        <button type="button" class="btn small" (click)="addLine()">＋ Ajouter une ligne</button>
      </section>

      <section class="card">
        <h2>Détails</h2>
        <div class="field">
          <label for="op">Nature de l’opération</label>
          <select id="op" [(ngModel)]="doc.operation">
            <option value="services">Prestation de services</option>
            <option value="goods">Livraison de biens</option>
            <option value="mixed">Biens et services</option>
          </select>
        </div>
        @if (doc.type === 'facture') {
          <div class="field">
            <label for="pm">Moyen de paiement</label>
            <input id="pm" [(ngModel)]="doc.paymentMethod" placeholder="Virement bancaire, chèque…" />
          </div>
        }
        <div class="field">
          <label for="po">N° de bon de commande (si le client en a un)</label>
          <input id="po" [(ngModel)]="doc.purchaseOrder" />
        </div>
        <div class="field">
          <label for="del">Adresse de livraison (si différente de celle du client)</label>
          <input id="del" [(ngModel)]="doc.deliveryAddress" />
        </div>
        <div class="field">
          <label for="notes">Notes (affichées sur le document)</label>
          <textarea id="notes" [(ngModel)]="doc.notes"></textarea>
        </div>
      </section>

      <section class="card">
        <h2>Total</h2>
        <div class="totals">
          <div><span>Total HT</span><span>{{ eur(totals().totalHt) }}</span></div>
          @if (vatMode() === 'subject') {
            @for (g of totals().vat; track g.rate) {
              <div class="muted"><span>TVA {{ g.rate }} %</span><span>{{ eur(g.amount) }}</span></div>
            }
          } @else {
            <div class="muted small"><span>TVA non applicable, art. 293 B du CGI</span><span></span></div>
          }
          <div class="grand"><span>{{ vatMode() === 'subject' ? 'Total TTC' : 'Net à payer' }}</span><span>{{ eur(totals().totalTtc) }}</span></div>
        </div>
      </section>

      @if (problems().length) {
        <div class="banner danger" role="alert">
          <strong>Avant d’émettre, il manque :</strong>
          <ul>
            @for (p of problems(); track p) {
              <li>{{ p }}</li>
            }
          </ul>
        </div>
      }

      @if (confirming()) {
        <div class="banner warn" role="alertdialog" aria-label="Confirmer l’émission">
          <strong>Émettre ce document ?</strong>
          <div class="small">Le numéro est attribué définitivement et le document ne pourra plus être modifié (obligation de numérotation continue).</div>
          <div class="actions" style="margin-top:10px">
            <button type="button" class="btn primary" (click)="confirmIssue()">Oui, émettre</button>
            <button type="button" class="btn" (click)="confirming.set(false)">Annuler</button>
          </div>
        </div>
      } @else {
        <div class="actions">
          <button type="button" class="btn" (click)="saveDraft()">Enregistrer le brouillon</button>
          <button type="button" class="btn primary" (click)="askIssue()">Émettre…</button>
        </div>
      }
    </main>
  `,
})
export class DocEditPage {
  protected readonly store = inject(DataStore);
  private readonly issueSvc = inject(IssueService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected doc: Doc;
  protected readonly vatRates = [0, 2.1, 5.5, 10, 20];
  protected readonly problems = signal<string[]>([]);
  protected readonly confirming = signal(false);
  protected readonly eur = eur;

  constructor() {
    const id = this.route.snapshot.paramMap.get('id');
    const found = id ? this.store.doc(id) : undefined;
    if (found && found.status === 'brouillon') {
      this.doc = structuredClone(found);
    } else if (id) {
      this.doc = this.store.blankDoc('facture');
      void this.router.navigate(['/documents', id], { replaceUrl: true });
    } else {
      const type: DocType = this.route.snapshot.paramMap.get('type') === 'devis' ? 'devis' : 'facture';
      this.doc = this.store.blankDoc(type);
    }
    if (found?.status === 'brouillon' && this.route.snapshot.queryParamMap.get('issue') === '1') {
      queueMicrotask(() => this.askIssue());
    }
  }

  protected vatMode() {
    return this.store.profile().vatMode;
  }
  protected totals() {
    return docTotals(this.doc, this.store.profile());
  }
  protected lineHt(l: DocLine): number {
    return lineTotalHt(l);
  }

  protected addLine(): void {
    this.doc.lines.push({
      id: newId(),
      description: '',
      quantity: 1,
      unit: '',
      unitPriceHt: 0,
      vatRate: this.vatMode() === 'franchise' ? 0 : 20,
    });
  }
  protected removeLine(i: number): void {
    this.doc.lines.splice(i, 1);
  }
  protected setDelay(v: string): void {
    if (v === '') return;
    this.doc.dueDate = addDays(this.doc.issueDate, Number(v));
  }

  private persist(): string {
    // Les lignes vides en fin de brouillon ne sont pas conservées.
    const lines = this.doc.lines.filter((l) => l.description.trim() || this.doc.lines.length === 1);
    const id = this.store.saveDoc({ ...this.doc, lines: lines.length ? lines : this.doc.lines });
    this.doc.id = id;
    return id;
  }

  protected saveDraft(): void {
    const id = this.persist();
    void this.router.navigate(['/documents', id]);
  }

  protected newClient(): void {
    const id = this.persist();
    void this.router.navigate(['/clients/new'], { queryParams: { docId: id } });
  }

  protected askIssue(): void {
    const id = this.persist();
    const res = this.issueSvc.check(id);
    if (res.ok) {
      this.problems.set([]);
      this.confirming.set(true);
    } else if (res.reason === 'paywall') {
      void this.router.navigateByUrl('/paywall');
    } else {
      this.problems.set(res.problems);
    }
  }

  protected confirmIssue(): void {
    const id = this.persist();
    if (this.issueSvc.issue(id)) void this.router.navigate(['/documents', id], { replaceUrl: true });
    else this.confirming.set(false);
  }

  protected cancel(): void {
    void this.router.navigateByUrl(this.doc.id ? `/documents/${this.doc.id}` : '/documents');
  }
}
