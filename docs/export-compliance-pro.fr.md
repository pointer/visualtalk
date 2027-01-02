# VisualTalk Pro — Dossier de conformité export (BROUILLON)

> **Version française de `docs/export-compliance-pro.md`** (l'original en
> anglais fait foi en cas de divergence). Destinée au conseil juridique
> français et aux formalités ANSSI/DG Trésor.
>
> **Statut : brouillon interne pour le dossier Pro Edition (E2EE).** Ceci
> n'est pas un avis juridique. Les éléments marqués **TBD** attendent la
> fiche d'informations du dirigeant ; la conclusion de compétence EAR (§3)
> et la position UE/SBDU (§4) doivent être confirmées par un conseil
> qualifié en contrôle des exportations. La déclaration ANSSI française est
> **déposée et attestée** (2026-10-20, dossier n° 34842510).
>
> Périmètre : VisualTalk **Pro Edition** uniquement
> (`com.katebg.visualtalk.pro`). La Community Edition ne contient **aucune**
> implémentation cryptographique propriétaire (l'E2EE y est un stub de
> compilation) ; ses dossiers stores ne déclarent donc aucun usage de
> chiffrement non exempt.

## 1. Résumé du produit

- Produit : VisualTalk Pro — application de visioconférence « apportez votre
  propre serveur », desktop et mobile (Tauri v2 ; backend Rust, frontend
  web).
- Éditeur : Miradata, RCS Bobigny 849 735 311, TVA FR64849735311,
  205 rue de Paris, 93260 Les Lilas, France. *(Siège social mis à jour le
  2027-01-02 ; les passages du §5 datés de 2026-12 ci-dessous citent l'ancienne
  adresse, 12 rue Jacques Catric.)*
- Fonction cryptographique : **chiffrement de bout en bout des messages de
  conversation et des transferts de fichiers** entre participants d'une
  réunion. L'audio/vidéo est transporté par le serveur LiveKit exploité par
  le client via les standards WebRTC DTLS-SRTP/TLS — aucun module
  cryptographique personnalisé n'intervient.
- Distribution : grand public, au détail, via Apple App Store / Google Play
  (code objet uniquement ; aucune source du module E2EE Pro n'est
  distribuée).
- Le chiffrement n'est utilisé **ni** pour de la DRM, **ni** pour du calcul
  généraliste, **ni** pour du stockage dissimulé au-delà de la
  fonctionnalité E2EE visible par l'utilisateur.

## 2. Description cryptographique (faits issus du code livré)

| Fonction | Algorithme | Paramètres | Norme | Implémentation (version) |
|---|---|---|---|---|
| Établissement de clé | ECDH | NIST P-256 (256 bits) | SP 800-56A | RustCrypto `p256` 0.14, Rust pur |
| Dérivation de clé | HKDF | SHA-256, info `visualtalk-e2ee-v1` | RFC 5869 | HMAC-SHA256 manuel via `sha2` 0.11 |
| Hachage / MAC | SHA-256, HMAC-SHA256 | empreinte 256 bits | FIPS 180-4, RFC 2104 | RustCrypto `sha2` 0.11 |
| Chiffrement du contenu | AES-256-GCM | clé 256 bits, IV 96 bits, tag 128 bits | FIPS 197, SP 800-38D | RustCrypto `aes-gcm` 0.11.1 |
| Génération aléatoire | CSPRNG | amorçage par entropie de l'OS | — | RustCrypto `rand` 0.10 |
| Transport (non personnalisé) | TLS 1.2/1.3, DTLS-SRTP | selon plateforme / LiveKit | IETF | valeurs par défaut plateforme et bibliothèques |

Notes pour l'argumentaire de classification :
- Tous les algorithmes sont des primitives **standard et publiquement
  documentées** du NIST/IETF ; il n'existe **aucun algorithme
  cryptographique propriétaire ou non standard**.
- L'implémentation est en Rust pur, issue de crates open source publiques
  (RustCrypto). Aucun module validé FIPS 140 n'est utilisé ni revendiqué.
- La fonctionnalité E2EE est conditionnée à la compilation
  (`--features e2ee`) ; le binaire Community Edition ne contient aucune
  implémentation de chiffrement.
- Vérification `cargo tree --features e2ee` (2026-10-19) : `p256` et
  `aes-gcm` sont des dépendances directes de l'application uniquement ;
  toutes les autres crates cryptographiques du graphe sont des composants
  RustCrypto standard (aes, ghash, hmac, hkdf, sha2, rand/rand_chacha).
  `ring` n'apparaît que comme dépendance TLS transitive (rustls via la pile
  LiveKit) — sécurité du transport, pas de cryptographie personnalisée.

## 3. Analyse EAR américaine (brouillon — à confirmer par le conseil)

