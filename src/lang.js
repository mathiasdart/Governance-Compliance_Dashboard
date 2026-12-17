let language = 'fr';
try {if(localStorage.getItem('kerova.language')==='en')language='en'}catch{}
const labels = {
 "Édition":"Edit workbook",
 "Modifiez les cellules, puis appliquez les changements au tableau de bord.":"Edit cells, then apply your changes to the dashboard.",
 "Ligne à corriger":"Check row",
 "Exemple fictif KEROVA":"KEROVA demo data",
 "Télécharger le modèle Excel":"Download Excel template",
 "Verdicts saisis dans Excel":"Manual verdicts from Excel",
 "Les verdicts proviennent de la colonne J. Le graphique porte sur les actions au statut Fait. Un verdict vide reste non vérifiable.":"Column J supplies the verdicts. The chart covers actions marked Fait. Blank verdicts are unverifiable.",
 'successeur à confirmer':'successor to be confirmed',
 'Contrôle':'Check','Carte d’identité':'AI profile','Fiche':'Profile','Critique':'Critical','Suivi':'Monitor','Fermer':'Close',
 'Recherche globale':'Global search','Toutes les entités · recherche locale par mots-clés':'All entities · local keyword search',
 'Lignes correspondantes · 60 maximum':'Matching source rows · up to 60',
 'Aucune preuve correspondante. Essayez un identifiant, un fournisseur ou un mot-clé du classeur.':'No evidence found. Try an ID, supplier or keyword from the workbook.',
 'Aucun résultat dans cette sélection.':'No results for this selection.',
 'Voir les comptes de service':'View service accounts',
 'Périmètre local uniquement. Les actions groupe restent visibles dans « Toutes les entités ».':'Local scope only. Select “All entities” to see group-wide actions.',
 'Données originales et propositions du groupe · ouvrir une ligne pour le détail.':'Original data and group proposals · open a row for details.',
 'Choix de la feuille':'Select worksheet','Méthode de contrôle':'Review method','Classeur de démonstration ↓':'Download demo workbook ↓','Extrait de la ligne':'Original row excerpt',
 'Changements':'Changes','Comparaison avec l’import précédent':'Changes since the last import',
 'Règle absente':'No rule available','Définir un contrôle.':'Define a check.','À décider':'Pending decision','Données à préciser':'Data to confirm','À documenter':'Evidence required',
 'IA-07 signale une absence de liaison. Vérifier la version actuelle.':'IA-07 indicates a missing link. Check the current version.',
 'APP-21 indique une absence de liaison au CRM.':'APP-21 shows no CRM connection.',
 'Projection brute avant coûts nouveaux · Contrats_externes N41–N51':'Gross estimate before new costs · Contrats_externes N41–N51',
 'Voir les preuves pour chaque verdict.':'Review the evidence for each verdict.',
 'Contrat':'Contract','Classeur limité à 15 Mo.':'Workbook size limit is 15 MB.','Classeur décompressé trop volumineux.':'Uncompressed workbook too large.',
 'Ligne hors limites.':'Row out of bounds.','Plan vide ou identifiants en double.':'Empty plan or duplicate IDs.',
 'Structure XLSX non reconnue.':'Unrecognised XLSX structure.','XML illisible.':'Unreadable XML.',
 'Onglet absent ou structure incompatible':'Missing sheet or incompatible structure',
 'Pièces et lignes sources':'Evidence · original workbook rows',
 'Cible indisponible ou incomplète. Valeurs enregistrées dans le classeur.':'Target missing or incomplete. Figures come from the saved workbook.',
 'Parti':'Left','Montant cible':'Target amount',
};
const patterns=[
 [/^(\d+) en cours$/, '$1 in progress'],[/^(\d+) hors registre à vérifier$/, '$1 unregistered for review'],
 [/^(\d+) sur (\d+) salariés$/,(_,a,b)=>a+' of '+Number(b).toLocaleString('en-GB')+' employees'],
 [/^Sur les (\d+) actions déclarées faites$/, 'Based on $1 actions marked complete'],
 [/^(\d+) résultat(s?)$/,'$1 result$2'],[/^Parti le /,'Left on '],
 [/^Voir les changements /,'View changes '],[/^Import réussi · (\d+) changements détectés$/,'Import successful · $1 changes detected'],
 [/^(\d+) usages candidats à rapprocher du registre.*$/,'$1 candidate uses to match against the register. Multiple records may describe the same use.'],
 [/^Un service reste associé à un responsable parti\. /,'A service account is still assigned to a former employee. '],
 [/^(\d+) formations terminées sur (\d+) salariés \(([^)]+)\)\. (\d+) inscriptions\.$/,'$1 of $2 employees completed training ($3). $4 enrolled.'],
 [/^(\d+) comptes humains sans MFA sur (\d+) dans.*$/,'$1 of $2 human accounts in the sample lack MFA, including shared accounts.'],
 [/^(\d+) comptes personnels montrent.*$/,'$1 personal accounts show activity more than 48 hours after departure. Service accounts are counted separately.'],
 [/^(\d+) achats ou remboursements sans correspondance.*$/,'$1 purchases or reimbursements lack an explicit supplier match. Investigate before concluding a contract is missing.'],
 [/^Zoom US compte (.+) licences pour (.+)\. Écart d’usage à expliquer\.$/,'Zoom US has $1 licences. $2. Investigate the usage gap.'],
 [/^Fin de support annoncée le (.+)\. La cible.*$/,'Support ends on $1. The proposed budget does not confirm renewal.'],
 [/^Contrat (\S+) · réversibilité à vérifier$/,'Contract $1 · check exit options'],
 [/^(\d+) inscrits\. Seules.*$/,'$1 enrolled. Only completed courses count towards this rate.'],
 [/^(\d+) inscrits$/,'$1 enrolled'],[/^(\d+) usages candidats hors registre$/,'$1 potential unregistered AI uses'],
 [/^(\d+) comptes humains utilisés après le délai de 48 h$/,'$1 human accounts used more than 48 hours after departure'],
 [/^(\d+) sur (\d+) comptes humains sans MFA$/,'$1 of $2 human accounts without MFA'],
 [/^Services associés à un départ /,'Services linked to former staff '],[/^(\d+) service\(s\) à réattribuer$/,'$1 service accounts to reassign'],
 [/^(\d+) écarts sur (\d+) déclarées faites$/,'$1 gaps among $2 actions marked complete'],
 [/^(.+) k€ par an\s*→ (.+) k€ en cible$/,'€$1k per year → €$2k target'],
 [/^(.+) k€ par an$/,'€$1k per year'],
 [/^Réduction brute potentielle de (.+) k€ sur la sélection\..*$/,'Potential gross reduction of €$1k for this selection. Excludes payroll and new costs. Figures come from the saved workbook.'],
 [/^(.+) k€ de dépenses annuelles$/,'€$1k annual spend'],[/^(\d+) contrats$/,'$1 contracts'],[/^hors notes de frais$/,'excluding expense claims'],
 [/^(.+) k€ hors remise$/,'€$1k without discount'],[/^(.+) k€ avec remise$/,'€$1k with discount'],
 [/^(.+) ETP en cible$/,'$1 target FTEs'],[/^(.+) ETP déclarés$/,'$1 reported FTEs'],[/^hypothèses en lignes 36 à 44$/,'assumptions in rows 36–44'],
 [/^(.+) k€\/an$/,'€$1k per year']
];
function english(s){
 if(Object.hasOwn(labels,s))return labels[s];
 if(Object.hasOwn(EN,s))return EN[s];
 if(s.endsWith(' ↗'))return english(s.slice(0,-2))+' ↗';
 if(s.startsWith('Contrat ')||s.includes(' k€ par an ')){
  for(const [re,sub] of patterns)if(re.test(s))return s.replace(re,sub);
 }
 for(const sep of [' — ',' · ',' → '])if(s.includes(sep))return s.split(sep).map(english).join(sep);
 for(const [re,sub] of patterns)if(re.test(s))return s.replace(re,sub);
 return s
}
function tr(v){
 const s=String(v);
 if(language==='fr')return s;
 const key=s.trim();
 return key?s.replace(key,()=>english(key)):s;
}
function translateView(root){
 if(language==='fr')return;
 const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
 while(walker.nextNode()){
  const n=walker.currentNode;
  if(!n.parentElement.closest('details,svg,.original'))n.data=tr(n.data)
 }
 for(const e of root.querySelectorAll('[aria-label]'))e.setAttribute('aria-label',tr(e.getAttribute('aria-label')))
}
function setLanguage(lang){
 language=lang==='en'?'en':'fr';
 try{localStorage.setItem('kerova.language',language)}catch{}
 document.documentElement.lang=language;
 const en=language==='en';
 document.title='KEROVA · '+(en?'Compliance dashboard':'Pilotage de la conformité');
 by('q').placeholder=en?'Search actions, AI uses or accounts…':'Rechercher un contrôle, un agent, un compte…';
 by('q').setAttribute('aria-label',tr('Recherche globale'));
 by('importer').innerHTML=icon('Upload',16)+tr('Importer Excel');
 by('demo').innerHTML=icon('Play',15)+tr('Mode jury');
 document.querySelector('aside small').textContent=tr('PILOTAGE GROUPE');
 document.querySelector('.base span').textContent=en?'●   Offline mode':'●   Mode hors ligne';
 document.querySelector('.base button').textContent=en?'↻   Reload demo':'↻   Recharger le cas';
 by('languages').setAttribute('aria-label',en?'Language':'Langue');
 for(const b of by('languages').children)b.setAttribute('aria-pressed',String(b.lang===language));
 by('toast').textContent='';
 if(m)render()
}
