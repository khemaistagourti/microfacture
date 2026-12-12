import { Injectable, inject } from '@angular/core';
import { BillingService } from './billing';
import { issueProblems } from './mentions';
import { DataStore } from './store';

export type IssueCheck =
  | { ok: true }
  | { ok: false; reason: 'problems'; problems: string[] }
  | { ok: false; reason: 'paywall' };

/** Règles d'émission : champs légaux complets, puis quota gratuit / abonnement Pro. */
@Injectable({ providedIn: 'root' })
export class IssueService {
  private readonly store = inject(DataStore);
  private readonly billing = inject(BillingService);

  check(docId: string): IssueCheck {
    const doc = this.store.doc(docId);
    if (!doc) return { ok: false, reason: 'problems', problems: ['Document introuvable'] };
    const problems = issueProblems(doc, this.store.profile(), this.store.client(doc.clientId));
    if (problems.length) return { ok: false, reason: 'problems', problems };
    if (!this.billing.canIssue()) return { ok: false, reason: 'paywall' };
    return { ok: true };
  }

  issue(docId: string): boolean {
    const c = this.check(docId);
    if (!c.ok) return false;
    return this.store.issueDoc(docId) !== null;
  }
}
