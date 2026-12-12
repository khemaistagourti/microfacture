# MicroFacture

Application de **devis et factures pour micro-entrepreneurs français** : hors ligne, sans compte, sans serveur.
Une seule base de code (Angular + Capacitor) → **application Android** (Play Store) **et version web installable** (PWA).

> Nom de travail : vérifiez sa disponibilité sur le Play Store avant publication (et changez-le dans
> `capacitor.config.json`, `src/index.html`, `public/manifest.webmanifest` si besoin).

## Ce que fait l'appli

- Profil entreprise (EI, SIRET, TVA / franchise en base, IBAN), clients (SIREN contrôlé).
- Devis et factures : lignes, remises de TVA par taux, **numérotation continue** (FAC-2026-0001…), échéances.
- Émission = numéro définitif + copie figée du vendeur et du client (le document ne change plus).
- PDF A4 multipages avec les mentions légales (nature de l'opération, pénalités de retard, indemnité de 40 €,
  escompte, « TVA non applicable, art. 293 B du CGI », option TVA sur les débits, SIREN client, adresse de livraison).
- Devis accepté → facture en un geste ; suivi des paiements, des retards et du **plafond micro-entreprise** (83 600 € / 203 100 € pour 2026, modifiable).
- Sauvegarde / restauration JSON.
- Modèle économique : **3 documents émis gratuits**, puis abonnement Pro (mensuel 4,99 € / annuel 39,99 €) via Google Play + RevenueCat.

**Pas encore là** (voir « Feuille de route ») : facture électronique Factur-X via plateforme agréée, avoirs, logo, relances automatiques, achat intégré sur le web.

## Contenu du dépôt

| Dossier | Rôle |
|---|---|
| `src/app/core` | calculs, numérotation, mentions légales, PDF, stockage local, abonnement |
| `src/app/pages` | écrans |
| `src/environments` | configuration par cible (prod Android, web, démo, dev) |
| `android/` | projet Android généré par Capacitor |
| `.github/workflows` | CI + construction automatique du fichier `.aab` |
| `docs/` | fiche Play Store, politique de confidentialité, plan de lancement, visuels et captures |
| `tools/` | génération des icônes, injection de la configuration |

## Démarrer en local

```bash
npm install
npm start            # http://localhost:4200 — achats simulés (config « development »)
npm test             # tests des règles de calcul, de numérotation et des mentions
npm run build:web    # build web de production (PWA) dans dist/micro-facture/browser
```

---

## Mise en ligne — le chemin le plus court

L'ordre compte : **le compte à rebours de 14 jours de Google ne démarre qu'une fois l'AAB envoyé en test fermé avec 12 testeurs inscrits.** Donc : étapes 1 → 5 d'abord.

### 1. Mettre le code sur GitHub
Créez un dépôt **privé** et poussez ce dossier (`git init && git add . && git commit -m "MicroFacture" && git remote add origin … && git push -u origin main`).

### 2. Identifiant d'application (à fixer AVANT le premier envoi)
`com.khemais.microfacture` est un exemple. Il est **définitif** une fois l'appli créée sur le Play Store. Pour le changer :
`capacitor.config.json` (`appId`) **et** `android/app/build.gradle` (`namespace` + `applicationId`) **et** le dossier `android/app/src/main/java/...` (si présent).

### 3. Clé de signature Android
```bash
keytool -genkeypair -v -storetype PKCS12 -keystore microfacture-upload.jks \
  -alias upload -keyalg RSA -keysize 2048 -validity 10000
base64 -w0 microfacture-upload.jks     # → valeur du secret ANDROID_KEYSTORE_BASE64
```
**Sauvegardez le `.jks` et ses mots de passe hors de GitHub** (gestionnaire de mots de passe). Sans eux, impossible de publier des mises à jour de la clé d'envoi. Dans Play Console, laissez Google gérer la clé de signature de l'appli (Play App Signing, option par défaut).

### 4. Abonnement avec RevenueCat (offre gratuite au démarrage : vérifiez les seuils actuels sur leur site)
1. Créez un compte sur revenuecat.com, un projet, puis une app **Google Play** avec l'identifiant d'application.
2. Play Console › *Monétisation* › *Produits* › *Abonnements* : créez `microfacture_monthly` (4,99 €/mois) et `microfacture_annual` (39,99 €/an), chacun avec un plan de base actif. (Il faut avoir envoyé un premier AAB, même en test interne, pour débloquer cette page.)
3. RevenueCat : connectez Google Play (compte de service, voir la doc RevenueCat), importez les 2 produits, créez l'*entitlement* **`pro`**, puis une *offering* « default » avec les packages **Monthly** et **Annual**.
4. Copiez la **clé publique SDK Android** (commence par `goog_`).

