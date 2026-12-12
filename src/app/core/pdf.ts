import { Injectable, inject } from '@angular/core';
import { computeTotals, eur, frDate, lineTotalHt } from './calc';
import { Doc } from './models';
import { FileService } from './files';
import { legalMentions } from './mentions';

const M = 15; // marge
const W = 210;
const BOTTOM = 270;

@Injectable({ providedIn: 'root' })
export class PdfService {
  private readonly files = inject(FileService);

  fileName(doc: Doc): string {
    const kind = doc.type === 'facture' ? 'Facture' : 'Devis';
    return `${kind}-${(doc.number ?? 'brouillon').replace(/[^A-Za-z0-9-]/g, '')}.pdf`;
  }

  /** Génère le PDF d'un document ÉMIS (utilise les copies figées vendeur/client). */
  async build(doc: Doc): Promise<Blob> {
    const seller = doc.sellerSnapshot;
    const client = doc.clientSnapshot;
    if (!seller || !client || !doc.number) throw new Error('Le document doit être émis avant export PDF.');

    const { jsPDF } = await import('jspdf');
    const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
    const totals = computeTotals(doc.lines.filter((l) => l.description.trim()), seller.vatMode);
    const lines = doc.lines.filter((l) => l.description.trim());
    const ink: [number, number, number] = [24, 32, 44];
    const muted: [number, number, number] = [100, 110, 125];
    const accent: [number, number, number] = [15, 118, 110];

    const text = (s: string, x: number, y: number, o?: { size?: number; bold?: boolean; color?: [number, number, number]; align?: 'left' | 'right' | 'center' }) => {
      pdf.setFont('helvetica', o?.bold ? 'bold' : 'normal');
      pdf.setFontSize(o?.size ?? 10);
      const c = o?.color ?? ink;
      pdf.setTextColor(c[0], c[1], c[2]);
      pdf.text(s, x, y, { align: o?.align ?? 'left' });
    };
    const wrap = (s: string, width: number, size = 10): string[] => {
      pdf.setFontSize(size);
      return pdf.splitTextToSize(s, width) as string[];
    };

    // ---- En-tête vendeur ----
    let y = 20;
    text(seller.tradeName || seller.legalName, M, y, { size: 15, bold: true, color: accent });
    y += 5.5;
    if (seller.tradeName) {
      text(seller.legalName, M, y, { size: 9.5 });
      y += 4.5;
    }
    text('Entrepreneur individuel (EI)', M, y, { size: 9, color: muted });
    y += 4.5;
    for (const l of [seller.address, `${seller.postalCode} ${seller.city}`.trim()]) {
      if (l) {
        text(l, M, y, { size: 9.5 });
        y += 4.5;
      }
    }
    text(`SIRET : ${seller.siret.replace(/(\d{3})(\d{3})(\d{3})(\d{5})/, '$1 $2 $3 $4')}`, M, y, { size: 9.5 });
    y += 4.5;
    if (seller.vatMode === 'subject' && seller.vatNumber) {
      text(`TVA intracommunautaire : ${seller.vatNumber}`, M, y, { size: 9.5 });
      y += 4.5;
    }
    const contact = [seller.email, seller.phone].filter(Boolean).join('  ·  ');
    if (contact) {
      text(contact, M, y, { size: 9.5, color: muted });
      y += 4.5;
    }

    // ---- Titre à droite ----
    const title = doc.type === 'facture' ? 'FACTURE' : 'DEVIS';
    text(title, W - M, 22, { size: 22, bold: true, align: 'right' });
    text(`N° ${doc.number}`, W - M, 29, { size: 11, bold: true, align: 'right', color: accent });
    text(`Date d’émission : ${frDate(doc.issueDate)}`, W - M, 35, { size: 9.5, align: 'right' });
    if (doc.type === 'facture') {
      text(`Date de la vente / prestation : ${frDate(doc.serviceDate)}`, W - M, 40, { size: 9.5, align: 'right' });
      text(`Échéance : ${frDate(doc.dueDate)}`, W - M, 45, { size: 9.5, align: 'right' });
    } else {
      text(`Valable jusqu’au : ${frDate(doc.dueDate)}`, W - M, 40, { size: 9.5, align: 'right' });
    }
    if (doc.purchaseOrder) {
      text(`N° de commande : ${doc.purchaseOrder}`, W - M, doc.type === 'facture' ? 50 : 45, { size: 9.5, align: 'right' });
    }

    // ---- Client ----
    y = Math.max(y, 56) + 6;
    pdf.setDrawColor(220, 226, 232);
    pdf.setFillColor(246, 248, 250);
    const clientRows: { t: string; bold: boolean }[] = [];
    const addRows = (str: string, bold = false) => {
      for (const t of wrap(str, 82, 10)) clientRows.push({ t, bold });
    };
    addRows(client.name, true);
    if (client.isCompany && client.siren) addRows(`SIREN : ${client.siren}`);
    if (client.vatNumber) addRows(`TVA : ${client.vatNumber}`);
    addRows(client.address);
    addRows(`${client.postalCode} ${client.city}`.trim());
    const deliveryLines = doc.deliveryAddress.trim() ? wrap(`Livraison : ${doc.deliveryAddress.trim()}`, 82, 9) : [];
    const boxH = 9 + clientRows.length * 4.6 + deliveryLines.length * 4.2 + 3;
    pdf.roundedRect(W - M - 90, y - 5, 90, boxH, 2, 2, 'FD');
    text(doc.type === 'facture' ? 'FACTURÉ À' : 'DESTINATAIRE', W - M - 86, y, { size: 8, bold: true, color: muted });
    let cy = y + 5;
    for (const r of clientRows) {
      text(r.t, W - M - 86, cy, { size: 10, bold: r.bold });
      cy += 4.6;
    }
    for (const l of deliveryLines) {
      text(l, W - M - 86, cy, { size: 9, color: muted });
      cy += 4.2;
    }
    y = Math.max(y + boxH, 90);

    // ---- Tableau ----
    const COL = { desc: M + 2, qty: 116, pu: 142, vat: 161, total: W - M - 2 };
    const header = () => {
      pdf.setFillColor(15, 118, 110);
      pdf.rect(M, y - 4.5, W - 2 * M, 7.5, 'F');
      text('Description', COL.desc, y, { size: 9, bold: true, color: [255, 255, 255] });
      text('Qté', COL.qty, y, { size: 9, bold: true, color: [255, 255, 255], align: 'right' });
      text('P.U. HT', COL.pu, y, { size: 9, bold: true, color: [255, 255, 255], align: 'right' });
      text('TVA', COL.vat, y, { size: 9, bold: true, color: [255, 255, 255], align: 'right' });
      text('Total HT', COL.total, y, { size: 9, bold: true, color: [255, 255, 255], align: 'right' });
      y += 7;
    };
    header();
    for (const l of lines) {
      const desc = wrap(l.description.trim(), 82);
      const h = Math.max(1, desc.length) * 4.4 + 2.4;
      if (y + h > BOTTOM) {
        pdf.addPage();
        y = 20;
        header();
      }
      desc.forEach((d, i) => text(d, COL.desc, y + i * 4.4, { size: 9.5 }));
      const qty = `${String(l.quantity).replace('.', ',')}${l.unit ? ' ' + l.unit : ''}`;
      text(qty, COL.qty, y, { size: 9.5, align: 'right' });
      text(eur(l.unitPriceHt), COL.pu, y, { size: 9.5, align: 'right' });
      text(seller.vatMode === 'franchise' ? '—' : `${l.vatRate} %`.replace('.', ','), COL.vat, y, { size: 9.5, align: 'right' });
      text(eur(lineTotalHt(l)), COL.total, y, { size: 9.5, align: 'right' });
      y += h;
      pdf.setDrawColor(228, 232, 237);
      pdf.line(M, y - 2.6, W - M, y - 2.6);
    }

    // ---- Totaux ----
    const totalsNeeded = 14 + totals.vat.length * 5 + 10;
    if (y + totalsNeeded > BOTTOM) {
      pdf.addPage();
      y = 22;
    }
    y += 4;
    const row = (label: string, value: string, bold = false) => {
      text(label, 135, y, { size: 10, bold });
      text(value, COL.total, y, { size: 10, bold, align: 'right' });
      y += 5.4;
    };
    row('Total HT', eur(totals.totalHt));
    if (seller.vatMode === 'subject') {
      for (const g of totals.vat) row(`TVA ${String(g.rate).replace('.', ',')} %`, eur(g.amount));
      y += 0.5;
      pdf.setFillColor(15, 118, 110);
      pdf.roundedRect(130, y - 5, W - M - 130, 9, 1.5, 1.5, 'F');
      text('Total TTC', 135, y + 1, { size: 11, bold: true, color: [255, 255, 255] });
      text(eur(totals.totalTtc), COL.total, y + 1, { size: 11, bold: true, color: [255, 255, 255], align: 'right' });
      y += 11;
    } else {
      y += 0.5;
      pdf.setFillColor(15, 118, 110);
      pdf.roundedRect(130, y - 5, W - M - 130, 9, 1.5, 1.5, 'F');
      text(doc.type === 'facture' ? 'Net à payer' : 'Total', 135, y + 1, { size: 11, bold: true, color: [255, 255, 255] });
      text(eur(totals.totalTtc), COL.total, y + 1, { size: 11, bold: true, color: [255, 255, 255], align: 'right' });
      y += 11;
    }

    // ---- Mentions légales + règlement ----
    const blocks: string[] = [...legalMentions(doc, seller, client)];
    if (doc.type === 'facture' && seller.iban) {
      blocks.push(`Règlement par virement — IBAN : ${seller.iban}${seller.bic ? `  ·  BIC : ${seller.bic}` : ''}`);
    }
    if (doc.notes.trim()) blocks.push(doc.notes.trim());
    const wrapped = blocks.flatMap((b) => [...wrap(b, W - 2 * M, 8.5), '']);
    const needed = wrapped.length * 3.7 + 6;
    if (y + needed > BOTTOM + 8) {
      pdf.addPage();
      y = 22;
    } else {
      y += 4;
    }
    for (const l of wrapped) {
      if (l === '') {
        y += 1.2;
        continue;
      }
      text(l, M, y, { size: 8.5, color: muted });
      y += 3.7;
    }
    if (doc.type === 'devis') {
      y += 6;
      pdf.setDrawColor(180, 188, 198);
      pdf.rect(W - M - 80, y, 80, 22);
    }

    // ---- Pied de page ----
    const pages = pdf.getNumberOfPages();
    for (let i = 1; i <= pages; i++) {
      pdf.setPage(i);
      text(`${seller.tradeName || seller.legalName} — SIRET ${seller.siret}`, M, 287, { size: 8, color: muted });
      text(`Page ${i}/${pages}`, W - M, 287, { size: 8, color: muted, align: 'right' });
    }
    return pdf.output('blob');
  }

  /** Télécharge (web) ou partage (Android) le PDF. */
  async export(doc: Doc): Promise<void> {
    const blob = await this.build(doc);
    await this.files.deliver(blob, this.fileName(doc), 'Envoyer le document');
  }
}
