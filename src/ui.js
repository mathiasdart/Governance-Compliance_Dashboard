const by = (id) => document.getElementById(id),
  esc = (v) =>
    String(v ?? "").replace(
      /[<>&"']/g,
      (x) =>
        ({
          "<": "&lt;",
          ">": "&gt;",
          "&": "&amp;",
          '"': "&quot;",
          "'": "&#39;",
        })[x],
    ),
  icon = (name, size = 18) =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${(
      ICONS[name] || []
    )
      .map(
        ([k, a]) =>
          "<" +
          k +
          " " +
          Object.entries(a)
            .map(([f, v]) => f + '="' + v + '"')
            .join(" ") +
          "/>",
      )
      .join("")}</svg>`;
const tabs = [
    "Vue d’ensemble",
    "Plan de contrôle",
    "Registre IA",
    "Comptes & accès",
    "Contrats",
    "Sources",
    "Mode jury", "Édition",
  ],
  icons = [
    "LayoutDashboard",
    "ClipboardCheck",
    "Bot",
    "Users",
    "FileText",
    "Database",
    "Play", "FileSpreadsheet",
  ],
  verdict = ["Conforme", "Écart", "Non vérifiable"],
  colors = ["#22a58a", "#ef6944", "#efb64b"],
  bad = (v, label = verdict[v]) =>
    `<span class="badge v${v}">${esc(label)}</span>`,
  btn = (text, action, cl = "") =>
    `<button class="${cl}" onclick="${esc(action)}">${text}</button>`,
  tag = (t) => `<span class="id">${esc(t)}</span>`,
  small = (t) => `<small>${esc(t)}</small>`;
let m,
  page = 0,
  z = "",
  filter = "",
  done = false,
  query = "",
  sheet = PLAN,
  changes = [],
  timer,
  exportData = [],
  current = "";
const sc = (r) => !z || r === z,
  scoped = (a) => a.filter((x) => sc(x.z)),
  countryName = (x) => countries[x] || "Groupe",
  select = (items, val, change, label) =>
    `<select aria-label="${label}" onchange="${change}">${items.map(([v, t]) => `<option value="${esc(v)}" ${val === v ? "selected" : ""}>${esc(t)}</option>`).join("")}</select>`;
function toast(t) {
  by("toast").textContent = tr(t);
  clearTimeout(timer);
  timer = setTimeout(() => (by("toast").textContent = ""), 4700);
}
function start(bytes, name = "KEROVA.xlsx", editing = false, restoring = false) {
  try {
    const source = bytes || decodeBook(SAMPLE);
    const next = model(parse(source));
    if (!editing && !restoring && m) {
      if (!editor.canReplace()) return false;
      editor.clearLocal();
    }
    editor.load(source,editing);
    changes = [];
    if (bytes && m) {
      for (let k of new Set([...Object.keys(m.db), ...Object.keys(next.db)])) {
        const prev = new Map((m.db[k] || []).map((r) => [r.line, r])),
          after = new Map((next.db[k] || []).map((r) => [r.line, r]));
        for (let i of new Set([...prev.keys(), ...after.keys()]))
          if (JSON.stringify(prev.get(i)) !== JSON.stringify(after.get(i)))
            changes.push(k + " · L" + i);
      }
      for (let a of next.actions) {
        let b = m.actions.find((x) => x.id === a.id);
        if (b && a.v !== b.v)
          changes.unshift(a.id + " · " + verdict[b.v] + " → " + verdict[a.v]);
      }
    }
    m = next;
    current = name;
    by("fileName").textContent =
      name + " · " + Object.keys(m.db).length + " onglets";
    z = "";
    sheet = PLAN;
    goto(editing ? 7 : 0);
    if (bytes && !editing && !restoring)
      toast("Import réussi · " + changes.length + " changements détectés");
    return true;
  } catch (e) {
    if (editing) throw e;
    console.error(e);
    let msg = language==="en"?"Import rejected. "+tr(e.message):"Import refusé. " + e.message;
    if (m) toast(msg + (language==="en"?" The previous dataset is still active.":" Le jeu précédent reste actif."));
    else by("main").textContent = msg;
  }
}
by("file").onchange = async (e) => {
  let f = e.target.files[0];
  if (!f) return;
  start(new Uint8Array(await f.arrayBuffer()), f.name);
  e.target.value = "";
};
by("lens").innerHTML = icon("Search");
by("importer").insertAdjacentHTML("afterbegin", icon("Upload", 16));
by("demo").insertAdjacentHTML("afterbegin", icon("Play", 15));
function goto(i, f = "", only = false) {
  page = i;
  done = only;
  filter = f;
  query = "";
  by("q").value = "";
  document.body.classList.remove("open");
  by("detail").close();
  render();
  window.scrollTo(0, 0);
}
function table(headers, rows) {
  exportData = [
    headers.map(tr),
    ...rows.map((r) =>
      r.values.map((v) => {
        let el = document.createElement("span");
        el.innerHTML = String(v).replaceAll("<small>", " · <small>");
        translateView(el); return el.textContent;
      }),
    ),
  ];
  return `<article><div class="sectionTitle"><h2>${rows.length} résultat${rows.length === 1 ? "" : "s"}</h2>${btn(icon("Download", 16) + " Export CSV", "csv()", "link")}</div>${grid(headers, rows)}</article>`;
}
function grid(h, rows) {
  return rows.length
    ? `<div class="scroll"><table><thead><tr>${h.map((x) => "<th>" + esc(x) + "</th>").join("")}<th></th></tr></thead><tbody>${rows.map((r) => `<tr tabindex="0" onclick="${r.action}" onkeydown="if(event.key==='Enter')this.click()">${r.values.map((v) => "<td>" + v + "</td>").join("")}<td>${icon("ChevronRight", 16)}</td></tr>`).join("")}</tbody></table></div>`
    : '<div class="empty">Aucun résultat dans cette sélection.</div>';
}
function workbook(blank = false) {
  let el = document.createElement("a");
  el.href =
    "data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64," +
    (blank ? TEMPLATE : SAMPLE);
  el.download = blank ? "Dashboard.xlsx" : "KEROVA.xlsx";
  el.click();
}
function csv() {
  let a = document.createElement("a"),
    url = URL.createObjectURL(
      new Blob(
        [
          "\ufeff" +
            exportData
              .map((row) =>
                row
                  .map(
                    (x) =>
                      '"' +
                      String(x)
                        .replace(/^[\s]*[=+@-]/, "'$&")
                        .replaceAll('"', '""') +
                      '"',
                  )
                  .join(";"),
              )
              .join("\r\n"),
        ],
        { type: "text/csv;charset=utf-8" },
      ),
    );
  a.href = url;
  a.download = "KEROVA-" + page + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
const stat = (title, n, sub, ico, act) =>
    btn(
      `<div>${title}<strong>${n}</strong>${small(sub)}</div><i>${icon(ico, 20)}</i>`,
      act,
      "stat",
    ),
  actRow = (a) => ({
    action: "actionView(" + m.actions.indexOf(a) + ")",
    values: [
      tag(a.id),
      esc(a.title) + small(a.r[3]),
      esc(a.r[4]),
      esc(a.r[6]),
      bad(a.v),
    ],
  }),
  heads = ["Réf.", "Action · périmètre", "Responsable", "Déclaré", "Verdict"];
function home() {
  let a = scoped(m.actions),
    closed = a.filter((x) => x.done),
    count = (v) => closed.filter((x) => x.v === v).length,
    gap = count(1),
    total = closed.length,
    portion = (n) => (total ? (100 * n) / total : 0),
    training = m.train.filter((r) => sc(zone(r[0]))),
    t = sum(training, 3),
    s = sum(training, 1),
    urgent = a.filter((x) => x.severity === "Critique" && x.v === 1);
  urgent.sort(
    (a, b) =>
      (({ "PA-06": 1, "PA-07": 2, "PA-12": 3, "PA-11": 4 })[a.id] || 9) -
      ({ "PA-06": 1, "PA-07": 2, "PA-12": 3, "PA-11": 4 }[b.id] || 9),
  );
  return `<div class="between template"><span>${m.manual ? esc(current) + " · " + tr("Verdicts saisis dans Excel") : tr("Exemple fictif KEROVA")}</span>${btn(tr("Télécharger le modèle Excel") + " ↓", "workbook(true)")}</div><div class="stats">${stat("Actions déclarées faites", closed.length + '<small style="display:inline;font-size:16px"> / ' + a.length + "</small>", a.length - closed.length + " en cours", "ClipboardCheck", 'goto(1,"",true)')}${stat("Écarts détectés", gap, "parmi les actions faites", "ShieldAlert", 'goto(1,"1",true)')}${stat("Usages IA", scoped(m.cards).length, scoped(m.extra).length + " hors registre à vérifier", "Bot", "goto(2)")}${stat("Formation IA", pct(t, s), t + " sur " + s + " salariés", "ChartNoAxesColumn", "trainingView()")}</div>
 <div class="split"><div class="panel"><h2>Vérification des actions</h2><p>Sur les ${total} actions déclarées faites</p><div class="chart"><div class="ring" style="background:${total ? "conic-gradient(#ef6944 0 " + portion(gap) + "%,#efb64b 0 " + portion(gap + count(2)) + "%,#22a58a 0)" : "#e5e9ef"}"><div class="hole"><b>${total ? Math.round(portion(gap)) + (language==="en"?"%":" %") : "—"}</b><small>en écart</small></div></div><div class="legend">${[1, 2, 0].map((v) => btn(`<span><i class="dot" style="background:${colors[v]}"></i>${verdict[v]}</span><b>${count(v)}</b>`, `goto(1,'${v}',true)`)).join("")}</div></div></div>
 <div class="panel"><div class="between"><h2>Formation IA par entité</h2>${btn("Détails " + icon("ArrowUpRight", 14), "trainingView()", "link")}</div><p style="margin-bottom:10px">Part des salariés ayant terminé le module</p>${training
   .slice()
   .sort((a, b) => b[3] / b[1] - a[3] / a[1])
   .map((r) =>
     btn(
       `<span>${esc(r[0].split(" (")[0])}</span><div class="track"><div style="width:${r[1] ? Math.min(100, (100 * r[3]) / r[1]) : 0}%;background:${r[3] / r[1] < 0.3 ? "#ed7951" : "#345e97"}"></div></div><b>${pct(r[3], r[1])}</b>`,
       `sourceView('Formation_IA',${r.line})`,
       "bar",
     ),
   )
   .join("")}</div></div>
 <article><div class="sectionTitle"><div><h2>Écarts prioritaires</h2>${small(m.manual?"Verdicts saisis dans Excel":"Criticité proposée par le groupe 3 · sélectionner une ligne pour voir les preuves")}</div>${btn("Tous les contrôles " + icon("ArrowRight", 16), "goto(1)", "link")}</div>${grid(heads, urgent.slice(0, 5).map(actRow))}</article>${changes.length ? '<div class="note">' + btn("Voir les changements (" + changes.length + ")", "changeView()") + "</div>" : ""}`;
}
function lines(pairs) {
  return pairs
    .map(
      ([label, v]) =>
        `<div class="line"><span>${esc(label)}</span><div>${esc(v || "—")}</div></div>`,
    )
    .join("");
}
function evidence(refs, open = false) {
  return (
    "<h3>Pièces et lignes sources</h3>" +
    [...new Set(refs.filter(Boolean))]
      .map((r, j) => {
        let h = m.db[r.sheet].find((x) => x.line === 4) || [];
        return `<details ${open && !j ? "open" : ""}><summary>${esc(r.ref)} · ${esc(String(r[0] || r[2] || "Détail").slice(0, 52))}</summary>${lines(Array.from(r, (v, i) => [h[i] || "Col. " + (i + 1), typeof v === "number" && v > 30000 && v < 60000 && /date|depart|fin |debut|echeance|connexion|depuis/.test(norm(h[i])) ? showDate(v) : String(v ?? "")]).filter((x) => x[1] !== ""))}</details>`;
      })
      .join("")
  );
}
function dialog(title, html) {
  let el = by("detail");
  el.innerHTML = `<header><b>${esc(title)}</b>${btn(icon("X"), "by('detail').close()", "closer")}</header><section>${html}</section>`;
  el.querySelector("button").setAttribute("aria-label", "Fermer");
  translateView(el);
  if (!el.open) el.showModal();
  el.scrollTop = 0;
}
function changeView() {
  dialog(
    "Comparaison avec l’import précédent",
    changes.map((x) => "<p>" + esc(x) + "</p>").join(""),
  );
}
function actionView(i) {
  let a = m.actions[i],
    r = a.r;
  dialog(
    "Contrôle · " + a.id,
    `<div class="between">${bad(a.v)} ${small(a.severity + " · " + r[3])}</div><h2>${esc(a.title)}</h2>${lines(
      [
        ["Déclaration", r[6] + (typeof r[7]==="number" ? " · " + pct(r[7], 1) : "")],
        ["Responsable", r[4]],
        ["Échéance", showDate(r[5])],
        ["Commentaire", r[8]],
      ],
    )}<div class="note ${a.v === 1 ? "warn" : ""}"><b>Constat</b><p>${esc(a.message)}</p></div><h3>Suite à donner</h3><p>${esc(a.need)}</p>${m.cards
      .filter((c) => c.links.split(" ").includes(a.id))
      .map((c) =>
        btn(
          esc(c.title) + " ↗",
          "cardView(" + m.cards.indexOf(c) + ")",
          "link",
        ),
      )
      .join("")}${evidence([r, ...a.refs])}`,
  );
}
function cardView(i) {
  let c = m.cards[i],
    context = m.db[CTX] || [],
    col = context
      .find((r) => r.line === 4)
      ?.findIndex((v) => String(v).includes(countries[c.z])),
    local = context.filter((r) => [8, 9, 10].includes(r.line) && col > 0),
    app = c.refs.find((r) => r.sheet === APP);
  dialog(
    "Carte d’identité · " + c.id,
    `<div class="between">${bad(c.base ? 0 : 2, c.base ? "Registre 2025" : "Hors registre · candidat")}${small(countryName(c.z))}</div><h2>${esc(c.title)}</h2><p>${esc(c.effect)}</p>${c.id === "IA-01" && /no human confirmation/.test(norm(c.auto)) ? '<div class="note"><b>Écart de version · PA-07</b><p>Le registre décrit une confirmation du patient pour la prise de rendez-vous. La v2 peut désormais annuler seule. Comparer les lignes IA-01 et Scheduling bot v2.</p></div>' : ""}${c.orphan ? '<div class="note warn"><b>Responsable à réattribuer</b><p>Contrôler les droits du compte de service et obtenir une validation avant poursuite.</p></div>' : ""}${lines(
      [
        ["Responsable ou relais", c.owner],
        ["Compte lié", c.login],
        ["État source", c.status],
        ["Données", c.info],
        ["Fournisseur", c.provider],
        ["Hébergement", app?.[6]],
        ["Pays des données", app?.[7]],
        ["Personnes concernées", c.base ? c.refs[0][6] : "À qualifier"],
        ["Diffusion", c.base ? c.refs[0][9] : "À confirmer"],
        ["Dépendance", c.dependency],
        ["Autonomie", c.auto],
        ["Garde-fou déclaré", c.claim],
        ["Évaluation initiale", c.eval],
        ["Risque proposé", c.risk],
      ],
    )}<h3>Validation et règles locales</h3><p>Le référent pays documente les changements. Le comité IA décide de la mise en service ou de la suspension. Revoir la fiche à chaque départ ou nouvelle version.</p>${lines(local.map((r) => [r[0], r[col]]))}${m.actions
      .filter((a) => c.links.split(" ").includes(a.id))
      .map((a) =>
        btn(
          esc(a.id) + " ↗",
          "actionView(" + m.actions.indexOf(a) + ")",
          "link",
        ),
      )
      .join("")}${evidence([...c.refs, ...local])}`,
  );
}
function trainingView() {
  let rs = m.train.filter((r) => sc(zone(r[0])));
  dialog(
    "Formation · détail des calculs",
    `<h2>${sum(rs, 3)} sur ${sum(rs, 1)} salariés</h2><p>${sum(rs, 2)} inscrits. Seules les formations terminées entrent dans le taux.</p>${lines(rs.map((r) => [r[0], r[3] + " / " + r[1] + " · " + pct(r[3], r[1])]))}${evidence(rs)}`,
  );
}
function sourceView(k, line) {
  let r = m.db[k].find((r) => r.line === line);
  let linked = m.cards.filter((c) => c.refs.includes(r));
  dialog(
    r.ref,
    `<h2>${esc(r[0] || k)}</h2>${linked.map((c) => btn("Fiche · " + esc(c.title), "cardView(" + m.cards.indexOf(c) + ")", "link")).join("")}${evidence([r], true)}`,
  );
}
function srcAction(r) {
  return "sourceIdx(" + Object.keys(m.db).indexOf(r.sheet) + "," + r.line + ")";
}
function sourceIdx(i, line) {
  sourceView(Object.keys(m.db)[i], line);
}
function filters(items) {
  return (
    '<div class="controls">' +
    items
      .map(([v, l]) =>
        btn(esc(l), `filter='${v}';render()`, filter === v ? "on" : ""),
      )
      .join("") +
    (page === 1
      ? btn(
          "Déclarées faites uniquement",
          "done=!done;render()",
          done ? "on" : "",
        )
      : "") +
    "</div>"
  );
}
function controls() {
  return (
    filters([
      ["", "Toutes"],
      ["1", "Écarts"],
      ["2", "Non vérifiables"],
      ["0", "Conformes"],
      ["p", "Critiques"],
    ]) +
    table(
      heads,
      scoped(m.actions)
        .filter(
          (a) =>
            (!done || a.done) &&
            (!filter ||
              String(a.v) === filter ||
              (filter === "p" && a.severity === "Critique")),
        )
        .map(actRow),
    )
  );
}
function agents() {
  let cards = scoped(m.cards).filter(
    (c) =>
      !filter ||
      (filter === "extra" && !c.base) ||
      (filter === "lost" && c.orphan) ||
      filter === c.risk,
  );
  return (
    filters([
      ["", "Tous"],
      ["extra", "Hors registre"],
      ["lost", "Départ signalé"],
      ["Bloquer", "À bloquer"],
      ["Élevé", "Risque élevé"],
      ["Limité", "Limité"],
      ["Faible", "Faible"],
    ]) +
    table(
      [
        "Usage",
        "Pays",
        "Registre 2025",
        "Responsable ou relais",
        "Politique proposée",
      ],
      cards.map((c) => ({
        action: "cardView(" + m.cards.indexOf(c) + ")",
        values: [
          esc(c.title) + small(c.id),
          esc(countryName(c.z)),
          c.base ? "Inscrit" : "Candidat",
          esc(c.owner),
          bad(c.risk === "Bloquer" ? 1 : c.risk === "Faible" ? 0 : 2, c.risk),
        ],
      })),
    )
  );
}
function accounts() {
  let rs = m.ac.filter(
    (r) =>
      sc(zone(r[1])) &&
      (!filter ||
        {
          late: m.late,
          no: m.no,
          lost: m.lost,
          shared: m.ac.filter((x) => has(x, /humain partage/)),
          service: m.ac.filter((x) => x[2] === "Service"),
        }[filter]?.includes(r)),
  );
  return (
    filters([
      ["", "Tous"],
      ["late", "Après départ > 48 h"],
      ["lost", "Services sans titulaire actif"],
      ["no", "Sans MFA"],
      ["shared", "Partagés"],
      ["service", "Services"],
    ]) +
    table(
      ["Compte", "Titulaire", "Statut RH", "Dernier accès", "MFA"],
      rs.map((r) => ({
        action: srcAction(r),
        values: [
          esc(r[0]) + small(r[1]),
          esc(r[3]) + small(r[2]),
          m.late.includes(r) || m.lost.includes(r) ? bad(1, r[4]) : esc(r[4]),
          esc(showDate(r[6])),
          r[5] === "Non" ? bad(1, "Non") : esc(r[5]),
        ],
      })),
    )
  );
}
function contractsView() {
  let rs = m.contracts.filter(
      (r) =>
        sc(zone(r[1])) &&
        (!filter ||
          (filter === "soon" && date(r[8]) && date(r[8]) <= "2027-03-31") ||
          (filter === "cloud" && r[5] === "Cloud") ||
          (filter === "save" && typeof r[13] === "number" && r[13] < r[6])),
    ),
    cost = sum(rs, 6),
    known = rs.length && rs.every((r) => typeof r[13] === "number"),
    target = sum(rs, 13);
  return (
    filters([
      ["", "Tous"],
      ["soon", "Échéance avant avril 2027"],
      ["cloud", "Cloud"],
      ["save", "Baisse prévue"],
    ]) +
    `<div class="hero"><h2>${fmt(cost)} k€ par an ${known ? " → " + fmt(target) + " k€ en cible" : ""}</h2><p>${known ? "Réduction brute potentielle de " + fmt(cost - target) + " k€ sur la sélection. Hors salaires et coûts nouveaux." : "Cible indisponible ou incomplète."} Valeurs enregistrées dans le classeur.</p>${!m.manual && !z && m.db[CON].some((r) => r.line === 49 && r[13]) ? '<div style="margin-top:12px">' + btn("Hypothèses du groupe", "budgetView()") + "</div>" : ""}</div>` +
    table(
      [
        "Fournisseur",
        "Objet",
        "Échéance",
        "Décision proposée",
        "Actuel → cible (k€)",
      ],
      rs.map((r) => ({
        action: srcAction(r),
        values: [
          esc(r[2]) + small(r[0] + " · " + r[1]),
          esc(r[4]),
          esc(showDate(r[8])),
          esc(r[12] || "À décider"),
          fmt(+r[6]) + " → " + (typeof r[13] === "number" ? fmt(r[13]) : "—"),
        ],
      })),
    )
  );
}

function sources() {
  return (
    '<div class="controls">' +
    select(
      Object.keys(m.db).map((k) => [k, k]),
      sheet,
      "sheet=this.value;render()",
      "Choix de la feuille",
    ) +
    btn("Méthode de contrôle", "method()") +
    btn("Classeur de démonstration ↓", "workbook()") +
    (changes.length ? btn("Changements", "changeView()") : "") +
    "</div>" +
    sourceTable(m.db[sheet])
  );
}
function sourceTable(rs) {
  return table(
    ["Source", "Extrait de la ligne"],
    rs.map((r) => ({
      action: srcAction(r),
      values: [
        esc(r.ref),
        '<div class="break original">' +
          esc(
            r
              .filter((x) => x != null && x !== "")
              .join(" · ")
              .slice(0, 160),
          ) +
          "</div>",
      ],
    })),
  );
}
function method() {
  if (m.manual) return dialog("Guide de lecture", "<p>"+tr("Les verdicts proviennent de la colonne J. Le graphique porte sur les actions au statut Fait. Un verdict vide reste non vérifiable.")+"</p>");
  dialog(
    "Guide de lecture",
    `<h2>Comment lire les verdicts</h2><p>Appliquer enregistre une copie locale du classeur dans le navigateur. Exportez une copie Excel pour la conserver ailleurs.</p><h3>Écart</h3><p>Une contradiction, un signal à instruire ou une preuve de clôture insuffisante face à un indice défavorable. Les actions en cours ne sont pas incluses dans le graphique de clôture.</p><h3>Non vérifiable</h3><p>Les données ne permettent pas de trancher. La fiche précise la pièce attendue. Une absence dans un échantillon ne valide pas toute la population.</p><h3>Conforme</h3><p>Le test documenté est satisfait sur son périmètre. Ce verdict ne vaut pas certification juridique.</p><h3>Périmètre</h3><p>Les filtres pays ciblent les actions attribuées à l’entité. Les actions transversales restent dans la vue groupe. Les risques IA sont des propositions internes. Les rapprochements par ID et mots-clés doivent être revus.</p><h3>Confidentialité</h3><p>Toute personne ayant ce fichier peut lire la copie embarquée. N’utiliser que le cas pédagogique. Les filtres ne sont pas des droits d’accès.</p>`,
  );
}
const prompts = [
  [
    "PA-06",
    "Are at-risk players excluded?",
    "Vérifier la liaison CRM et les exclusions",
  ],
  [
    "IA-01",
    "Who can cancel a patient appointment?",
    "Comparer le registre et la version 2",
  ],
  [
    "leavers",
    "Which accounts were used after departure?",
    "Distinguer personnes et services",
  ],
  [
    "MFA",
    "Which users have no MFA?",
    "Analyser les comptes humains de l’extrait",
  ],
  [
    "formation",
    "How many staff completed AI training?",
    "Distinguer inscrits et formés",
  ],
  [
    "hors registre",
    "Which AI uses are missing?",
    "Retrouver les usages candidats",
  ],
  [
    "contrats",
    "What do our contracts cost?",
    "Consulter le portefeuille et la cible",
  ],
  [
    "non vérifiable",
    "What evidence is missing?",
    "Identifier les pièces à demander",
  ],
];
function jury() {
  return `<div class="hero"><h2>Questions du jury</h2><p>Choisissez une question ou utilisez la recherche en haut de page. Les réponses se fondent sur le classeur.</p></div><div class="demoGrid">${(m.manual ? prompts.filter((_,i)=>![0,1,5].includes(i)) : prompts).map(([v, t, desc]) => btn("<span>" + t + small(desc) + "</span>" + icon("ArrowUpRight"), `ask('${v}')`)).join("")}</div>`;
}
function ask(t) {
  if(language==="en") t=({formation:"AI training","hors registre":"unregistered AI",contrats:"contract costs","non vérifiable":"missing evidence"})[t]||t;
  z = "";
  by("q").value = t;
  query = t;
  render();
  window.scrollTo(0, 0);
}
function budgetView() {
  dialog(
    "Budget · hypothèses",
    "<h2>Réductions de dépenses externes</h2>" +
      lines(
        m.db[CON].filter((r) => r.line >= 41 && r.line <= 51).map((r) => [
          r[12],
          (r.line === 41 ? pct(r[13], 1) : fmt(+r[13]) + " " + r[14]) +
            " — " +
            r[15],
        ]),
      ) +
      evidence(m.db[CON].filter((r) => r.line >= 41 && r.line <= 51)),
  );
}
function localGo(i, f, where) {
  z = where;
  goto(i, f);
}
function results() {
  let q = norm(query).trim(),
    where =
      Object.entries({
        NL: /pays.bas|amsterdam|siege|netherlands/,
        MX: /mexi|tribuna|monterrey/,
        US: /etats.unis|carelink|austin|united states|\bus\b/,
        ES: /espagne|spain|madrid|kerova digital/,
        MA: /maroc|morocco|atlas/,
      }).find(([k, r]) => r.test(q))?.[0] || "",
    local = (r) => !where || zone(r[1]) === where,
    hum = m.people.filter(local),
    no = m.no.filter(local),
    left = m.late.filter(local),
    svc = m.lost.filter(local),
    trainingRows = m.train.filter((r) => !where || zone(r[0]) === where),
    cs = m.contracts.filter(local),
    scope = where ? " · " + countries[where] : "",
    a = m.actions.find((x) => norm(x.id) === q),
    c = m.cards.find((x) => norm(x.id) === q),
    rows = Object.values(m.db).flat(),
    hit = (title, desc, act) =>
      `<div class="hero"><h2>${esc(title)}</h2><p>${esc(desc)}</p><div style="margin-top:14px">${btn("Consulter les preuves " + icon("ArrowRight"), act)}</div></div>`,
    specific = "";
  if (!m.manual && !a && !c && !/formation|mfa|training|accounts|depart/.test(q))
    for (let [re, id] of [
      [/joueur|player|gambl|bonus|exclu|crm marketing/, "PA-06"],
      [
        /rendez.vous|cancel|scheduling|scheduler|appointment|agent patient/,
        "IA-01",
      ],
      [/biometr|kyc/, "PA-17"],
      [/restaur|backup|sauvegarde/, "PA-13"],
      [/voix|doublage|clon|voice/, "IA-10"],
      [/recrutement|biais|bias|\bcv\b/, "PA-09"],
      [/support.*stockage|stockage.*support/, "PA-18"],
      [/code client|client code/, "PA-08"],
    ])
      if (re.test(q)) {
        a = m.actions.find((x) => x.id === id);
        c = m.cards.find((x) => x.id === id);
        break;
      }
  if (a)
    specific = hit(
      a.id + " · " + verdict[a.v],
      a.message,
      "actionView(" + m.actions.indexOf(a) + ")",
    );
  else if (c)
    specific = hit(
      c.title,
      c.effect + " · " + c.owner,
      "cardView(" + m.cards.indexOf(c) + ")",
    );
  else if (
    /etp|fte|effectif cible/.test(q) &&
    m.db.Organisation_IT?.find((r) => r.line === 33)?.[9]
  ) {
    let r = m.db.Organisation_IT.find((x) => x.line === 33);
    specific = hit(
      fmt(+r[9]) + " ETP en cible",
      fmt(+r[3]) + " ETP déclarés · hypothèses en lignes 36 à 44",
      srcAction(r),
    );
  } else if (
    !m.manual && /remise cloud|cloud discount|economie|savings/.test(q) &&
    m.db[CON].find((r) => r.line === 48)?.[13]
  ) {
    let r = m.db[CON].find((x) => x.line === 48),
      b = m.db[CON].find((x) => x.line === 49);
    specific = hit(
      fmt(+r[13]) + " k€ hors remise · " + fmt(+b?.[13]) + " k€ avec remise",
      "Projection brute avant coûts nouveaux · Contrats_externes N41–N51",
      "budgetView()",
    );
  } else if (
    /service|orphelin|orphan/.test(q) &&
    /depart|left|orphelin|lost|orphan|parti/.test(q)
  )
    specific = hit(
      svc.length + " service(s) à réattribuer" + scope,
      svc.map((r) => r[0]).join(", "),
      'localGo(3,"lost","' + where + '")',
    );
  else if (
    /anciens?|depart|parti|leaver|former|left the|after leaving|ex.employ/.test(
      q,
    )
  )
    specific =
      hit(
        left.length +
          " comptes humains utilisés après le délai de 48 h" +
          scope,
        left.map((r) => r[0]).join(", ") +
          " · Services associés à un départ (" +
          svc.length +
          ") " +
          svc.map((r) => r[0]).join(", "),
        "localGo(3,'late','" + where + "')",
      ) +
      btn("Voir les comptes de service", "localGo(3,'lost','" + where + "')");
  else if (/mfa|double auth|multi.factor|2fa/.test(q))
    specific = hit(
      no.length + " sur " + hum.length + " comptes humains sans MFA" + scope,
      no.map((r) => r[0]).join(", "),
      "localGo(3,'no','" + where + "')",
    );
  else if (/formation|forme[s ]|train|completed/.test(q))
    specific = hit(
      sum(trainingRows, 3) +
        " / " +
        sum(trainingRows, 1) +
        " · " +
        pct(sum(trainingRows, 3), sum(trainingRows, 1)) +
        scope,
      "Formation_IA · " + sum(trainingRows, 2) + " inscrits",
      'z="' + where + '";trainingView()',
    );
  else if (
    /hors registre|unregistered|missing ai|ai uses are missing|shadow|non declare|non recense/.test(
      q,
    )
  )
    specific = hit(
      m.extra.length + " usages candidats hors registre",
      "Rapprochement des sources pays et des traces. Doublons à vérifier.",
      'goto(2,"extra")',
    );
  else if (/non verif|cannot verify|missing evidence|evidence is missing/.test(q))
    specific = hit(
      "Actions à documenter",
      m.actions
        .filter((x) => x.v === 2)
        .map((x) => x.id)
        .join(", "),
      'goto(1,"2")',
    );
  else if (/contrats|contracts|contract costs|economies|spend|savings/.test(q))
    specific = hit(
      fmt(sum(cs, 6)) + " k€ de dépenses annuelles" + scope,
      cs.length + " contrats · hors notes de frais",
      "localGo(4,'','" + where + "')",
    );
  else if (/fait|done|complete|gap|ecart/.test(q))
    specific = hit(
      m.actions.filter((x) => x.done && x.v === 1).length +
        " écarts sur " +
        m.actions.filter((x) => x.done).length +
        " déclarées faites",
      "Voir les preuves pour chaque verdict.",
      'goto(1,"1",true)',
    );
  let tokens = q
    .split(/[^\p{L}\d.-]+/u)
    .filter(
      (x) =>
        x.length > 2 &&
        !/^(les|des|pour|qui|quels?|quelle|avec|sont|dans|the|who|how|many|what|are|which|have|été|est|sur|nos)$/.test(
          x,
        ),
    );
  let matches = rows
    .map((r) => {
      let s = norm(r.ref + " " + r.join(" ")+(language==="en"?" "+r.map(tr).join(" "):""));
      return [
        r,
        (norm(r[0]) === q ? 20 : s.includes(q) ? 5 : 0) +
          tokens.filter((x) => s.includes(x)).length,
      ];
    })
    .filter((x) => x[1])
    .sort((a, b) => b[1] - a[1])
    .slice(0, 60)
    .map((x) => x[0]);
  return (
    specific +
    (matches.length
      ? '<h3 style="margin:18px 0 10px">Lignes correspondantes · 60 maximum</h3>' +
        sourceTable(matches)
      : specific
        ? ""
        : '<div class="panel">Aucune preuve correspondante. Essayez un identifiant, un fournisseur ou un mot-clé du classeur.</div>')
  );
}
function render() {
  renderContent();
  by('fileName').textContent=current+" · "+Object.keys(m.db).length+(language==='en'?' sheets':' onglets');
  translateView(by('nav'));
  translateView(by('main'));
  if (!query && page===7) editor.bind();
}
function renderContent() {
  by("nav").innerHTML = tabs
    .map((x, i) =>
      btn(
        icon(icons[i]) + x,
        "goto(" + i + ")",
        !query && page === i ? "active" : "",
      ),
    )
    .join("");
  let title = query ? "Recherche globale" : tabs[page],
    sub = query
      ? "Toutes les entités · recherche locale par mots-clés"
      : [
          "Actions de conformité et usages de l’intelligence artificielle",
          "Les contrôles portent sur les preuves disponibles dans le classeur.",
          "Usages déclarés et candidats à valider par le comité IA.",
          "Échantillon des annuaires · la dernière connexion ne prouve pas l’état actuel du compte.",
          "Fournisseurs et décisions proposées · scénario B",
          "Données originales et propositions du groupe · ouvrir une ligne pour le détail.",
          "Parcours de soutenance · accès direct aux preuves",
          "Modifiez les cellules, puis appliquez les changements au tableau de bord.",
        ][page];
  by("main").innerHTML =
    `<div class="between top"><div><div class="eyebrow">KEROVA &nbsp; / &nbsp; CONFORMITÉ</div><h1>${esc(title)}</h1><p class="lead">${sub}</p></div>${!query && page < 5 ? select([["", "Toutes les entités"], ...Object.entries(countries)], z, "z=this.value;render()", "Pays") : ""}</div>${z && !query && page < 5 ? '<p style="margin-bottom:13px" class="muted">Périmètre local uniquement. Les actions groupe restent visibles dans « Toutes les entités ».</p>' : ""}${query ? results() : [home, controls, agents, accounts, contractsView, sources, jury, editor.view][page]()}<div class="between bottom">${small("Groupe 3 · Cas pédagogique KEROVA · Données locales")}${btn(icon("CircleHelp", 15) + " Méthode et limites", "method()", "link")}</div>`;
}
by("q").oninput = (e) => {
  query = e.target.value.trim();
  z = "";
  render();
};
document.addEventListener("keydown", (e) => {
  if (by("detail").open || e.target.closest("#editor")) return;
  if (e.key === "/" && e.target !== by("q")) {
    e.preventDefault();
    by("q").focus();
  }
  if (e.key === "Escape") {
    by("q").value = query = "";
    render();
    document.body.classList.remove("open");
  }
});
by("detail").onclick = (e) => {
  if (
    e.target === by("detail") &&
    e.clientX < e.target.getBoundingClientRect().left
  )
    e.target.close();
};
setLanguage(language);
if (!editor.restore()) start();