Secrets GitHub à créer (*Settings › Secrets and variables › Actions*) :

| Secret | Valeur |
|---|---|
| `REVENUECAT_ANDROID_KEY` | clé `goog_…` |
| `SUPPORT_EMAIL` | e-mail de contact affiché dans l'appli |
| `PRIVACY_POLICY_URL` | URL publique de la politique de confidentialité (voir `docs/privacy-policy-fr.md`) |
| `ANDROID_KEYSTORE_BASE64` | le `.jks` encodé en base64 |
| `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` | ceux de l'étape 3 |

### 5. Construire l'AAB
GitHub › onglet **Actions** › « Android — construire l'AAB » › *Run workflow*. Au bout de quelques minutes, téléchargez le `.aab` dans *Artifacts*.
> Cette construction n'a **pas pu être exécutée** pendant la création du projet (pas d'accès au SDK Android dans l'environnement de développement) : le premier lancement peut demander un ajustement mineur. Les tests et la build web, eux, ont été exécutés.

### 6. Play Console (compte de l'ami)
1. *Créer une application* (français, gratuite, catégorie **Entreprise**).
2. *Test fermé* : importez l'AAB, ajoutez **au moins 12 testeurs** (adresses Gmail), envoyez-leur le lien d'inscription. Les 14 jours sont **continus** : prévoyez 15 à 20 testeurs pour absorber les départs. Demandez à de vraies personnes d'ouvrir l'appli de temps en temps : Google examine l'activité.
3. Remplissez en parallèle : fiche (`docs/store-listing-fr.md`), visuels (`docs/store-assets`), politique de confidentialité, *Sécurité des données*, classification du contenu, public cible (adultes), déclaration des abonnements.
4. Après 14 jours : *Demander l'accès à la production*. Examen par Google : jusqu'à une semaine.

> Si le compte développeur de l'ami a été créé **avant le 13 novembre 2023**, ou est un compte **organisation**, l'exigence des 12 testeurs / 14 jours ne s'applique pas.

### 7. Version web (pendant l'attente)
```bash
SUPPORT_EMAIL=contact@votre-domaine.fr npm run build:web
```
Déposez le dossier `dist/micro-facture/browser` sur un hébergement statique gratuit (Netlify « Drop », Cloudflare Pages, GitHub Pages…). L'appli s'installe depuis le navigateur (« Ajouter à l'écran d'accueil ») et fonctionne hors ligne. Navigation par `#` : aucune règle de réécriture à configurer. Sous-dossier (ex. GitHub Pages) : ajoutez `-- --base-href /nom-du-depot/` à la commande de build.
Sur le web, **l'abonnement n'est pas encore disponible** : l'écran Pro affiche « arrive bientôt ». Voir la feuille de route.

---

## Points de vigilance

- **Revenus** : l'argent des abonnements est versé au **profil de paiement du compte développeur** (celui de l'ami). Mettez par écrit l'accord entre vous (partage, fiscalité) avant le premier euro.
- **Conformité** : les mentions suivent la page officielle service-public.gouv.fr (consultée le 12/12/2026) et les plafonds 2026. À revalider chaque année. L'appli le dit dans ses réglages ; elle ne remplace pas un expert-comptable.
- **Facture électronique** : l'obligation d'émission pour les micro-entreprises démarre le 1er septembre 2027 (réception : 1er septembre 2026). MicroFacture **n'émet pas encore** de factures électroniques via une plateforme agréée : ne l'annoncez pas dans la fiche.
- **Données locales** : aucune donnée sur serveur. Désinstaller l'appli efface tout (hors sauvegarde système Android) : la sauvegarde JSON est donc mise en avant.

## Feuille de route

1. Export **Factur-X** (PDF + XML) et raccordement à une plateforme agréée → principal levier avant septembre 2027.
2. Avoirs et factures d'acompte, logo, relances de paiement.
3. Abonnement sur le web (RevenueCat Web Billing / Stripe) avec compte pour partager l'accès entre Android et web.
4. Demande d'avis dans l'appli après la 2ᵉ facture émise.
