# Test VisualTalk — fiche pour le service informatique

**But :** essai de 45 minutes de notre logiciel de visioconférence, sur **notre**
matériel. Nous ne touchons pas à vos postes ni à vos serveurs.

**Date :** ____________________  **Heure :** ____________  **Salle :** ______________
**Contact sur place :** ____________________  **Téléphone :** ____________________

---

## 1. En résumé

Nous venons avec :

- 1 PC portable **Windows** (il fait serveur + client),
- 2 à 4 **téléphones Android** (les nôtres),
- l'application déjà installée.

Nous avons besoin de :

- une **prise électrique**,
- le **Wi-Fi** du site (voir §2),
- une table pour 3 à 5 personnes.

Nous n'avons besoin d'**aucun** accès à vos serveurs, vos fichiers, vos comptes ou
votre réseau interne.

---

## 2. Les 6 questions à confirmer (OUI / NON)

| # | Question | Réponse |
| --- | --- | --- |
| 1 | Le Wi-Fi (visiteur ou interne) donne une adresse IP à un PC portable **et** à un téléphone ? (DHCP) | ☐ OUI ☐ NON |
| 2 | Deux appareils connectés à ce Wi-Fi **peuvent communiquer entre eux** ? (pas d'« isolation des clients », pas de VLAN séparé) | ☐ OUI ☐ NON |
| 3 | Le Wi-Fi autorise les connexions **UDP** entre appareils ? (nécessaire pour l'audio et la vidéo) | ☐ OUI ☐ NON |
| 4 | Un pare-feu ou un proxy bloque-t-il les connexions **entre postes** du même Wi-Fi ? | ☐ OUI ☐ NON |
| 5 | Pouvez-vous autoriser, **entre appareils du même Wi-Fi uniquement** : TCP 7880, TCP 7881, UDP 7882, TCP 7883 ? | ☐ OUI ☐ NON |
| 6 | Le **partage de connexion 4G** d'un téléphone est-il autorisé dans le bâtiment, si le Wi-Fi ne convient pas ? | ☐ OUI ☐ NON |

**Si les réponses 1 et 2 sont OUI, le test a toutes les chances de fonctionner.**
Les points 3 à 6 servent seulement à éviter les mauvaises surprises.

---

## 3. Test sur place (2 minutes, au début du rendez-vous)

1. Nous connectons le PC et un téléphone au Wi-Fi.
2. Nous relevons l'adresse IP du PC (exemple : `192.168.1.42`).
3. Depuis le navigateur du téléphone, nous ouvrons `http://<IP du PC>:7880`.
4. Si la page répond → tout est prêt.
5. Si la page ne répond pas → il s'agit de l'isolation des clients ou du pare-feu
   (questions 2, 4 et 5 ci-dessus).

Ce test ne demande aucune action de votre part. Il sert juste à savoir en 2 minutes
si le Wi-Fi convient.

---

## 4. Si le Wi-Fi ne convient pas

Nous utilisons un **partage de connexion 4G** (notre téléphone) et connectons le PC
et les téléphones de test dessus. La réunion ne passe pas par Internet : elle reste
locale. Internet n'est utile que pour installer l'application, ce que nous faisons
**avant** de venir.

---

## 5. Ce que nous n'utilisons pas

- Pas de cloud, pas de compte, pas d'inscription.
- Pas d'accès à vos fichiers, mails, contacts ou systèmes internes.
- Pas d'installation sur vos postes.
- Pas de droits administrateur demandés.
- Les données de l'essai restent sur notre PC et sont supprimées après.

---

## 6. Si vous voulez tester avec vos propres téléphones (optionnel)

C'est possible, mais il faut **installer l'application 3 jours avant** (nous
envoyons un lien d'installation). Dites-le-nous à l'avance.
Sinon, nos téléphones suffisent : rien à installer chez vous.

---

## 7. Réponse

Un simple retour par mail avec les réponses aux 6 questions suffit.
Merci !

---

## EN — short version (for your own reference)

- We bring our own Windows laptop (server + client) and 2–4 Android phones, app
  pre-installed. We need power, a table, and the Wi-Fi.
- Key questions: (1) DHCP on the Wi-Fi? (2) can two devices on it reach each
  other, i.e. no client isolation / no separate VLAN? (3) is UDP allowed between
  them? (4) any firewall/proxy blocking peer-to-peer? (5) can they allow TCP
  7880, TCP 7881, UDP 7882, TCP 7883 locally? (6) is a 4G hotspot allowed?
- Acceptance test: from a phone browser, `http://<laptop-IP>:7880` must answer.
  If it does not, it is client isolation or the firewall.
- No cloud, no accounts, no access to their systems, no admin rights, nothing
  installed on their machines. Fallback: our own 4G hotspot.
- Their own phones are optional and need the app installed 3 days ahead.