import { Injectable, computed, effect, signal } from '@angular/core';
import { Preferences } from '@capacitor/preferences';
import { addDays, computeTotals, isOverdue, nextNumber, todayIso } from './calc';
import {
  BackupFile,
  Client,
  Doc,
  DocLine,
  DocType,
  Profile,
  emptyProfile,
  newId,
} from './models';

const KEY = 'mf.data.v1';

/** Données 100 % locales (aucun serveur) : profil, clients, documents. */
@Injectable({ providedIn: 'root' })
export class DataStore {
  readonly profile = signal<Profile>(emptyProfile());
  readonly clients = signal<Client[]>([]);
  readonly docs = signal<Doc[]>([]);
  readonly ready = signal(false);

  readonly profileComplete = computed(() => {
    const p = this.profile();
    return !!(p.legalName.trim() && p.siret.replace(/\s/g, '').length === 14 && p.address.trim() && p.city.trim());
  });

  /** Nombre de documents émis (les brouillons sont gratuits et illimités). */
  readonly issuedCount = computed(() => this.docs().filter((d) => d.status !== 'brouillon').length);

  readonly year = new Date().getFullYear();

  readonly stats = computed(() => {
    const y = String(this.year);
    const docs = this.docs();
    const vatMode = this.profile().vatMode;
    const ht = (d: Doc) => computeTotals(d.lines, vatMode).totalHt;
    const paid = docs.filter((d) => d.type === 'facture' && d.status === 'paye' && (d.paidDate ?? '').startsWith(y));
    const pending = docs.filter((d) => d.type === 'facture' && d.status === 'emis');
    const overdue = pending.filter((d) => isOverdue(d));
    const sum = (list: Doc[]) => Math.round(list.reduce((s, d) => s + ht(d), 0) * 100) / 100;
    return {
      encaisse: sum(paid),
      aEncaisser: sum(pending),
      enRetard: overdue.length,
      enRetardMontant: sum(overdue),
    };
  });

  constructor() {
    effect(() => {
      const snapshot = JSON.stringify({
        profile: this.profile(),
        clients: this.clients(),
        docs: this.docs(),
      });
      if (!this.ready()) return;
      void Preferences.set({ key: KEY, value: snapshot }).catch(() => undefined);
    });
  }

  async init(): Promise<void> {
    try {
      const { value } = await Preferences.get({ key: KEY });
      if (value) {
        const data = JSON.parse(value) as { profile?: Profile; clients?: Client[]; docs?: Doc[] };
        this.profile.set({ ...emptyProfile(), ...(data.profile ?? {}) });
        this.clients.set(data.clients ?? []);
        this.docs.set(data.docs ?? []);
      }
    } catch {
      // Données illisibles : on repart de zéro plutôt que de bloquer l'appli.
    }
    this.ready.set(true);
  }

  // ---- Profil ----
  saveProfile(p: Profile): void {
    this.profile.set({ ...p });
  }

  // ---- Clients ----
  client(id: string): Client | undefined {
    return this.clients().find((c) => c.id === id);
  }

  saveClient(c: Client): string {
    if (!c.id) {
      const created = { ...c, id: newId() };
      this.clients.update((list) => [...list, created]);
      return created.id;
    }
    this.clients.update((list) => list.map((x) => (x.id === c.id ? { ...c } : x)));
    return c.id;
  }

  clientHasDocs(id: string): boolean {
    return this.docs().some((d) => d.clientId === id);
  }

  deleteClient(id: string): boolean {
    if (this.clientHasDocs(id)) return false;
    this.clients.update((list) => list.filter((c) => c.id !== id));
    return true;
  }

  // ---- Documents ----
  doc(id: string): Doc | undefined {
    return this.docs().find((d) => d.id === id);
  }

