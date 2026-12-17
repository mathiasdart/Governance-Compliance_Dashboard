# KEROVA | Governance & Compliance Dashboard

Tableau de bord bilingue hors ligne du groupe 3 pour suivre les actions de conformité, les usages IA, les accès et les contrats.

Ouvrir KEROVA.html avec un navigateur récent. Aucune installation pour la démo.
Le classeur du cas est inclus dans la page et fourni séparément pour les réimports.
Les documents PDF sont regroupés dans Annexes.pdf. Les versions individuelles
permettent de joindre chaque pièce au rendu. Annexes.html reste éditable.

Le sélecteur FR / EN en haut de page change la langue sans perdre les filtres ni le classeur chargé. Le navigateur mémorise ce choix si le stockage local est autorisé. Les extraits de preuves, les noms de feuilles et les nouvelles données libres restent dans leur langue d’origine.

## Développement

- src/lang.js et src/en.json gèrent la traduction anglaise du cas.

- src/model.js lit les lignes et applique les règles. Les rapprochements de libellés, identifiants et pays sont propres au modèle pédagogique.
- src/ui.js affiche les vues, le détail des preuves et les recherches. Le mode jury repose sur des intentions prédéfinies et une recherche textuelle.
- src/shell.html et src/style.css définissent la présentation.
- src/fflate.js (fflate 0.8.2) et src/icons.json (Lucide) sont embarqués avec leurs licences.
- Depuis ce dossier, lancer `python3 src/build.py` pour reconstruire KEROVA.html avec Python 3 standard.
- Pour rejouer la recette automatisée, installer dans un environnement de test `python3 -m pip install playwright openpyxl`, puis `python3 -m playwright install chromium` et `python3 test.py`. Les fichiers de simulation sont temporaires. Le dernier compte rendu figure dans tests.txt.

## Limites

L'application ne recalcule pas les formules Excel. Elle lit leurs valeurs enregistrées et recalcule les contrôles métier. Recalculer puis enregistrer les fichiers modifiés avant import. Conserver les en-têtes en ligne 4 et les noms, identifiants, langues et positions du modèle. La comparaison par ligne signale aussi les changements d'ordre. Les dates d'accès sont interprétées à la journée. Le plan est un instantané. Le contrôle 15 fournit des indices de rapprochement à confirmer.

Le prototype traite les données localement et sans authentification. Ne pas publier ce dossier ni y inclure de données réelles. Toute personne recevant le HTML peut extraire le classeur complet. Le consentement à la réutilisation professionnelle relève des quatre membres du groupe.
