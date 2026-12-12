import { frDate } from './calc';
import { Activity, Client, Doc, Profile } from './models';

export function operationLabel(op: Activity): string {
  switch (op) {
    case 'goods':
      return 'Livraison de biens';
    case 'mixed':
      return 'Livraison de biens et prestation de services';
    default:
      return 'Prestation de services';
  }
}

/**
 * Mentions légales à imprimer en bas du document (hors identité vendeur/client et lignes).
 * Sources : service-public.gouv.fr « Mentions obligatoires sur une facture » (décembre 2026).
 */
export function legalMentions(doc: Doc, seller: Profile, client: Client): string[] {
  const out: string[] = [];

  if (doc.type === 'facture') {
    out.push(`Nature de l’opération : ${operationLabel(doc.operation)}.`);
    out.push(`Date de règlement : ${frDate(doc.dueDate)}${doc.paymentMethod ? ` — ${doc.paymentMethod}` : ''}.`);
    out.push('Escompte pour paiement anticipé : néant.');
    out.push(`Pénalités de retard : ${seller.latePenalties}, exigibles sans rappel.`);
    if (client.isCompany) {
      out.push('Indemnité forfaitaire pour frais de recouvrement en cas de retard de paiement : 40 €.');
    }
  } else {
    out.push(`Devis valable jusqu’au ${frDate(doc.dueDate)}.`);
    out.push(`Nature de l’opération : ${operationLabel(doc.operation)}.`);
    out.push('Mention manuscrite « Bon pour accord », date et signature du client :');
  }

  if (seller.vatMode === 'franchise') {
    out.push('TVA non applicable, art. 293 B du CGI.');
  } else if (seller.vatOnDebits) {
    out.push('Option pour le paiement de la taxe d’après les débits.');
  }
  return out;
}

/** Contrôles avant émission : retourne la liste des éléments manquants (vide = OK). */
export function issueProblems(doc: Doc, seller: Profile, client: Client | undefined): string[] {
  const p: string[] = [];
  if (!seller.legalName.trim()) p.push('Nom de l’entrepreneur (Réglages)');
  if (seller.siret.replace(/\s/g, '').length !== 14) p.push('SIRET (Réglages)');
  if (!seller.address.trim() || !seller.city.trim()) p.push('Adresse de l’entreprise (Réglages)');
  if (seller.vatMode === 'subject' && !seller.vatNumber.trim()) p.push('N° de TVA intracommunautaire (Réglages)');
  if (!client) p.push('Client');
  else {
    if (!client.address.trim() || !client.city.trim()) p.push('Adresse du client');
    if (client.isCompany && !client.siren.trim()) p.push('SIREN du client (mention requise dès 2027 pour les entreprises)');
  }
  const lines = doc.lines.filter((l) => l.description.trim());
  if (!lines.length) p.push('Au moins une ligne avec une description');
  if (doc.lines.some((l) => l.description.trim() && !(Number(l.quantity) > 0))) p.push('Quantité supérieure à 0 sur chaque ligne');
  if (doc.type === 'facture' && !doc.dueDate) p.push('Date d’échéance');
  return p;
}
