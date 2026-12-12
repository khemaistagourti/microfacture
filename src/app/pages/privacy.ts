import { Location } from '@angular/common';
import { Component, inject } from '@angular/core';
import { supportEmail } from '../core/config';

@Component({
  selector: 'app-privacy',
  template: `
    <header class="topbar">
      <button type="button" class="back" (click)="location.back()">‹ Retour</button>
      <h1>Confidentialité</h1>
    </header>
    <main class="page">
      <section class="card">
        <h2>Vos données restent sur votre téléphone</h2>
        <p>MicroFacture fonctionne sans compte et sans serveur. Votre profil d’entreprise, vos clients et vos documents sont enregistrés uniquement sur votre appareil. Nous n’y avons pas accès.</p>
        <h2>Ce qui sort de l’appareil</h2>
        <p>Les documents que vous choisissez d’envoyer (PDF, sauvegarde) via la feuille de partage Android. Pour l’abonnement, Google Play traite le paiement et RevenueCat vérifie l’abonnement avec un identifiant anonyme généré automatiquement ; aucune donnée de facturation n’est transmise.</p>
        <h2>Publicité et suivi</h2>
        <p>Aucune publicité, aucun outil de mesure d’audience, aucun pisteur.</p>
        <h2>Sauvegarde</h2>
        <p>Si vous désinstallez l’application, vos données locales sont supprimées. Utilisez Réglages › Exporter une sauvegarde pour les conserver. Selon vos réglages, Android peut aussi sauvegarder automatiquement les données de l’application dans votre compte Google (sauvegarde système, hors de notre contrôle).</p>
        @if (email) {
          <h2>Contact</h2>
          <p>{{ email }}</p>
        }
      </section>
    </main>
  `,
})
export class PrivacyPage {
  protected readonly location = inject(Location);
  protected readonly email = supportEmail;
}
