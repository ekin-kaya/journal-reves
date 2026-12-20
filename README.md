# Journal de rêves

Journal de rêves est une application mobile pour noter ses rêves au réveil et les retrouver plus tard. Chaque entrée peut contenir un récit, une date, un type, une tonalité, un niveau de clarté, des personnages et des tags. Les rêves restent sur l’appareil dans une base SQLite.

## Lancer le projet

Il faut Node.js 24 LTS, npm et Expo Go à jour sur le téléphone. Le projet utilise Expo SDK 58, Expo Router et TypeScript.

Dans le dossier du projet après clonage, lance les commandes suivantes.

```bash
npm install
npx expo start
```

Sur Android, scanne le QR code dans Expo Go. Sur iPhone, scanne-le avec l’app Appareil photo et connecte-toi au même compte Expo dans Expo Go et sur l’ordinateur avec `npx expo login`. Le téléphone et l’ordinateur doivent être sur le même Wi-Fi pour une connexion locale. Si le QR code reste bloqué sur l’ouverture du projet, redémarre le serveur avec `npx expo start --tunnel`. [Guide Expo Go](https://docs.expo.dev/get-started/start-developing/)

Pour vérifier le projet sur l’ordinateur, lance `npx tsc --noEmit` et `npx expo lint`. La touche `w` dans le terminal Expo ouvre la version web.

## Fonctionnalités

- **Nouveau rêve** permet de saisir les détails d’un rêve. Le récit et au moins deux tags distincts sont nécessaires pour enregistrer.
- **Journal** affiche les rêves du plus récent au plus ancien. On peut rechercher dans le récit, les personnages et les tags sans tenir compte des majuscules ni des accents. Les filtres par type, tonalité et tag se combinent avec la recherche. L’option **Tous** désactive le filtre choisi.
- **Modifier le rêve** s’ouvre quand on touche une entrée du Journal. Le formulaire retrouve les valeurs enregistrées. La suppression passe par une confirmation avec la possibilité d’annuler.
- L’interface suit le thème clair ou sombre du téléphone.

## Bonus

**Rappels.** L’onglet Rappels permet de choisir une heure et de programmer une notification quotidienne pour penser à écrire son rêve. Changer l’heure remplace le rappel précédent. On peut le désactiver à tout moment. Le téléphone programme la notification localement avec `expo-notifications`. Le réglage est disponible sur Android et iOS. [Notifications locales dans Expo](https://docs.expo.dev/versions/v58.0.0/sdk/notifications/#dailytriggerinput)

**Export et partage.** Depuis la fiche d’un rêve, **Partager le rêve** ouvre le menu de partage du téléphone avec son texte. **Exporter le journal** inclut toutes les entrées, y compris celles masquées par les filtres. Sur le web, les deux actions téléchargent un fichier `.txt`.

## Organisation du code

| Dossier | Rôle |
| --- | --- |
| `src/app` | Routes Expo Router. Les onglets se trouvent dans `(tabs)` et la route `dream/[id].tsx` ouvre un rêve à partir de son identifiant. |
| `src/components` | Formulaire partagé entre création et modification, liste du Journal, filtres et réglage des rappels. |
| `src/data` | `database.ts` définit le schéma SQLite et applique les migrations. `dream-repository.ts` regroupe les requêtes. |
| `src/types` | Types des rêves, des tags et des valeurs du formulaire. |
| `src/lib`, `src/hooks`, `src/constants` | Normalisation du texte, export, rappels et thème. |

### Base SQLite

`SQLiteProvider` ouvre `journal.db` au démarrage. La version du schéma est conservée dans `PRAGMA user_version` pour appliquer les migrations nécessaires à chaque installation.

| Table | Contenu |
| --- | --- |
| `dreams` | Un rêve par identifiant. Elle contient les champs saisis, les dates de création et de modification, les personnages au format JSON et le texte utilisé par la recherche. |
| `tags` | Un tag par identifiant, avec son libellé et sa version normalisée. La version normalisée est unique. |
| `dream_tags` | Table de liaison. Sa clé primaire est la paire `dream_id` et `tag_id`, ce qui empêche d’associer deux fois le même tag à un rêve. |

```mermaid
erDiagram
    dreams ||--o{ dream_tags : "possède des liens"
    tags ||--o{ dream_tags : "est utilisé dans des liens"
```

### Choix et difficultés

- Le formulaire est réutilisé pour la création et la modification. Les écrans appellent le dépôt de données, qui exécute des requêtes paramétrées. La mise à jour d’un rêve et de ses tags se fait dans une seule transaction. À la suppression, SQLite retire les liens du rêve et les autres rêves gardent leurs tags partagés.
- Pour retrouver un tag malgré des différences de casse ou d’accents, le dépôt compare son libellé normalisé. Par exemple, `VOL` réutilise le tag `vol` déjà enregistré. Le menu Tag propose uniquement les tags encore utilisés. Il revient à **Tous** si le tag sélectionné disparaît après une modification ou une suppression.
- La confirmation de suppression est intégrée à l’écran pour fonctionner aussi dans le navigateur. Pour le rappel, le même identifiant sert quand l’heure change, ce qui évite de programmer deux notifications quotidiennes.

## Vérifications

Les essais sur iPhone dans Expo Go ont couvert la conservation des données après fermeture, la modification, la suppression, la recherche et les deux bonus. Le démarrage a aussi été vérifié sur un clone propre après `npm install`. Les commandes TypeScript et ESLint passent.

## Captures d’écran

Les six premières vues montrent l’application sur iPhone dans Expo Go. Les deux dernières montrent la confirmation de suppression et le résultat d’un export dans le navigateur, avec un récit fictif.

| Nouveau rêve en clair | Saisie d’un rêve en sombre |
| --- | --- |
| <img src="docs/captures/nouveau-reve-clair.png" alt="Formulaire de création en mode clair" width="260"> | <img src="docs/captures/nouveau-reve-sombre.png" alt="Formulaire de création rempli en mode sombre" width="260"> |

| Journal en sombre | Recherche par mot-clé |
| --- | --- |
| <img src="docs/captures/journal-sombre.png" alt="Journal en mode sombre avec deux rêves enregistrés" width="260"> | <img src="docs/captures/recherche.png" alt="Le mot ville réduit le journal à un résultat, sous les sélecteurs de filtres" width="260"> |

| Modification d’un rêve | Réglage du rappel |
| --- | --- |
| <img src="docs/captures/modifier-reve.png" alt="Formulaire de modification prérempli" width="260"> | <img src="docs/captures/rappels.png" alt="Écran qui permet de choisir l’heure et d’activer le rappel quotidien" width="260"> |

| Confirmation de suppression sur le web | Fichier texte obtenu après l’export |
| --- | --- |
| <img src="docs/captures/suppression-web.png" alt="Le formulaire affiche les boutons Annuler et Confirmer la suppression" width="260"> | <img src="docs/captures/export-web.png" alt="Fichier texte du journal contenant la date, le type, la tonalité, la clarté, les tags et le récit de démonstration" width="440"> |