  blankDoc(type: DocType): Doc {
    const p = this.profile();
    const today = todayIso();
    const line = (): DocLine => ({
      id: newId(),
      description: '',
      quantity: 1,
      unit: '',
      unitPriceHt: 0,
      vatRate: p.vatMode === 'franchise' ? 0 : 20,
    });
    return {
      id: '',
      type,
      number: null,
      status: 'brouillon',
      issueDate: today,
      serviceDate: today,
      dueDate: addDays(today, type === 'facture' ? p.defaultPaymentDays : 30),
      paidDate: null,
      clientId: '',
      lines: [line()],
      operation: p.activity,
      paymentMethod: 'Virement bancaire',
      purchaseOrder: '',
      deliveryAddress: '',
      notes: '',
      sourceQuoteId: null,
      sellerSnapshot: null,
      clientSnapshot: null,
    };
  }

  saveDoc(d: Doc): string {
    if (!d.id) {
      const created = { ...d, id: newId() };
      this.docs.update((list) => [...list, created]);
      return created.id;
    }
    this.docs.update((list) => list.map((x) => (x.id === d.id ? { ...d } : x)));
    return d.id;
  }

  /** Émet un document : attribue le numéro et fige vendeur + client. Irréversible. */
  issueDoc(id: string): Doc | null {
    const d = this.doc(id);
    if (!d || d.status !== 'brouillon') return null;
    const client = this.client(d.clientId);
    if (!client) return null;
    const issueYear = Number(d.issueDate.slice(0, 4)) || this.year;
    const issued: Doc = {
      ...d,
      number: nextNumber(d.type, issueYear, this.docs()),
      status: 'emis',
      sellerSnapshot: { ...this.profile() },
      clientSnapshot: { ...client },
    };
    this.saveDoc(issued);
    return issued;
  }

  setStatus(id: string, status: Doc['status'], paidDate: string | null = null): void {
    const d = this.doc(id);
    if (!d) return;
    this.saveDoc({ ...d, status, paidDate: status === 'paye' ? (paidDate ?? todayIso()) : null });
  }

  deleteDraft(id: string): boolean {
    const d = this.doc(id);
    if (!d || d.status !== 'brouillon') return false;
    this.docs.update((list) => list.filter((x) => x.id !== id));
    return true;
  }

  /** Crée une facture brouillon à partir d'un devis accepté. */
  quoteToInvoice(quoteId: string): string | null {
    const q = this.doc(quoteId);
    if (!q || q.type !== 'devis') return null;
    const base = this.blankDoc('facture');
    return this.saveDoc({
      ...base,
      clientId: q.clientId,
      lines: q.lines.map((l) => ({ ...l, id: newId() })),
      operation: q.operation,
      purchaseOrder: q.purchaseOrder,
      deliveryAddress: q.deliveryAddress,
      notes: q.notes,
      sourceQuoteId: q.id,
    });
  }

  duplicate(id: string): string | null {
    const d = this.doc(id);
    if (!d) return null;
    const base = this.blankDoc(d.type);
    return this.saveDoc({
      ...base,
      clientId: d.clientId,
      lines: d.lines.map((l) => ({ ...l, id: newId() })),
      operation: d.operation,
      paymentMethod: d.paymentMethod,
      purchaseOrder: d.purchaseOrder,
      deliveryAddress: d.deliveryAddress,
      notes: d.notes,
    });
  }

  // ---- Sauvegarde / restauration ----
  exportBackup(): BackupFile {
    return {
      app: 'microfacture',
      version: 1,
      exportedAt: new Date().toISOString(),
      profile: this.profile(),
      clients: this.clients(),
      docs: this.docs(),
    };
  }

  importBackup(raw: string): { ok: true } | { ok: false; error: string } {
    try {
      const data = JSON.parse(raw) as Partial<BackupFile>;
      if (data.app !== 'microfacture' || data.version !== 1 || !data.profile || !Array.isArray(data.clients) || !Array.isArray(data.docs)) {
        return { ok: false, error: 'Ce fichier n’est pas une sauvegarde MicroFacture valide.' };
      }
      this.profile.set({ ...emptyProfile(), ...data.profile });
      this.clients.set(data.clients);
      this.docs.set(data.docs);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Fichier illisible.' };
    }
  }
}
