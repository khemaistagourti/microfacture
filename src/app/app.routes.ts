import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', loadComponent: () => import('./pages/home').then((m) => m.HomePage), title: 'MicroFacture' },
  { path: 'documents', loadComponent: () => import('./pages/docs').then((m) => m.DocsPage), title: 'Documents' },
  { path: 'documents/new/:type', loadComponent: () => import('./pages/doc-edit').then((m) => m.DocEditPage), title: 'Nouveau document' },
  { path: 'documents/:id/edit', loadComponent: () => import('./pages/doc-edit').then((m) => m.DocEditPage), title: 'Modifier' },
  { path: 'documents/:id', loadComponent: () => import('./pages/doc-view').then((m) => m.DocViewPage), title: 'Document' },
  { path: 'clients', loadComponent: () => import('./pages/clients').then((m) => m.ClientsPage), title: 'Clients' },
  { path: 'clients/new', loadComponent: () => import('./pages/client-form').then((m) => m.ClientFormPage), title: 'Nouveau client' },
  { path: 'clients/:id', loadComponent: () => import('./pages/client-form').then((m) => m.ClientFormPage), title: 'Client' },
  { path: 'settings', loadComponent: () => import('./pages/settings').then((m) => m.SettingsPage), title: 'Réglages' },
  { path: 'paywall', loadComponent: () => import('./pages/paywall').then((m) => m.PaywallPage), title: 'MicroFacture Pro' },
  { path: 'privacy', loadComponent: () => import('./pages/privacy').then((m) => m.PrivacyPage), title: 'Confidentialité' },
  { path: '**', redirectTo: '' },
];