**D'abord la compétence — conclusion probable : PAS soumis à l'EAR**
(analyse du 2026-10-20, après réception de l'attestation ANSSI) :

- VisualTalk Pro est un logiciel **d'origine française**, développé et
  compilé en France par Miradata. Sa fonction cryptographique provient
  exclusivement de crates open source **publiées** (RustCrypto, publiques
  sur crates.io). En vertu du **15 CFR §734.3(b)(3)**, les logiciels
  publiés ne sont **pas** « soumis à l'EAR » ; aucune règle de produit
  direct étranger (FDPR) relative au chiffrement n'atteint un produit
  fabriqué en France à partir de sources publiées ; et sans contenu
  américain *contrôlé*, la question du de minimis est sans objet.
- Conséquence si le conseil confirme : pas d'attribution d'ECCN, pas de
  recours à la License Exception ENC, **pas de rapport
  d'auto-classification BIS**, pas d'enregistrement SNAP-R — l'appareil
  déclaratif américain ne s'applique pas du tout. Depuis le 2026-12-08, la
  déclaration Apple NO est déposée **avant** cette confirmation (§6) :
  l'avis devient une vérification rétrospective d'une revendication
  d'exemption déjà faite, et un avis contraire impose le retour à YES du §6.
- **Conclusion fragile face aux changements** : elle tombe si le produit
  intègre un jour des composants cryptographiques américains non publiés,
  si le développement/la compilation est transféré aux États-Unis, ou en
  cas d'usage de technologie américaine contrôlée. Refaire cette analyse à
  chaque changement de ce type (même esprit que la clause « cryptologie
  inchangée » de l'attestation ANSSI).

**Repli si le conseil juge le produit soumis à l'EAR :**

- Classification probable : **5D002** (logiciel de sécurité de
  l'information), éligibilité grand public au titre de la **License
  Exception ENC, §740.17(b)(1)** : code objet, cryptographie standard
  publiquement disponible, vente au détail, sans obligations de support
  post-exportation au-delà des mises à jour consommateurs ordinaires.
  L'auto-classification aboutit à **ECCN 5D992 / autorisation MMKT**.
- Mécanique du rapport — **corrigée le 2026-10-20** (les brouillons
  antérieurs de ce dossier décrivaient à tort un dépôt unique avant sortie,
  à `bisencryption@bis.doc.gov`) : selon le **Supplement No. 8 to Part
  742**, le rapport d'auto-classification grand public est un **CSV envoyé
  par e-mail à `crypt-supp8@bis.doc.gov` et `enc@nsa.gov`**, soumis
  **annuellement avant le 1er février** pour l'année civile précédente. Il
  est **rétrospectif — ce n'est PAS une condition préalable à la sortie** :
  pour un lancement en décembre 2026, le premier rapport serait dû le
  2027-02-01. Vérifier adresses/format auprès des directives BIS en vigueur
  au moment du dépôt.
- Pièces pré-rédigées, **EN ATTENTE / ne pas envoyer** tant que le conseil
  n'a pas levé l'attente (ignorées par git, riches en données
  personnelles) : `docs/bis-self-classification-report.csv` et
  `docs/bis-self-classification-email.md` (conditions d'envoi documentées
  dans le brouillon d'e-mail).
- Criblage sanctions : la conformité OFAC standard s'applique à la
  distribution via les stores (les plateformes gèrent la disponibilité
  territoriale). **TBD :** confirmer l'absence de canaux de distribution
  directe supplémentaires.

## 4. Biens à double usage — France / UE

- **Déclaration française : ACCOMPLIE.** La déclaration de moyen de
  cryptologie a été déposée auprès de l'ANSSI le 2026-10-20, qui a délivré
  l'**attestation de dépôt — dossier n° 34842510, du 20 octobre 2026**
  (PDF : `~/Downloads/attestation-dossier-34842510.pdf` ; à archiver dans
  `~/Backups/` puis hors machine). L'obligation française de « fourniture
  en France » est acquittée. Réserve : les versions futures ne restent
  couvertes **que tant que les caractéristiques cryptologiques sont
  inchangées** — toute modification de la pile cryptographique impose une
  nouvelle déclaration avant distribution (règle reprise dans
  `src-tauri/e2ee-pro/README` et
  `docs/anssi-declaration-visualtalk-pro.md`).
- **Export double usage UE — le point français/UE restant.** L'attestation
  renvoie explicitement la distribution hors UE au **SBDU** (Service des
  biens à double usage, DG Trésor) au titre du **Règlement UE 2021/821**,
  Catégorie 5 Partie 2. **TBD (conseil) :** la distribution mondiale via
  les stores de ce logiciel de cryptologie grand public requiert-elle une
  formalité/autorisation SBDU, ou relève-t-elle de la note générale
  logiciel / du traitement grand public ? C'est là — et non côté BIS (§3) —
  que se situe la question déclarative ouverte avant sortie.
- Date de première mise à disposition et liste des territoires de
  distribution (décision du dirigeant, 2026-10-19) : **mise à disposition
  mondiale simultanée** sur tous les territoires des stores, cible : la
  **semaine suivant l'approbation App Review** — le plus tôt possible (la
  Phase 3 du calendrier de lancement vise une soumission dans la fenêtre de
  décembre 2026). Règle de séquencement : toute formalité française/UE
  requise doit être accomplie **avant** cette date de première mise à
  disposition ; la sortie en dépend, et non l'inverse.

## 5. Chine continentale et territoires soumis à restrictions

**Chine continentale — EXCLURE de la mise à disposition initiale
(recommandé ; à confirmer par le dirigeant).** Un lancement en Chine est un
projet juridique distinct, pas une case à cocher :

- **Loi chinoise sur la cryptographie** (en vigueur depuis le 2020-01-01)
  et **Règlement révisé sur la cryptographie commerciale** (en vigueur
  depuis le 2023-07-01) : les produits de cryptographie commerciale sont
  soumis aux régimes de certification/homologation de l'OSCCA, et
  l'import/export d'articles de cryptographie commerciale est contrôlé par
  listes. L'applicabilité à une application E2EE grand public étrangère
  n'est pas éprouvée, et les services de messagerie E2EE (WhatsApp, Signal)
  sont de fait bloqués en Chine.
- **La boutique chinoise d'Apple exige un dépôt ICP** (MIIT) pour chaque
  application depuis octobre 2023 — ce qui suppose une entité juridique
  chinoise et un hébergement domestique. Ni l'une ni l'autre n'existe pour
  une application « apportez votre propre serveur » comme VisualTalk : la
  boutique chinoise est donc hors de portée dans ce calendrier.
- **Google Play n'est pas disponible en Chine continentale** ; la
  distribution Android passerait par des stores locaux avec leurs propres
  exigences de déclaration/certification.
- La **PIPL** (protection des données) et des obligations de localisation
  des données s'attacheraient à toute opération visant la Chine.

Chemin de décision : désélectionner la Chine continentale dans la
disponibilité territoriale d'App Store Connect à la soumission. N'y
revenir qu'avec un conseil dédié en droit chinois et un dossier
économique (entité locale, ICP, certification OSCCA, programme PIPL).

**Russie / Biélorussie :** depuis 2022, le BIS a restreint la disponibilité
de la License Exception ENC pour de nombreux articles de chiffrement vers la
Russie et la Biélorussie ; la distribution grand public via les plateformes
se trouve dans une zone grise. **TBD (conseil) :** confirmer s'il faut
désélectionner ces territoires à la sortie initiale — recommandé : oui.

**Destinations sous embargo** (Cuba, Iran, Corée du Nord, Syrie et les
régions ukrainiennes couvertes) : bloquées par les plateformes de stores
elles-mêmes ; aucune action au-delà du respect strict des contrôles
territoriaux des plateformes, sans jamais les contourner.

**Règlement européen sur les services numériques (DSA) — statut de
commerçant (ajout du 2026-11-23).** Apple bloque la distribution dans les
27 États membres tant qu'une déclaration de commerçant DSA (règlement (UE)
2022/2065, traçabilité des commerçants) n'est pas déposée et approuvée
dans App Store Connect (Compliance → Digital Services Act). VisualTalk
s'est déclaré **commerçant** le 2026-11-23 (statut à la rédaction : en
examen) ; la déclaration réutilise les mêmes champs d'entité que le
dossier ANSSI (nom légal, adresse, SIRET, TVA, contacts). Conséquence
assumée : le DSA impose l'affichage public de ces coordonnées sur les
pages produit UE — les données d'entité du dépôt français deviennent donc
aussi des métadonnées publiques App Store. Règle opérationnelle :
**aucun dossier App Store (CE ou Pro, toute plateforme) n'est soumis
avant l'approbation du statut de commerçant**, sinon les storefronts UE
restent éteints et peuvent retenir la première mise à disposition —
exactement ce qui est arrivé à l'iOS CE 3.3.33 (approuvé le 2026-11-11,
UE bloquée jusqu'au dépôt 12 jours plus tard). **Résultat au 2026-12-11 :
condition levée — les 27 États membres sont en ligne** (voir le bloc d'état du
2026-12-11 ci-dessous) ; la règle reste en vigueur pour le dossier Pro, qui n'a
jamais été soumis.

**Vérification d'adresse DSA demandée par Apple — documents téléversés le
2026-12-08 (dossier 103022306619, ouvert le 2026-12-03).**
Le support développeur (Jean-Paul) demande **un** document portant l'**adresse
saisie dans App Store Connect**, la soumission DSA devant être vérifiée avant
que la demande de compte société puisse aboutir. Formes acceptées :
(1) justificatif de changement d'adresse du service postal ; (2) document d'un
registre officiel (greffe) portant nom + adresse ; (3) facture
d'énergie/électricité, facture, relevé bancaire ou courrier administratif
récent portant nom + adresse. Téléverser uniquement via le lien sécurisé
envoyé depuis `AppleSupport@email.apple.com`, puis répondre à l'e-mail du
dossier.
**État au 2026-12-08 : le dirigeant a téléversé le Kbis (extrait de registre)
et des pièces complémentaires via le lien sécurisé ET a répondu dans le fil du
dossier.** La balle est chez Apple — en attente de la décision de vérification
(et, derrière, de la demande de compte société). La vérification DSA ne change
pas la fiche CE.
Classement par exposition de données personnelles, du moins intrusif au plus
(pour de futures demandes) : **(2) le Kbis / extrait de registre** (document de
greffe, aucune donnée financière, et il correspond déjà aux champs SIRET/TVA du
dossier ANSSI et de la déclaration DSA), puis (3) une facture d'énergie ou un
avis d'imposition, et un relevé bancaire seulement en dernier recours (il
contient des numéros de compte).
✅ `docs/kBis.pdf` a été **versionné dans le dépôt public** (commit du
2026-11-23, `59b4820`) puis **retiré du suivi le 2026-12-08** (décision du
dirigeant, option B) : `git rm --cached` et nouvelle règle `.gitignore`
`docs/*.pdf`, qui couvre aussi les deux PDF de correspondance avec les stores
qui étaient non suivis mais *non* ignorés. Le fichier reste sur le disque local
pour le téléversement Apple.
Deux conséquences à garder en tête : le blob est **toujours récupérable depuis
l'historique** aux commits antérieurs au 2026-12-08 (une purge réelle exigerait
une réécriture + force-push, volontairement non faite) — et les PDF de `docs/`
doivent désormais être publiés explicitement par une ligne
`!docs/<fichier>.pdf`.

