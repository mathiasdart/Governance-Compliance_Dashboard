# Governance & Compliance Dashboard

[**Télécharger le modèle Excel vierge**](templates/Dashboard.xlsx?raw=true) · [**Télécharger le dashboard**](app/KEROVA.html?raw=true) · [Voir l’exemple fictif KEROVA](examples/KEROVA.xlsx?raw=true)

Ce tableau de bord bilingue permet de suivre les actions de conformité, les usages IA, les accès, les contrats et la formation. Il fonctionne hors ligne dans un navigateur récent.

## Modifier les données directement dans le HTML

1. Ouvrez le dashboard et choisissez **Édition** dans le menu. Vous pouvez modifier l’exemple fictif, importer un classeur compatible ou cliquer sur **Modèle vierge** pour commencer sans ouvrir Excel.
2. Choisissez un des cinq onglets. Cliquez dans une cellule ou utilisez la barre de saisie pour les textes longs. Vous pouvez coller un bloc de cellules depuis Excel si toute la zone est modifiable. Les champs gris sont protégés.
3. Utilisez **Entrée** pour descendre, **Tab** pour avancer et **Échap** dans une cellule pour rétablir sa dernière valeur appliquée. **Annuler la saisie** supprime les changements en attente dans les cinq onglets.
4. Cliquez sur **Appliquer** pour actualiser le dashboard. Si une valeur est refusée, corrigez-la dans la grille. Le message **Enregistré dans ce navigateur** confirme que le classeur entier sera restauré après F5 au même emplacement, dans le même profil. Les saisies en attente ne sont pas sauvegardées.
5. Cliquez sur **Exporter Excel** avant de fermer la page. Ce bouton applique aussi les changements en attente et télécharge une copie XLSX. Le fichier d’origine reste intact.

Le modèle vierge propose 100 lignes par onglet. Pour commencer, renseignez au minimum l’ID, l’action et le statut dans le premier onglet. Dans KEROVA, les identifiants et les lignes de synthèse sont protégés. Les autres feuilles du classeur sont conservées à l’export.

La grille édite les valeurs. Elle conserve les formules sans les exécuter. Le dashboard recalcule ses propres indicateurs à partir des entrées. Pour actualiser les résultats des formules Excel, notamment les cibles budgétaires de KEROVA, ouvrez la copie dans Excel, recalculez, enregistrez puis réimportez-la.

## Utiliser un fichier Excel existant

1. Téléchargez le fichier HTML et ouvrez-le dans votre navigateur. La dernière sauvegarde locale ou, à défaut, l’exemple fictif KEROVA s’affiche. Utilisez **FR / EN** pour changer de langue.
2. Cliquez sur **Télécharger le modèle Excel** dans la vue d’ensemble. Enregistrez une copie du modèle sous un nouveau nom.
3. Complétez au moins une action dès la **ligne 5**. Conservez les cinq onglets, les en-têtes de la ligne 4 et l’ordre des colonnes. Les cellules jaunes sont à remplir, les bleues contiennent des calculs.
4. Enregistrez le fichier au format XLSX, puis choisissez **Importer Excel**. Vérifiez le nom du fichier et le nombre d’actions affichés. Réimportez après chaque modification.

Un import seul reste temporaire. Cliquez sur **Appliquer** pour le conserver. La sauvegarde locale contient toutes les feuilles du classeur. Sur un poste partagé, utilisez **Recharger le cas** pour la supprimer après export. Un nouvel import confirmé remplace également la session et efface cette sauvegarde. Si le navigateur refuse le stockage ou manque d’espace, exportez avant de recharger. Effacer les données du navigateur supprime la sauvegarde. Le HTML contient les données fictives de KEROVA et le modèle vierge. Ne déposez aucun fichier confidentiel dans ce dépôt.

## Remplir les cinq onglets

| Onglet | Saisie attendue |
| --- | --- |
| Plan_actions_conformite | ID unique commençant par `PA-`, action en C et statut en G. Seul `Fait` compte comme terminé. Choisissez le verdict en J, la criticité en K et indiquez la suite en L. |
| IA_Registre_2025 | Un ID commençant par `IA-` et un usage en C par ligne. Le risque reste à qualifier. |
| Annuaire_comptes | Compte, entité, type et double authentification. Pour un départ, écrivez par exemple `Parti le 01/09/2026` en E et renseignez la date de dernière connexion en G. |
| Contrats_externes | Référence comme `C01`, montant annuel en G et cible facultative en N, en milliers d’euros. |
| Formation_IA | Une ligne par entité avec les effectifs, inscrits et modules terminés en B, C et D. Saisissez 0 si le nombre est nul. |

Pour les filtres pays, terminez le nom des entités par `(NL)`, `(US)`, `(MX)`, `(MA)` ou `(ES)`, par exemple `Équipe (ES)`. Ce suffixe est indispensable pour la formation. Les autres entités restent dans la vue groupe.

**Exemple de première action** — saisissez `PA-01` en A5, `Vérifier les accès` en C5, `Équipe (ES)` en D5, `Fait` en G5 et `Écart` en J5. Après import, la vue d’ensemble compte une action terminée et un écart.

Le modèle propose 100 lignes préparées par onglet. Le dashboard lit les valeurs enregistrées dans le classeur (15 Mo maximum). Recalculez les formules dans Excel avant d’enregistrer.

## Exemple et modèle vierge

Le [cas fictif KEROVA](examples/KEROVA.xlsx) contient 26 onglets. Ses 19 contrôles rapprochent des identifiants et des preuves propres au cas. Les [annexes pédagogiques](docs/Annexes.pdf) décrivent cette démonstration.

Dans le modèle vierge, les verdicts sont saisis manuellement. Sans verdict, une action reste **Non vérifiable**. Le graphique porte sur les actions déclarées faites. Les données d’origine restent dans leur langue de saisie.

## Organisation et développement

| Dossier | Contenu |
| --- | --- |
| [app](app/) | Dashboard autonome prêt à ouvrir |
| [templates](templates/) | Modèle Excel vierge |
| [examples](examples/) | Données fictives de KEROVA |
| [docs](docs/) | Notice, cahier des charges, démonstration et annexes |
| [src](src/) | Import, règles, interface, traductions et script de construction |
| [tests](tests/) | Tests hors ligne et [dernier compte rendu](tests/tests.txt) |

Depuis la racine, reconstruisez le HTML avec Python 3 après toute modification des sources ou des classeurs.

```sh
python3 src/build.py
```

Pour exécuter les tests dans un environnement Python dédié, lancez les commandes suivantes.

```sh
python3 -m pip install playwright openpyxl
python3 -m playwright install chromium
python3 tests/test.py
```

## Licence

La [licence MIT](LICENSE) couvre uniquement le code original. Les classeurs, données embarquées et documents pédagogiques en sont exclus. [fflate](src/fflate-LICENSE) et [Lucide](src/lucide-LICENSE) conservent leurs licences respectives.
