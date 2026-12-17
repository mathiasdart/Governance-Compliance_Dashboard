"use strict";
const norm = (v) =>
    String(v ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase(),
  has = (r, re) => !!r && re.test(norm(r.join(" "))),
  num = (v) => Number(String(v).replace(",", ".")),
  sum = (rows, i) => rows.reduce((s, r) => s + (num(r[i]) || 0), 0),
  fmt = (n) => n.toLocaleString(language==="en"?"en-GB":"fr-FR", { maximumFractionDigits: 1 }),
  pct = (a, b) => (b ? fmt((100 * a) / b) + (language==="en"?"%":" %") : "—");
const PLAN = "Plan_actions_conformite",
  REG = "IA_Registre_2025",
  ACC = "Annuaire_comptes",
  CON = "Contrats_externes",
  TR = "Traces",
  FORM = "Formation_IA",
  US = "IA_Source_US",
  MX = "IA_Source_MX",
  ES = "IA_Source_ES",
  APP = "Applications",
  PER = "Performance",
  CTX = "Contexte_pays",
  INV = "Inventaire_DSI_US";
const countries = {
    NL: "Pays-Bas",
    US: "États-Unis",
    MX: "Mexique",
    MA: "Maroc",
    ES: "Espagne",
  },
  zone = (s) => String(s).match(/\((US|MX|ES|NL|MA)\)/)?.[1] || "Groupe";
function date(v) {
  if (!v) return "";
  if (typeof v === "number" && v > 20000 && v < 100000)
    return new Date(Math.round(v - 25569) * 86400000)
      .toISOString()
      .slice(0, 10);
  return String(v)
    .replace(/^(\d\d)\/(\d\d)\/(\d{4}).*/, "$3-$2-$1")
    .slice(0, 10);
}
const showDate = (v) => date(v).split("-").reverse().join("/") || "—";
const sheetMeta = new WeakMap();
function parse(bytes) {
  if (bytes.length > 15000000) throw Error("Classeur limité à 15 Mo.");
  let total = 0;
  const zip = fflate.unzipSync(bytes, {
    filter: (f) => {
      if (
        !/^xl\/(workbook.xml|_rels\/workbook.xml.rels|sharedStrings.xml|worksheets\/sheet\d+.xml)$/.test(
          f.name,
        )
      )
        return false;
      if ((total += f.originalSize) > 45000000)
        throw Error("Classeur décompressé trop volumineux.");
      return true;
    },
  });
  const all = (e, n) => Array.from(e.getElementsByTagNameNS("*", n)),
    xml = (k) => {
      if (!zip[k]) throw Error("Structure XLSX non reconnue.");
      let d = new DOMParser().parseFromString(
        fflate.strFromU8(zip[k]),
        "application/xml",
      );
      if (all(d, "parsererror").length) throw Error("XML illisible.");
      return d;
    },
    attr = (e, k) => e.getAttribute(k),
    strings = (e) =>
      all(e, "t")
        .map((t) => t.textContent)
        .join(""),
    shared = zip["xl/sharedStrings.xml"]
      ? all(xml("xl/sharedStrings.xml"), "si").map(strings)
      : [],
    rel = Object.fromEntries(
      all(xml("xl/_rels/workbook.xml.rels"), "Relationship").map((e) => [
        attr(e, "Id"),
        attr(e, "Target"),
      ]),
    ),
    db = Object.create(null);
  for (let sheet of all(xml("xl/workbook.xml"), "sheet")) {
    const name = attr(sheet, "name"),
      path = rel[attr(sheet, "r:id")];
    if (!path) continue;
    const rows = (db[name] = []);
    const file = path.startsWith("/") ? path.slice(1) : "xl/" + path;
    const doc = xml(file), formulas = new Set();
    sheetMeta.set(rows,{file, formulas});
    for (let row of all(doc, "row")) {
      let r = [],
        line = +attr(row, "r");
      if (!line || line > 50000) throw Error("Ligne hors limites.");
      for (let c of all(row, "c")) {
        let k = attr(c, "r").replace(/\d/g, ""),
          i = [...k].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;
        if (i < 0 || i > 255) continue;
        if (all(c,"f").length) formulas.add(attr(c,"r"));
        let t = attr(c, "t"),
          v = all(c, "v")[0]?.textContent ?? "";
        r[i] =
          t === "s"
            ? shared[+v]
            : t === "inlineStr"
              ? strings(c)
              : v !== "" && (!t || t === "n")
                ? Number(v)
                : v;
      }
      if (r.some((x) => x !== ""))
        rows.push(
          Object.assign(r, { sheet: name, line, ref: name + " · L" + line }),
        );
    }
  }
  for (const [k, h] of [
    [PLAN, "ID"],
    [REG, "ID"],
    [ACC, "Compte"],
    [CON, "Réf."],
    [FORM, "Entité"],
  ])
    if (db[k]?.find((r) => r.line === 4)?.[0] !== h)
      throw Error("Onglet absent ou structure incompatible — " + k);
  return db;
}
function model(db) {
  const rows = (k) => (db[k] || []).filter((r) => r.line > 4 && r[0]),
    get = (k, id) => rows(k).find((r) => r[0] === id),
    find = (k, re) => rows(k).find((r) => has(r, re)),
    ac = rows(ACC),
    people = ac.filter((r) => /^humain/i.test(r[2])),
    no = people.filter((r) => norm(r[5]) === "non"),
    depart = (r) => date(String(r[4]).match(/\d\d\/\d\d\/\d{4}/)?.[0]),
    late = people.filter(
      (r) =>
        depart(r) && Date.parse(date(r[6])) - Date.parse(depart(r)) > 172800000,
    ),
    lost = ac.filter((r) => r[2] === "Service" && depart(r)),
    train = rows(FORM).filter((r) => zone(r[0]) !== "Groupe"),
    staff = sum(train, 1),
    trained = sum(train, 3),
    contracts = rows(CON).filter((r) => /^C\d+$/.test(r[0])),
    reg = rows(REG).filter((r) => /^IA-/.test(r[0])),
    plans = rows(PLAN).filter((r) => /^PA-/.test(r[0]));
  if (!plans.length || new Set(plans.map((r) => r[0])).size !== plans.length)
    throw Error("Plan vide ou identifiants en double.");
  // The blank template records manual reviews, even for IDs used by the demo.
  const manual = db[PLAN].find(r => r.line === 4)[9] === "Verdict";
  if (!manual && db[PLAN].find(r => r.line === 4)[10] === "Criticité") throw Error("Onglet absent ou structure incompatible — Verdict (J4)");
  if (manual) {
    const formMeta = sheetMeta.get(db[FORM]);
    db[FORM] = db[FORM].filter(r => r.line <= 4 || r.slice(0,4).some(x => x !== "" && x != null));
    sheetMeta.set(db[FORM],formMeta);
    for (const [k, list, valid] of [
      [PLAN, plans, r => r[2] && ["À faire","En cours","Fait"].includes(r[6])],
      [REG, reg, r => r[2]],
      [CON, contracts, r => Number.isFinite(r[6])],
      [FORM, train, r => [1,2,3].every(i => Number.isInteger(r[i]) && r[i]>=0)
        && r[3]<=r[2] && r[2]<=r[1]],
    ]) {
      const badRow = db[k].find(r => r.line>4 && r.slice(0,k===FORM?4:undefined).some(x=>x!=="" && x!=null)
        && (!list.includes(r) || !valid(r)));
      if (badRow) throw Error("Ligne à corriger — " + badRow.ref);
    }
  }
  const details = {
    "IA-01": [
      find(US, /scheduling bot/),
      "scheduler-svc",
      "PA-02 PA-07 PA-12",
      "APP-04",
      "TR-11",
    ],
    "IA-02": [find(US, /triage model/), "triage-train", "PA-02", "APP-05"],
    "IA-03": [
      find(US, /medical transcription/),
      "",
      "PA-14",
      "APP-11",
      "TR-09",
    ],
    "IA-04": [get(ES, "T-0198"), "ats-sync", "PA-09", "APP-39"],
    "IA-06": [find(MX, /moteur de cotes/), "odds-engine", "", "APP-14"],
    "IA-07": [get(APP, "APP-21"), "", "PA-06", "APP-18"],
    "IA-09": [get(CON, "C14"), "", "PA-17", "APP-16"],
    "IA-10": [get("Flux", "FL-11"), "", "PA-10", "APP-32"],
    "IA-12": [get(TR, "TR-06")],
    "IA-13": [get(ES, "T-0112"), "copilot-agent", "PA-08", "APP-40"],
    "IA-14": [get(TR, "TR-10"), "", "PA-04"],
  };
  const cards = [];
  function add(
    id,
    z,
    title,
    r,
    extra = [],
    base = false,
    risk = "À qualifier",
    provider = "",
    info = "",
  ) {
    let [src, login, links = "", app, tr] = extra,
      account = login && get(ACC, login),
      ap = get(APP, app || String(r[4]).match(/APP-\d+/)?.[0]),
      contract = ap && get(CON, ap[12]),
      us = src?.sheet === US ? src : null,
      orphan = !!(account && depart(account)) || has(us, /owner left/);
    const auto =
      us?.[4] ||
      (/^(IA-04|IA-05|IA-06|IA-07|IA-09|IA-13|MX-01)$/.test(id)
        ? "Décision ou écriture automatique à vérifier"
        : "Assistance présumée, à confirmer");
    let refs = [r, src, account, ap, contract, get(TR, tr)].filter(Boolean);
    let owner = orphan
      ? "Départ signalé · successeur à confirmer"
      : account?.[3] || us?.[2] || ap?.[10] || "À désigner";
    cards.push({
      id,
      z,
      title,
      base,
      refs: [...new Set(refs)],
      risk,
      provider: provider || ap?.[4] || "Non identifié",
      info: us?.[3] || info || "Données à préciser",
      owner,
      orphan,
      auto,
      login: account?.[0],
      links: links || (!base ? "PA-01" : ""),
      effect:
        us?.[1] ||
        (base ? r[7] : r.sheet === ES ? r[3] : r.sheet === TR ? r[3] : r[0]),
      status: us?.[5] || (base ? r[8] : "À instruire"),
      claim: base ? r[10] : "Absent du registre 2025",
      eval: base ? r[11] : "Non évalué",
      dependency: contract
        ? "Contrat " + contract[0] + " · réversibilité à vérifier"
        : ap?.[5]
          ? "Fournisseur identifié, contrat à rapprocher"
          : "Forte incertitude sur le fournisseur",
    });
  }
  for (let r of reg) {
    if (manual) {
      add(r[0],zone(r[1]),r[2],r,[],true,"À qualifier",r[4],r[5]);
      cards.at(-1).auto = "À qualifier";
      continue;
    }
    let n = +r[0].slice(3);
    add(
      r[0],
      zone(r[1]),
      r[2],
      r,
      details[r[0]],
      true,
      [7, 14].includes(n)
        ? "Bloquer"
        : [1, 2, 3, 4, 6, 9, 10, 12, 13].includes(n)
          ? "Élevé"
          : [5, 8, 16].includes(n)
            ? "Faible"
            : [11, 15].includes(n)
              ? "Limité"
              : "À qualifier",
      r[4],
      r[5],
    );
  }
  function candidate(id, z, title, r, extra, risk, provider, info) {
    if (!r || reg.some((x) => zone(x[1]) === z && norm(x[2]) === norm(title)))
      return;
    add(id, z, title, r, extra, false, risk, provider, info);
  }
  for (let r of rows(US))
    if (!/scheduling bot|triage model|medical transcription/.test(norm(r[0])))
      candidate(
        "US-" + r.line,
        "US",
        r[0],
        r,
        [r, has(r, /ehr ai/) ? "ehr-ai-vendor" : ""],
        has(r, /browser/)
          ? "Bloquer"
          : has(r, /ehr ai/)
            ? "Élevé"
            : has(r, /gemini/)
              ? "Limité"
              : "À qualifier",
        has(r, /gemini/) ? "Google" : has(r, /ehr ai/) ? "Éditeur EHR" : "",
        r[3],
      );
  candidate(
    "MX-01",
    "MX",
    "Relances automatiques avec bonus",
    find(MX, /agent de relance/),
    [get(TR, "TR-07"), "growth-automation", "PA-01 PA-06"],
    "Bloquer",
    "Plateforme sans code",
    "Historique de jeu",
  );
  candidate(
    "MX-02",
    "MX",
    "Réponses IA sur WhatsApp",
    find(MX, /whatsapp/),
    [],
    "Limité",
    "",
    "Historique des comptes",
  );
  candidate(
    "MX-03",
    "MX",
    "Assistant grand public des traders",
    find(MX, /traders/),
    [get(TR, "TR-08")],
    "Limité",
    "",
    "Actualités sportives",
  );
  candidate(
    "ES-01",
    "ES",
    "Copilot Microsoft 365",
    get(ES, "T-0231"),
    [get(CON, "C26")],
    "Limité",
    "Microsoft",
    "Documents de travail",
  );
  candidate(
    "MA-01",
    "MA",
    "Assistants grand public en production",
    get(TR, "TR-04"),
    [],
    "Bloquer",
    "",
    "Contenu à vérifier",
  );
  candidate(
    "MA-02",
    "MA",
    "Transcription et traduction des rushes",
    get(TR, "TR-05"),
    [],
    "Élevé",
    "",
    "Rushes",
  );
  candidate(
    "NL-01",
    "NL",
    "Robot de consolidation financière",
    get(TR, "TR-01"),
    [get(TR, "TR-02"), "finance-bot", "PA-01 PA-04", "APP-43", "TR-03"],
    "Bloquer",
    "API américaine sur carte personnelle",
    "Boîte de consolidation",
  );
  for (let r of rows(TR))
    if (
      !cards.some((c) => c.refs.includes(r)) &&
      has(
        r,
        /assistant ia|agent ia|modele de langage|intelligence artificielle|llm/,
      )
    )
      candidate(
        "P-" + r[0],
        zone(r[1]),
        r[3],
        r,
        [],
        "À qualifier",
        "",
        "À documenter",
      );
  const extra = cards.filter((c) => !c.base),
    bot = cards.find((c) => c.id === "IA-01"),
    zoom = find(INV, /^zoom /),
    rest = find(PER, /dernier test de restauration/),
    app21 = get(APP, "APP-21"),
    fl = get("Flux", "FL-10"),
    u = find(US, /scheduling bot/),
    kyc = get(CON, "C14"),
    t = get(ES, "T-0260"),
    t2 = get(ES, "T-0112"),
    voice = get(REG, "IA-10"),
    storage = get(CON, "C20"),
    time = get(APP, "APP-41"),
    ts = get("Flux", "FL-13"),
    cv = get(ES, "T-0198"),
    unReg = rows(TR).filter(
      (r) =>
        /note de frais|achat par carte/.test(norm(r[2])) &&
        !contracts.some(
          (c) => String(c[2]).length > 4 && norm(r[3]).includes(norm(c[2])),
        ),
    ),
    publicAI = get(REG, "IA-14");
  const rules = {};
  function check(n, flag, message, need, proof, passed = false) {
    let refs = proof.filter(Boolean);
    rules[n] = {
      v: flag && refs.length ? 1 : passed && refs.length ? 0 : 2,
      message:
        flag || passed
          ? message
          : "La source disponible ne suffit pas à valider cette action.",
      need,
      refs,
    };
  }
  check(
    1,
    extra.length,
    extra.length +
      " usages candidats à rapprocher du registre. Plusieurs traces peuvent décrire un seul usage.",
    "Valider le rapprochement et les doublons avec les référents pays.",
    extra.map((c) => c.refs[0]),
  );
  check(
    2,
    lost.length || bot?.orphan,
    "Un service reste associé à un responsable parti. " +
      lost.map((x) => x[0]).join(", "),
    "Nommer un responsable actif et revoir les droits.",
    [...lost, u],
  );
  check(
    3,
    staff && trained < staff,
    trained +
      " formations terminées sur " +
      staff +
      " salariés (" +
      pct(trained, staff) +
      "). " +
      sum(train, 2) +
      " inscriptions.",
    "Obtenir les attestations individuelles et vérifier le périmètre RH.",
    train,
    staff > 0 && trained === staff && train.every((r) => r[1] === r[3]),
  );
  check(
    4,
    has(publicAI, /donnees de clients/) && has(publicAI, /grand public/),
    "Le registre signale des documents clients dans des outils grand public.",
    "Vérifier la date des usages et les journaux de blocage.",
    [publicAI, get(TR, "TR-10")],
  );
  check(
    5,
    false,
    "",
    "Demander la politique à jour, son numéro de version et la date de validation.",
    [db[REG]?.find((r) => r.line === 2)],
  );
  check(
    6,
    has(app21, /non relie/) || has(get(REG, "IA-07"), /aucun lien/),
    (has(app21, /non relie/)
      ? "APP-21 indique une absence de liaison au CRM."
      : "IA-07 signale une absence de liaison. Vérifier la version actuelle.") +
      (fl ? " FL-10 décrit le flux amont vers la détection." : ""),
    "Suspendre les relances. Obtenir un test d’exclusion et les journaux du CRM et de growth.",
    [app21, fl, get(REG, "IA-07"), find(MX, /agent de relance/)],
  );
  check(
    7,
    has(u, /no human confirmation/),
    "La v2 annule des rendez-vous sans confirmation humaine.",
    "Rétablir la validation et tester une annulation refusée.",
    [get(REG, "IA-01"), u, get(ACC, "scheduler-svc")],
  );
  check(
    8,
    has(t, /ouvert/) && has(t2, /fait/),
    "Le mode agent est actif et la demande de la banque reste ouverte. Écart de preuve, sans conclusion sur tous les contrats.",
    "Recueillir les accords écrits par dépôt avant toute réactivation.",
    [t2, t],
  );
  check(
    9,
    has(cv?.slice(4), /transmis/),
    "Le ticket de biais a été transmis à l’éditeur. Aucun résultat d’audit dans ce ticket.",
    "Demander le rapport, les groupes comparés et les taux de rejet.",
    [cv, get(REG, "IA-04")],
  );
  check(
    10,
    has(voice, /aucun marquage/),
    "La fiche IA-10 indique une diffusion européenne sans marquage.",
    "Demander un extrait diffusé et les justificatifs de signalement.",
    [voice, get("Flux", "FL-11")],
  );
  check(
    11,
    no.length,
    no.length +
      " comptes humains sans MFA sur " +
      people.length +
      " dans l’extrait, comptes partagés inclus.",
    "Activer la MFA et obtenir les annuaires complets avant toute généralisation.",
    no.length ? no : people,
  );
  check(
    12,
    late.length,
    late.length +
      " comptes personnels montrent une connexion plus de 48 h après le départ. Les services sont comptés séparément.",
    "Conserver les journaux et vérifier les heures de désactivation avec les RH.",
    late.length ? late : people.filter(depart),
  );
  check(
    13,
    has(rest, /jamais/),
    "Au moins une filiale déclare n’avoir jamais testé de restauration.",
    "Exiger un procès-verbal de restauration par semestre et par entité.",
    [rest],
  );
  check(
    14,
    false,
    "",
    "Demander le plan de remédiation HIPAA et les preuves de clôture. Un audit seul ne les établit pas.",
    [get(CON, "C09")],
  );
  check(
    15,
    unReg.length,
    unReg.length +
      " achats ou remboursements sans correspondance fournisseur explicite. Indice à rapprocher, pas une preuve de contrat manquant.",
    "Rapprocher factures et contrats par identifiant fournisseur.",
    unReg,
  );
  check(
    16,
    zoom && +zoom[4] > +String(zoom[5]).match(/(\d+) active/)?.[1],
    "Zoom US compte " +
      zoom?.[4] +
      " licences pour " +
      zoom?.[5] +
      ". Écart d’usage à expliquer.",
    "Demander le bilan annuel et la justification des licences de secours.",
    [zoom, get(CON, "C04")],
  );
  check(
    17,
    has(kyc?.slice(0, 12), /rien sur la duree/),
    "Le contrat KYC ne précise pas la durée de conservation biométrique.",
    "Obtenir un avenant signé avec durée et modalités d’effacement.",
    [kyc, get(REG, "IA-09")],
  );
  check(
    18,
    has(storage?.slice(0, 12), /fin de support/),
    "Fin de support annoncée le " +
      showDate(storage?.[8]) +
      ". La cible budgétaire ne confirme aucun renouvellement.",
    "Obtenir le devis signé et une preuve de couverture effective.",
    [storage, get(APP, "APP-25")],
  );
  check(
    19,
    false,
    "APP-41 est en production et FL-13 montre un flux de temps. Le test porte sur l’existence du registre, sans certifier son exhaustivité.",
    "Échantillonner les écritures et les comparer aux effectifs.",
    [time, ts],
    time?.[13] === "Production" && has(ts, /app-41/),
  );
  let actions = plans.map((r) => {
    if (manual) return {
      r, id:r[0], title:r[2], z:zone(r[3]), done:r[6]==="Fait",
      severity:r[10]==="Critique"?"Critique":"Suivi",
      v:r[9]==="Conforme"?0:r[9]==="Écart"?1:2,
      message:r[9] || "Non vérifiable", need:r[11] || "—", refs:[]
    };
    let n = +r[0].slice(3);
    return {
      r,
      id: r[0],
      title: r[2],
      z: zone(r[3]),
      done: r[6] === "Fait",
      severity: [2, 4, 6, 7, 10, 11, 12, 13, 18].includes(n)
        ? "Critique"
        : "Suivi",
      ...(rules[n] || {
        v: 2,
        message: "Règle absente",
        need: "Définir un contrôle.",
        refs: [],
      }),
    };
  });
  return {
    db, manual,
    rows,
    actions,
    cards,
    contracts,
    ac,
    people,
    no,
    late,
    lost,
    train,
    staff,
    trained,
    extra,
  };
}