**État au 2026-12-10 — la déclaration a été REFUSÉE, elle n'est pas en attente
(constat du dirigeant). Ceci prévaut sur la lecture « en examen » ci-dessous.**
E-mail d'Apple (App Store Team) : *« We weren't able to verify your trader
contact information for the Digital Services Act compliance. Please resubmit
your valid trader contact information as soon as possible so that your app
remains available in the European Union. »* La Console affiche désormais
*Compliance → Digital Services Act* — 27 pays/régions — mise à jour du
2026-11-23 — **`Rejected`**, et la page Business porte une bannière rouge
terminée par **`Complete Compliance Requirements`**.

Tout le reste de cette page s'est débloqué depuis le 2026-12-09, ce qui réduit
le verrou au seul DSA : Paid Apps Agreement **`Active`**, compte bancaire
`Miradata SAS` **`Active`**, les deux formulaires fiscaux américains `Active`,
et **`Directive on Administrative Cooperation – 7th Amendment`** (DAC7, la
déclaration fiscale d'opérateur de plateforme UE) **`Active`**.

Cause, en clair : le titulaire du compte est la **personne physique** à une
adresse personnelle aux Lilas, alors que la pièce téléversée le 2026-12-08 était
le **Kbis de Miradata à son siège social** (12 rue Jacques Catric). Deux
identités juridiques différentes, à deux adresses différentes : Apple n'a donc
pas pu rattacher la preuve aux coordonnées de commerçant du compte. Le refus est
cohérent avec l'alternative A/B ci-dessous — ce n'est pas un problème nouveau,
c'est cette alternative tranchée *à notre place*.

**Décision du 2026-12-10 (dirigeant) — voie B : le compte passe à Miradata.**
Le dirigeant détient le **numéro D-U-N-S** et le **Kbis** ; la voie A (déclarer la
personne physique) est abandonnée, volontairement sans précipitation. Checklist,
phases et message à Apple : `docs/apple-org-migration.md`.

**État au 2026-12-11 — les 27 États membres sont EN LIGNE ; la re-soumission
en personne physique semble APPROUVÉE, pas refusée.** Vérifié depuis
l'extérieur de la Console avec l'API publique des boutiques
(`itunes.apple.com/lookup?bundleId=com.katebg.visualtalk&country=fr`, `country=de`
et `country=us`) :

| Champ | Valeur |
| --- | --- |
| Application | VisualTalk, `trackId` 6821962299, `bundleId` com.katebg.visualtalk |
| Boutiques qui la renvoient | **FR ✔, DE ✔, US ✔** — la distribution dans l'UE n'est plus bloquée |
| Version / publication | **3.3.33**, `releaseDate` 2026-11-23T08:00:00Z |
| Prix / classement / OS | Gratuit (`Gratuit`/`Gratis`), 4+, iOS 15.0+, iPhone + iPad |
| Vendeur / artiste (public) | **AHMED KATEB GHEMARI** (le compte personne physique) |

Conséquences :

1. **La condition de commerçant DSA est satisfaite au niveau du compte** — une
   application n'apparaît dans une boutique de l'UE qu'après cette vérification.
   Cela remplace les lignes `✗ « Trader Status Not Provided »` du 2026-12-09 par
   application et l'attente d'un *second* refus formulée le 2026-12-10 pour les
   documents déposés via le compte personne physique (`apple-org-migration.md`
   §6) : quelle que soit la différence du dossier du 2026-12-10, Apple l'a
   accepté. Le dirigeant doit tout de même ouvrir
   *Compliance → Digital Services Act* et relever l'état actuel de la ligne
   (`Approved`/`Active` ?) ainsi que tout e-mail postérieur au 2026-12-10 —
   ce bloc est une observation externe, pas une lecture de la Console.
2. **La voie B est inchangée et un peu plus simple à séquencer.** Miradata
   reste l'éditeur visé ; la migration agit désormais sur une fiche **en ligne**,
   ce qui est le cas ordinaire *(rectifié le 2026-12-17 : c'est une migration sur
   place de l'équipe — aucun transfert ; voir le bloc ci-dessus)*. Rien à re-décider
   — mais les 27 États membres ne sont plus éteints, donc le rythme « sans
   précipitation » ne coûte plus rien en disponibilité.
3. **Les coordonnées de commerçant sont désormais publiques sur les fiches de
   l'UE.** Le bloc commerçant en bas d'une fiche européenne (nom, adresse/contact
   tels que déclarés) n'est pas exposé par l'API : à vérifier une fois dans un
   navigateur sur `apps.apple.com/fr/app/visualtalk/id6821962299`. Si l'adresse
   personnelle y figure, c'est exactement l'exposition décrite par la voie A —
   une raison de poursuivre la voie B, pas de revenir en arrière.
4. **L'App Store publie toujours 3.3.33 — 3.4.0 est soumise, pas en ligne.**
   *(PÉRIMÉ depuis le 2026-12-17 : la 3.4.0 est en ligne depuis le 2026-12-12 —
   voir le bloc ci-dessous. Conservé pour mémoire.)*
   L'archive iOS 3.4.0 a été envoyée le 2026-12-11 (Transporter : *app has
   finished processing*) et la fiche de version a été soumise à l'examen le même
   jour — soumission ASC **`8e0cf5d0-fbf4-4798-9d88-efe8d5d5f8ae`**, état
   *Waiting for Review* (`release-notes-3.4.0.md` §3). Tant qu'elle n'est pas
   approuvée et publiée, les outils de l'organisateur, les contacts enregistrés
   et la bannière de diffusion ne sont **pas** sur iOS : toute affirmation sur la
   version iOS publiée doit encore être confrontée à 3.3.33 — et la mention
   publique de `/how-to/` qui le dit ne doit être réécrite qu'une fois 3.4.0
   réellement en ligne.

**État au 2026-12-17 — la 3.4.0 est EN LIGNE sur l'App Store (publiée le
2026-12-12).** L'App Store vend désormais la **3.4.0** : la mise en garde
ci-dessus sur la version iOS publiée appartient au passé. Vérifié depuis
l'extérieur de la Console avec l'API publique des boutiques
(`?bundleId=com.katebg.visualtalk&country=fr`, `de`, `us`) :

