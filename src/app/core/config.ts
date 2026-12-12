import { environment } from '../../environments/environment';

const configured = (v: string | undefined): string => (v && !v.startsWith('REPLACE_') ? v : '');

/** Adresse de contact, vide tant qu'elle n'est pas configurée au build. */
export const supportEmail = configured(environment.supportEmail);