| Champ | Valeur |
| --- | --- |
| `version` | **3.4.0** en FR, DE et US |
| `currentVersionReleaseDate` | **2026-12-12T03:43:23Z** (les trois) |
| `price` / OS | 0 (gratuit), iOS 15.0+ |
| `sellerName` | **AHMED KATEB GHEMARI** — le compte personne physique est toujours le vendeur : la migration ci-dessous n'est pas faite, et l'identité publique de vendeur reste ce que la voie B corrige |

Conséquences :

1. **Les outils de l'organisateur, les mains levées, les contacts enregistrés et
   la bannière de diffusion sont désormais sur iOS** — toute affirmation sur « ce
   que fait la version iOS publiée » passe de 3.3.33 à 3.4.0. Les pages publiques
   `/how-to/` (EN + FR) et `/llms.txt` ont été mises à jour dans le dépôt ;
   **`pnpm cf:site` reste à faire** par le dirigeant, et ce sont les pages en
   ligne qui comptent (leçon du 2026-12-09).
2. **L'examen a pris un jour, pas deux semaines** : soumise le 2026-12-11, publiée
   le 2026-12-12. Noter la vraie date — `releaseDate` reste le 2026-11-23 (première
   publication de l'application) et `currentVersionReleaseDate` est la date de la
   version.
3. **Rien ne change pour le dossier Pro.** Pro n'a jamais été soumise ; ses
   réponses d'export (`§6`) supposent toujours l'identifiant de bundle Pro.

**Mise à jour 2026-12-17 — Apple confirme la voie de la migration (dossier
103029271288).** Le support développeur a répondu à la question de séquencement,
et la réponse est la voie sur place : *« the team itself will be migrated to the
company account and the app will be in the team »* — donc **aucun transfert
d'application** ; *« you don't need to pay for a second membership, and the new
organization membership keeps the same expiration date »* ; *« your seller name
and App Store Connect company name on the App Store automatically change to the
organization's legal name »* ; *« this process doesn't disrupt the availability of
apps already on the App Store »*. L'adhésion est « partiellement désactivée »
pendant la finalisation de l'inscription de l'organisation. Les 27 États membres
restent donc en ligne tout du long et l'identité publique de vendeur devient
Miradata sans étape de transfert. Trois points non précisés par Apple sont
désormais posés sur le dossier : le maintien de l'**identifiant d'équipe** (Team
ID) et de ses certificats/profils, le sort de la **déclaration DSA** acceptée et
du bloc commerçant public de l'UE, et la manière dont les **données fiscales et
contractuelles** sont ré-établies au nom de la société
(`apple-org-migration.md` §3, §4b).

À faire, dans l'ordre :

1. **Il n'y a aucun motif à lire dans la Console.** `View` sur la ligne
   `Rejected` n'affiche que les 27 pays de l'UE (constat du dirigeant,
   2026-12-10) ; la seule déclaration d'Apple est la phrase de l'e-mail ci-dessus.
2. **Ne pas re-soumettre en personne physique.** La voie A est abandonnée par la
   décision du dirigeant du 2026-12-10, pas par les faits : la déclaration en
   personne physique a bien été validée (voir le bloc du 2026-12-11). La raison de
   ne pas la répéter est qu'elle maintient un éditeur personne physique à une
   adresse personnelle, alors que l'EULA et PRIVACY nomment Miradata ; de
   nouvelles re-soumissions ne feraient pas avancer la voie B.
3. ~~Poser la question de séquencement à Apple~~ **Répondu le 2026-12-17 et
   complété le 2026-12-21.** Migration sur place de l'équipe — aucun transfert
   d'application, aucun second paiement — et les trois questions de suivi sont
   tranchées : **le Team ID ne change pas**, **le DSA doit être re-soumis au nom de
   la société**, et **les données fiscales sont ressaisies avec de nouveaux
   accords** (voir le bloc du 2026-12-21 ci-dessous). Le message à envoyer
   désormais est `apple-org-migration.md` §4c.
4. Puis suivre les phases : réponse à Apple (`apple-org-migration.md` §4c, la
   confirmation du pré-vol) → la fenêtre de migration (le portail CIP est
   inaccessible ; *Agreements, Tax, and Banking* repris au nom de la société :
   W-8BEN-E, DAC7, compte bancaire) → **re-soumettre le DSA au nom de la société**
   → vérifier le nom de vendeur, le bloc commerçant public de l'UE, le Team ID et
   les territoires.

**État au 2026-12-21 — Apple a énoncé le pré-vol de la migration, et deux éléments
NE suivent PAS (dossier 103029271288).** Le second e-mail du support développeur
indique que la migration peut commencer *« at any time »* et tranche les trois
questions restées ouvertes le 2026-12-17. Ce que chaque point implique pour ce
dossier :

| Point d'Apple (2026-12-21) | Conséquence ici |
| --- | --- |
| *« The team ID will not change after the migration »* | les certificats, les profils de provisionnement, `gen/apple` et les secrets de signature CI **survivent** — aucune vague de re-signature, donc aucune fenêtre pendant laquelle l'application en ligne ne peut plus être mise à jour |
| *« Once the account becomes migrated, then you have to submit the Digital Services Act again for the company »* | **la déclaration de commerçant du compte personne physique ne suit pas l'entité.** C'est là l'exposition de conformité de la migration : une déclaration en attente est exactement ce qui a tenu une application en ligne hors des 27 boutiques de l'UE du 2026-11-23 au 2026-12-11. Déposer la déclaration société **en premier**, puis vérifier la disponibilité avec `?bundleId=com.katebg.visualtalk&country=fr` (aussi `de`, `us`), jamais à partir d'une ligne de la Console |
| *« …and also the Tax information with new agreements »* | W-8BEN → **W-8BEN-E**, accords ré-acceptés, DAC7 re-déclaré, titulaire du compte bancaire enfin aligné sur l'entité. Aucun impact sur le contrôle des exportations |
| *« The Certificates, Identifiers & Profiles portal is unavailable during the migration process »* et *« the account can't be accessed as long as organization enrollment will take to complete »* | planifier la fenêtre sur une semaine calme. Les deux phrases se contredisent sur l'accès à App Store Connect : retenir la lecture la plus stricte. Rien n'est en attente (3.4.0 publiée le 2026-12-12, Pro jamais soumise) |
| *« Sales and Trends reports for the individual membership won't be available after the migration is complete »* | exporter tout rapport voulu pour mémoire **avant** de commencer ; rien dans ce dossier n'en dépend |
| *« earnings … are sent to the bank account that was active when the migration started »* | sans objet pour CE : application gratuite, aucun achat intégré |

**Position contrôle des exportations : inchangée.** La migration change *qui
publie*, pas *ce qui est exporté* — aucun changement d'algorithme, de courbe, de
taille de clé ni d'usage : **l'attestation ANSSI 34842510 reste valide**, aucune
position BIS/SBDU ne bouge, et les réponses `ITSAppUsesNonExemptEncryption` CE/Pro
restent intactes. L'identité d'éditeur dans `EULA`, `EULA-PRO`, `PRIVACY.md` et sur
chaque page du site est *déjà* Miradata ; la migration est ce qui fait
concorder l'App Store avec les documents.

**Vérifié également le 2026-12-21, depuis l'extérieur du dépôt :** le déploiement
encore dû le 2026-12-17 a eu lieu — la page `/how-to/` en ligne annonce **3.4.0
(2026-12-12)** et la mention d'éditeur figure dans le pied de page des accueils EN
et FR, de `/how-to/`, `/downloads/`, `/privacy`, `/why-tauri/` et `/pro/`. Cela
clôt le point « `pnpm cf:site` reste à faire » du bloc du 2026-12-17, et la
condition d'Apple sur le site de l'organisation est satisfaite du côté **site** ;
seule reste ouverte la question du titulaire du domaine
(`apple-org-migration.md` §1).

**État au 2027-01-02 — Apple déclenchera la migration vers l'organisation sur
demande, et l'application reste en vente pendant l'examen de la déclaration
commerciale de la société.** Ce n'est pas un changement de contrôle des
exportations ; consigné ici parce que cette section porte le registre *qui édite /
ce qui est en vente* (en-tête de `apple-org-migration.md`).

- **L'exigence de site web est satisfaite par la mention sur le site** — Apple :
  *« your company's legal notice and information publicly visible … is what is
  required to verify the association with your organization, so the public-facing
  company information on your site is sufficient. »* Aucun changement sur
  l'enregistrement de `visualtalk.app` ; le pied de page en ligne « Édité par
  Miradata, France. » / *"Published by Miradata, France."* en est la preuve.
- **La disponibilité UE continue pendant le nouvel examen DSA** — Apple : *« your
  app will remain available on the App Store while your new organization trader
  declaration is being completed and reviewed. »* La déclaration reste due
  (2026-12-21) ; la fenêtre noire du 2026-11-23 → 2026-12-11 ne devrait pas se
  répéter. Vérifier quand même par la recherche storefront.
- **Déclenchée par Apple, complétée par le titulaire :** le titulaire dit
  « prêt » → Apple déclenche → le titulaire complète l'inscription de
  l'organisation (entité Miradata, D-U-N-S, Kbis). Le portail CIP est indisponible
  pendant toute la fenêtre.
- **Rien ne change pour les formalités** : l'attestation ANSSI 34842510 et
  `ITSAppUsesNonExemptEncryption=false` (2026-12-08) sont inchangées — la migration
  change *qui édite*, pas *ce qui est exporté*.

**État au 2026-12-31 — iOS 3.5.0 est en ligne, donc « rien en cours » est
rempli et la fenêtre de migration peut être fixée.** Ce n'est pas un changement
de conformité ; consigné ici parce que cette section porte *ce qui est
réellement en vente*. L'e-mail d'Apple (2026-12-31) accepte **App Version 3.5.0
for iOS** sous la soumission ASC `b6390024-cb8a-4d76-a8a3-53f34a4e341d` et dit
« eligible for distribution » ; sa seule horloge est la **soumission** (30 déc.
2026 12:59 PST), et une approbation n'est pas une publication : le tableau
ci-dessous vient de la recherche publique sur les boutiques.

| Champ | Valeur |
| --- | --- |
| `version` | **3.5.0** — es, it, be, ch, jp, de, us, gb, ca à la première vérification (05:00Z), alors que **fr répondait encore 3.4.4** à 09:02Z. La recherche passe par un CDN et n'est pas cohérente : fr a répondu 3.5.0 sur trois passages vers 09:10Z, puis fr et de ont répondu 3.4.4 à nouveau à 10:05Z, tandis que us/gb/ca sont restés sur 3.5.0 — juger sur plusieurs boutiques et plusieurs passages, jamais sur une seule réponse |
| `currentVersionReleaseDate` | **2026-12-31T05:22:57Z** (toutes les boutiques qui répondent 3.5.0) |
| `releaseDate` | 2026-12-11 pour fr/de (première disponibilité là-bas), 2026-11-23 ailleurs — jamais une date de version |
| `sellerName` | **AHMED KATEB GHEMARI** — inchangé, toujours la personne physique ; la voie B de `apple-org-migration.md` reste le plan |

1. **La condition de la migration est à nouveau remplie.** soumettre → publier →
   migrer : 3.5.0 publiée le 2026-12-31, aucune version en examen, aucun
   téléversement en cours.
2. **Position de contrôle des exportations inchangée.** 3.5.0 n'ajoute aucune
   cryptographie (profils de serveurs, sonde de connexion, collage du
   presse-papiers, dialogues et raccourcis, traductions FR/ES des Paramètres,
   barres flottantes). `ITSAppUsesNonExemptEncryption` reste `false` ;
   **l'attestation ANSSI 34842510 reste valable**.
3. **Les déclencheurs de copie du §5 ont tourné et ont été publiés le jour
   même.** `site/how-to/index.html` et `site/how-to/fr/index.html` (texte
   visible **et** étape 1 du JSON-LD) ainsi que `site/llms.txt` §iOS indiquent
   3.5.0 / 2026-12-31 ; le how-to pointe vers `visualtalk-server-3.5.0.zip`
   (`6c1cc4978777…`), le zip 3.4.4 a disparu, et la page Téléchargements a été
   régénérée pour le tag (`build-downloads-page.py --tag v3.5.0`, 9 actifs
   bureau + le zip serveur). `pnpm cf:site` a tourné ; les pages **en ligne**
   ont été récupérées ensuite (how-to EN+FR texte + JSON-LD, `llms.txt`,
   `/downloads/`, et le SHA-256 du zip en ligne = `SHA256SUMS.txt`).
4. **Play inchangé.** La fiche publique renvoie toujours **HTTP 404** :
   3.5.0 (`3050000`) est sur le canal de test fermé (Alpha) et la demande
   d'accès à la production déposée le 2026-12-23 est toujours en cours d'examen.

**État au 2026-12-28 — iOS 3.4.4 est en ligne (téléversée, approuvée et publiée
le même jour), donc la condition préalable « rien en cours » de la migration est
à nouveau remplie.** Ce n'est pas un changement de conformité ; consigné ici
parce que cette section porte la question *ce qui est réellement en vente*, et
parce que l'absence de tout vol en cours est ce qui rend la migration vers
l'organisation planifiable.

| Champ | Valeur |
| --- | --- |
| `version` | **3.4.4** en fr, de, us, gb, ca |
| `currentVersionReleaseDate` | **2026-12-28T23:19:25Z** (les cinq) |
| `releaseDate` | **2026-12-11** pour fr/de (première disponibilité là-bas), 2026-11-23 ailleurs — jamais une date de version |
| `sellerName` | **AHMED KATEB GHEMARI** — inchangé, ce que `apple-org-migration.md` doit corriger |
| Livraison | UUID Transporter `cd82e6df-aa6c-4bd1-908d-82beba2c223c`, 2026-12-28T10:37:41Z (11:37 locale) ; IPA 7 858 561 o, MD5 `9ecf987e8af3af65b2c37762702440aa` |

1. **La condition de la migration est remplie.** soumettre → publier → migrer :
   l'IPA a été livrée à 11:37 locale, rattachée à la fiche 3.4.4, soumise, puis
   **publiée à 23:19:25Z** (00:19 le 29 à Paris) ; aucune version n'est en examen
   et aucun build n'est en cours de téléversement. Le feu vert du §4c peut être envoyé. La
   **déclaration DSA pour la société** doit toujours être déposée à nouveau après
   la migration (Apple, 2026-12-21) et les 27 États membres peuvent redevenir
   invisibles pendant son examen — 18 jours dans le précédent 2026-11-23 →
   2026-12-11.
2. **Position de contrôle des exportations inchangée.** 3.4.4 n'ajoute aucune
   cryptographie : un avertissement de réseau local sur les invitations, et
   `NSAllowsArbitraryLoads` dans les deux plists pour que l'iPhone/l'iPad
   joignent un serveur auto-hébergé à une adresse privée (ADR 0021 — un réglage
   App Transport Security, pas un chiffrement). La règle de clair du serveur
   d'émission des jetons d'invité, le chiffrement média DTLS-SRTP et
   `ITSAppUsesNonExemptEncryption=false` (décision du dirigeant du 2026-12-08)
   sont intacts : **l'attestation ANSSI 34842510 reste valable**.
3. **La copie publique est mise à jour dans le dépôt, pas encore publiée.**
   `site/how-to/index.html` et `site/how-to/fr/index.html` (texte visible **et**
   étape 1 du JSON-LD) ainsi que `site/llms.txt` §iOS indiquent désormais
   3.4.4 / 2026-12-28 ; **`pnpm cf:site` reste l'étape du dirigeant**, et tant
   qu'elle n'a pas tourné les pages en ligne annoncent encore 3.4.3.
4. **Play inchangé.** La fiche publique renvoie toujours **HTTP 404**
   (revérifié le 2026-12-30) : 3.4.4 n'est que sur le canal de test fermé et
   l'accès à la production est toujours en cours d'examen depuis le 2026-12-23.

**État au 2026-12-24 — iOS 3.4.2 est en ligne, et la condition préalable « rien
en cours » de la migration est remplie.** Ce n'est pas un changement de
conformité ; consigné ici parce que cette section porte la question *ce qui est
réellement en vente*, et parce que c'est le fait qui débloque la migration vers
l'organisation.

| Champ | Valeur |
| --- | --- |
| `version` | **3.4.2** en fr, de, us, gb, ca, es, it, be, ch |
| `currentVersionReleaseDate` | **2026-12-24T05:38:20Z** (les neuf) |
| `releaseDate` | **variable selon la vitrine** : 2026-12-11 pour fr/de (le jour de l'ouverture UE), 2026-11-23 pour us/gb/jp. C'est la *première disponibilité dans cette vitrine*, ni une date de version ni une constante mondiale |
| `sellerName` | **AHMED KATEB GHEMARI** — inchangé, ce qui est précisément ce que `apple-org-migration.md` doit corriger |
| Soumission ASC | `7700aadb-6887-49ce-a1a5-5af649ecf5d7`, approuvée le 2026-12-23, publiée le 2026-12-24 |

1. **La condition de la migration est remplie.** La séquence retenue était
   soumettre → publier → migrer ; 3.4.2 étant publiée, aucune version n'est en
   examen, aucun build n'est en cours de téléversement et aucun profil n'arrive à
   échéance : le feu vert du §4c peut être envoyé. La **déclaration DSA doit
   toujours être déposée à nouveau pour la société** après la migration (Apple,
   2026-12-21), et les 27 États membres peuvent redevenir invisibles pendant son
   examen — le précédent 2026-11-23 → 2026-12-11 a duré 18 jours.
2. **Position de contrôle des exportations inchangée.** 3.4.2 n'ajoute aucune
   cryptographie (composeur de chat multiligne, marges de sécurité mobile,
   colonnes de la barre d'outils) et `ITSAppUsesNonExemptEncryption=false` relève
   toujours de la décision du dirigeant du 2026-12-08 — **l'attestation ANSSI
   34842510 reste valable**.
3. **La copie publique est mise à jour dans le dépôt, pas encore publiée.**
   `site/how-to/index.html` et `site/how-to/fr/index.html` (texte visible **et**
   étape 1 du JSON-LD) ainsi que `site/llms.txt` §iOS indiquent désormais
   3.4.2 / 2026-12-24 ; **`pnpm cf:site` reste l'étape du dirigeant**, et tant
   qu'elle n'a pas tourné les pages en ligne annoncent encore 3.4.1.

Coût accepté de faire les choses correctement plutôt que vite : **l'identité de
commerçant reste une personne physique alors que les 27 États membres sont déjà
en ligne** (depuis le 2026-12-11), donc rien n'est perdu à avancer sereinement —
la fiche reste en vente pendant la migration. La seule exposition
réelle dans l'intervalle est que les coordonnées de commerçant publiées sur les
fiches de l'UE sont celles de la personne physique ; vérifier ce bloc une fois
dans un navigateur (`apps.apple.com/fr/app/visualtalk/id6821962299`), puis suivre
les phases.

**État au 2026-12-09 — toujours « en examen » après 16 jours ; l'incohérence
entité/adresse est la cause probable du blocage (constat du dirigeant, ajout du
2026-12-09 — REMPLACÉ par le refus du 2026-12-10 ci-dessus ; conservé pour
mémoire).** Constaté sur la page Business : déclaration de commerçant DSA
inchangée depuis le 2026-11-23, Paid Apps Agreement « Processing » (mise à jour
bancaire, gel de 24 h), compte bancaire `Miradata SAS` / pays France / devise
bancaire EUR / devise de redevances USD « Processing », les deux formulaires
fiscaux américains « Active », 175 pays proposés. Lecture : l'état
bancaire/contractuel ne retient **pas** les 27 États membres — l'application CE
gratuite relève du Free Apps Agreement (actif), donc le traitement du Paid Apps
Agreement ne conditionne que le dossier Pro. **La déclaration de commerçant DSA
reste le seul verrou UE.**

Cause probable identifiée : trois enregistrements d'entité se contredisent.
**L'entité légale et l'adresse au niveau du compte sont celles de la personne
physique** (inscription individuelle, adresse personnelle aux Lilas —
volontairement non consignée dans ce fichier public), **le document fourni pour
la vérification d'adresse est le Kbis** de Miradata à son siège social
(12 rue Jacques Catric, 93260 Les Lilas — §1), et **l'entité déclarée comme
commerçant est Miradata** (RCS Bobigny 849 735 311). Apple vérifie un
document au regard de l'adresse saisie sur le *compte* : un Kbis nommant une
autre entité à une autre adresse ne peut pas vérifier l'adresse d'un compte
individuel, et un compte individuel ne peut pas déclarer une société comme
commerçant. Deux chemins cohérents — l'un des deux doit être choisi :

- **A — vérifier la personne physique (rapide) :** téléverser un document à
  l'adresse du *compte* au nom du titulaire (document de greffe, puis facture
  d'énergie / avis d'imposition ; relevé bancaire seulement en dernier
  recours). Conséquence, déjà assumée plus haut : la page produit UE affiche
  publiquement le nom et **l'adresse personnelle** de la personne physique,
  alors que `EULA` / `EULA-PRO` / `PRIVACY.md` nomment Miradata.
- **B — finaliser l'inscription « organisation » de Miradata**
  (D-U-N-S), transférer l'application, déclarer la société comme commerçant.
  Plus lent, la fiche reste en ligne pendant le transfert, et c'est le seul
  chemin qui rend la page produit cohérente avec tous les documents juridiques
  de ce dépôt. Il supprime aussi l'incohérence de titulaire du compte bancaire
  (`Miradata SAS` sous une inscription individuelle).

Relance : répondre au dossier 103022306619 (ou ouvrir un dossier ASC sous
*Agreements, Tax, and Banking*), en citant l'**Apple ID de l'application** —
App Store Connect → *App Information*, également visible dans l'URL après
`/apps/` — ainsi que la date de dépôt du 2026-11-23 et le téléversement du
2026-12-08. (Attention : `docs/application-35979941.pdf` et
`docs/attestation-dossier-35979941.pdf` sont des documents de l'**État français**
émis par `demarche.numerique.gouv.fr` ; 35979941 est un numéro de dossier
administratif, **pas** un identifiant Apple — il avait été écrit par erreur dans
ce dossier le 2026-12-09 et ne doit pas être cité à Apple.) **Relance envoyée le
2026-12-10** via le formulaire de contact du support développeur (l'e-mail DSA
d'Apple est une adresse no-reply ; ce formulaire ouvre un *nouveau* dossier à
chaque fois) → **dossier 103029271288**. Suivre les deux numéros : la réponse
citera le nouveau. La disponibilité est une
étape **distincte** par application, que l'approbation DSA n'exécute pas à
votre place — revérifier `Pricing and Availability → App Availability →
Countries and Regions` : les 27 États membres plus le monde moins CN/RU/BY
(note du 2026-11-23 : seuls ~15–17 territoires avaient été sélectionnés).

**Symptôme au niveau de l'application — et le point d'entrée introuvable
(2026-12-09, deuxième capture).** `Pricing and Availability → App Availability`
affiche **146 pays ou régions** (le compte en propose 175, donc 29 sont
désélectionnés au niveau de l'application) et marque **chaque ligne de l'UE d'un
✗ « Trader Status Not Provided »**, info-bulle *« Trader status is required for
distribution on the App Store in the European Union. »* Cette formulation n'est
**pas** celle du niveau compte (`In Review`), et **aucun contrôle éditable** n'est
visible pour fournir ou re-soumettre le statut de commerçant d'un dossier
d'application : Business → Agreements n'a pas ce champ, Compliance → Digital
Services Act est en lecture seule, `App Information` n'en a pas, `Pricing and
Availability` ne modifie que les territoires, et **`App Compliance`** (nouvelle
entrée de barre latérale, badgée « New ») est le seul candidat non exploré.
Deux lectures restent ouvertes — (a) une étape de confirmation par application
manquante, (b) un affichage ASC d'une déclaration en attente comme « non
fournie » — **et c'est (b) : l'e-mail de refus du 2026-12-10 et le lien
`Complete Compliance Requirements` de la bannière rouge sont la surface de
soumission, et les lignes par application ne font que refléter l'état du
compte.** Séquence voie B et message à Apple :
`docs/apple-org-migration.md`. À noter aussi : la page propose encore
**Set Up Pre-Order**, qu'ASC n'affiche normalement que pour une application non
publiée ; le dossier est peut-être dans un état inattendu, à faire vérifier par
Apple.

## 6. App Store Connect — réponses chiffrement (dossier Pro)

Déclaration du build actuel (définie dans `src-tauri/Info-pro.plist`) :
`ITSAppUsesNonExemptEncryption = NO` — posture **exempt grand public**.
**Décision du dirigeant du 2026-12-08**, remplaçant la règle du 2026-10-19
« déclarer YES jusqu'à confirmation du conseil » (jour où cette bascule avait
d'abord été faite, puis annulée).

Ce que NO affirme : le chiffrement de Pro est limité à des usages exemptés —
algorithmes standard **publiés** (NIST/IETF) issus de crates RustCrypto
publiques, aucun chiffrement propriétaire ni non standard, cf. §2 — soit le
régime grand public de la Note de la Catégorie 5 Partie 2 / type 5D992. Rien
n'a changé dans le binaire ; la revendication repose sur notre propre analyse
du §3, **pas** sur un avis du conseil, qui n'existe pas encore. Cette
exposition est assumée par le dirigeant et consignée ici.

Questionnaire ASC (App Encryption Declaration) avec NO :
1. « Votre application utilise-t-elle du chiffrement ? » → **Oui.**
2. « Est-il limité à des usages exemptés ? » → **Oui — exempt grand public**
   (algorithmes standard publiés uniquement, cf. §2).
3. « Utilise-t-elle du chiffrement propriétaire ou non standard ? » →
   **Non.**

**Quand le questionnaire apparaît.** Avec `<false/>` dans l'`Info.plist` de
l'application compilée, App Store Connect considère le build comme déclarant
l'absence de chiffrement non exempté et n'affiche pas le questionnaire de
conformité à l'exportation à chaque soumission. Les trois réponses ci-dessus
sont ce qu'affirme ce `NO`, et ce qu'il faut donner chaque fois qu'App Store
Connect pose la question — par exemple pour une archive compilée avant le
2026-12-08, dont la clé embarquée est encore `<true/>` (elle doit alors être
déclarée YES, Q2 « Non »).

**Chemin de retour — à utiliser si le conseil n'est pas d'accord.** Un
élément reste dû : un avis écrit soit (a) que le produit n'est **pas soumis à
l'EAR** (conclusion de compétence du §3 — issue attendue pour un logiciel
d'origine française construit à partir de cryptographie open source publiée),
soit (b) l'éligibilité grand public/exempte (Note de la Catégorie 5 Partie 2 /
type 5D992). S'il arrive et contredit cette déclaration : remettre
`Info-pro.plist` à `<true/>`, répondre « Non » à la Q2, et recompiler avant le
téléversement suivant. YES reste livrable en l'état — il n'ajoute que des
questions de questionnaire.

*L'ancienne seconde condition — « rapport d'auto-classification BIS déposé » —
reste SUPPRIMÉE : selon le §3, ce rapport est rétrospectif, ne s'applique que
si le produit est soumis à l'EAR, et ne conditionne ni la sortie ni la
déclaration Apple.*

**Règle de soumission :** ne téléverser qu'une archive compilée **après** le
2026-12-08, pour que son `Info.plist` embarque `<false/>`. Une archive Pro
antérieure déclare encore YES et doit être déclarée YES (Q2 « Non ») si elle
est téléversée.

Dossier Community Edition : conserver `ITSAppUsesNonExemptEncryption = NO`
— le binaire CE ne contient aucune cryptographie personnalisée ; la sécurité
du transport provient du TLS/DTLS de la plateforme (exemption Apple :
limité au chiffrement de l'OS / usage exempt).

## 7. Fiche d'informations du dirigeant — éléments encore requis (TBD)

- [x] Date de première mise à disposition prévue (dirigeant, 2026-10-19) :
      sortie mondiale simultanée, la semaine suivant l'approbation App
      Review — le plus tôt possible (soumission visée dans la fenêtre
      Phase 3 de décembre 2026), **sous réserve des exclusions
      territoriales du §5** (Chine continentale recommandée exclue ;
      Russie/Biélorussie TBD via le conseil). Condition bloquante :
      la formalité française est **accomplie** (attestation ANSSI,
      dossier n° 34842510, 2026-10-20) ; la condition restante avant
      la première mise à disposition dans TOUT territoire est la position
      export UE/SBDU (§4). La confirmation EAR du conseil (§3) n'est plus
      une condition de sortie : c'est une vérification rétrospective de la
      déclaration Apple déjà déposée (§6) — et le rapport BIS ne
      conditionne jamais la sortie (§3).
- [x] Déclaration de moyen de cryptologie ANSSI déposée et **attestation
      reçue** (dossier n° 34842510, du 2026-10-20). Ne couvre les versions
      futures que tant que les caractéristiques cryptologiques sont
      inchangées ; distribution hors UE renvoyée au SBDU (§4). À faire
      (dirigeant) : archiver le PDF de l'attestation dans `~/Backups/`
      puis hors machine.
- [x] Exclusions territoriales confirmées à la soumission :
      désélectionner la Chine continentale dans la disponibilité ASC
      (recommandation §5 — à confirmer par le dirigeant) ; décision
      Russie/Biélorussie par le conseil.
- [x] Statut de commerçant DSA approuvé pour le dossier (Compliance →
      Digital Services Act) avant soumission ; les 27 États UE restent
      bloqués tant que non (leçon du blocage iOS CE du 2026-11-23 ; voir
      §5). **Satisfait en pratique le 2026-12-11** — l'application est
      listée dans les boutiques FR/DE. L'état de la ligne Console elle-même
      n'a pas encore été relevé (voir le bloc du 2026-12-11 au §5).
- [x] Confirmation que les crates RustCrypto sont les seuls composants
      cryptographiques du binaire Pro (vérifié via `cargo tree`, cf. §2 ;
      `ring` présent uniquement comme TLS transitive).
- [ ] Prévisions annuelles de volumes/chiffre d'affaires (certains
      formulaires le demandent ; les plateformes fournissent aussi les
      données de ventes).
- [ ] Engagement d'un conseil pour : la confirmation de la compétence EAR
      (§3), la position export UE/SBDU (§4) et une relecture rétrospective
      de la déclaration Apple NO déjà déposée (§6). La déclaration française
      est déjà déposée et attestée ; les pièces d'auto-classification BIS
      sont pré-rédigées et EN ATTENTE (§3) dans l'attente de la décision du
      conseil sur la compétence.
      E-mails prêts à envoyer (FR + EN) avec le périmètre à prix
      forfaitaire, les questions de filtrage, l'échéance de fin novembre
      et la checklist d'envoi : `docs/counsel-engagement-email.md`
      (périmètre mis à jour le 2026-10-20). Premiers contacts : CCI /
      guichet Team France Export, puis 2–3 cabinets spécialisés en
      contrôle des exportations.
- [x] Point de décision YES vs NO : **bascule à NO** (dirigeant,
      2026-12-08), remplaçant la règle du 2026-10-19 « YES jusqu'à
      confirmation du conseil » : la revendication d'exemption grand public
      (Note Cat. 5 Partie 2 / type 5D992) est déclarée sur la base de notre
      propre analyse du §3. Risque assumé par le dirigeant et consigné dans
      le commentaire du plist + §6. L'avis écrit du conseil reste dû, en
      vérification rétrospective — un avis contraire déclenche le chemin de
      retour du §6 vers `YES`. **Recompiler le bundle Pro après ce
      changement** pour que l'archive téléversée porte `<false/>`.

## 8. Références

- 15 CFR §734.3(b)(3) (logiciels publiés non soumis à l'EAR), §740.17
  (License Exception ENC, grand public), §742.15, Supplement No. 8 to
  Part 742 (rapport d'auto-classification grand public), Supp. 1 to
  Part 740.
- Règlement UE 2021/821 (biens à double usage), Catégorie 5 Partie 2.
- Apple : documentation développeur « Export Compliance — App Encryption
  Declaration ».
- Ce dépôt : `src-tauri/e2ee-pro/e2ee.rs` (privé, ignoré par git),
  `src-tauri/Info-pro.plist`, `src-tauri/tauri.pro.conf.json`,
  `EULA-PRO` §8 (clause de conformité export présentée aux utilisateurs).

