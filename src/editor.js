// Keep the original ZIP parts. Only the edited worksheet XML is rewritten.
const decodeBook = data => Uint8Array.from(atob(data), c => c.charCodeAt(0));
const editor = (() => {
  const sheets = [PLAN, REG, ACC, CON, FORM];
  const say = (fr,en) => language === "en" ? en : fr;
  const labels = () => language === "en"
    ? ["Actions","AI register","Accounts","Contracts","Training"]
    : ["Actions","Registre IA","Comptes","Contrats","Formation"];
  const choices = {
    [PLAN]: {G:["À faire","En cours","Fait"], J:["Conforme","Écart","Non vérifiable"], K:["Critique","Suivi"]},
    [ACC]: {C:["Humain","Humain partagé","Service"], F:["Oui","Non","Sans objet"]}
  };
  const dateCols = {[PLAN]:"F",[ACC]:"G",[CON]:"HI"};
  const numbers = {[PLAN]:"H",[CON]:"GN",[FORM]:"BCD"};
  const edits = new Map();
  let bytes, blank, tab=0, unsaved=false, offset=0;
  const storageKey = "kerova.workbook.v1:" + location.pathname;
  let saved=false, failed=false;
  const data = () => blank || m.db;
  function saveLocal(){
    try{
      const chunks=[];
      for(let i=0;i<bytes.length;i+=32768)
        chunks.push(String.fromCharCode(...bytes.subarray(i,i+32768)));
      localStorage.setItem(storageKey,JSON.stringify({name:current,xlsx:btoa(chunks.join(""))}));
      saved=true;
      failed=unsaved=false;
    }catch{
      failed=unsaved=true;
    }
    by("editState").textContent=status();
  }
  function restore(){
    let raw;
    try{ raw=localStorage.getItem(storageKey); }catch{ return false; }
    if(!raw) return false;
    try{
      const record=JSON.parse(raw);
      if(typeof record.name!=="string" || typeof record.xlsx!=="string") throw Error();
      if(!start(decodeBook(record.xlsx),record.name,false,true)) throw Error();
      saved=true;
      toast(say("Copie locale restaurée.","Local copy restored."));
      return true;
    }catch{
      saved=true;
      toast(say("Copie locale illisible. Exemple chargé.","Cannot read the local copy. Showing demo data."));
      return false;
    }
  }
  function clearLocal(){
    if(saved) localStorage.removeItem(storageKey);
    saved=failed=false;
  }
  const manual = () => !!blank || m.manual;
  const pending = () => unsaved || edits.size > 0;
  const canReplace = () => (!pending() && !saved) || confirm(say(
    "Remplacer le classeur et supprimer la sauvegarde locale ainsi que les saisies en attente ?",
    "Replace this workbook and delete the local copy and pending edits?"));
  window.addEventListener("beforeunload", e => {
    if(pending()){ e.preventDefault(); e.returnValue = true; }
  });
  function load(source,editing) {
    bytes=source;
    blank=null;
    edits.clear();
    unsaved=editing;
    if(!editing){tab=0;offset=0}
  }
  function newBook(){
    if(!canReplace()) return;
    blank=parse(decodeBook(TEMPLATE));
    edits.clear();
    tab=offset=0;
    render();
  }
  function reset(){
    if(edits.size && !confirm(say("Annuler la saisie dans tous les onglets ?","Discard pending edits in all sheets?"))) return;
    blank=null;
    edits.clear();
    tab=offset=0;
    render();
  }
  function info(k,c){
    if(dateCols[k]?.includes(c)) return "date";
    if(numbers[k]?.includes(c)) return k===PLAN?"percent":"number";
    return "text";
  }
  function field(row,k,i,n){
    const c=String.fromCharCode(65+i), ref=c+n, key=k+"!"+ref;
    const type=info(k,c), value=row?.[i]??"";
    const original=String(value===""?"":type==="date"?date(value):
      type==="percent"?Math.round(value*10000)/100:value);
    const v=edits.get(key)?.value ?? original;
    const locked=sheetMeta.get(data()[k]).formulas.has(ref) ||
      (!manual() && i===0) || (k===FORM && i>=4) || (k===CON && c==="O");
    const attrs=' aria-label="'+ref+'" data-ref="'+ref+'" data-base="'+esc(original)+'"'+
      (locked?' disabled':'')+(edits.has(key)?' class="changed"':'');
    const list=choices[k]?.[c];
    if(list) return '<select'+attrs+'>'+[...new Set(["",...list,v])].map(x=>
      '<option'+(x===v?' selected':'')+'>'+esc(x)+'</option>').join("")+'</select>';
    return '<input'+attrs+' type="'+(type==="date"?"date":"text")+'"'+
      (["percent","number"].includes(type)?' inputmode="decimal"':'')+
      ' value="'+esc(v)+'" title="'+esc(v)+'">';
  }
  function grid(){
    const k=sheets[tab], rows=data()[k], head=rows.find(r=>r.line===4);
    const map=new Map(rows.filter(r=>r.line>=5 && r[0] && (manual() || !(k===FORM && r[0]==="Groupe"))).map(r=>[r.line,r]));
    const lines=manual()?Array.from({length:Math.max(104,...map.keys())-4},(_,i)=>i+5):[...map.keys()];
    const count=Math.ceil(lines.length/100);
    const cols=Array.from(head).slice(0,[manual()?12:9,12,8,16,6][tab]);
    const headers=cols.map((h,i)=>'<th><b>'+String.fromCharCode(65+i)+'</b>'+esc(h)+(k===PLAN&&i===7?' (%)':'')+'</th>').join("");
    const body=lines.slice(offset*100,offset*100+100).map(n=>
      '<tr><th>'+n+'</th>'+cols.map((_,i)=>'<td>'+field(map.get(n),k,i,n)+'</td>').join("")+'</tr>').join("");
    return (count>1?'<div>'+btn("‹","editor.move(-1)")+' '+(offset+1)+' / '+count+' '+btn("›","editor.move("+Number(offset+1<count)+")")+'</div>':'')+
      '<div class="cells"><table><thead><tr><th>#</th>'+headers+'</tr></thead><tbody>'+body+'</tbody></table></div>';
  }
  function status(){
    return edits.size ? edits.size+say(" cellule(s) en attente"," pending cell(s)") :
      failed?say("Sauvegarde locale impossible. Exportez avant de recharger.","Local save failed. Export before reloading."):
      !blank && saved && !unsaved?say("Enregistré dans ce navigateur","Saved in this browser"):
      unsaved?say("Appliqué · copie à exporter","Applied · export a copy"):
      say("Aucune modification","No changes");
  }
  function view(){
    return '<section id="editor" class="original"><div class="tools"><strong>'+icon("FileSpreadsheet")+
      esc(blank?"Dashboard.xlsx":current)+'</strong>'+btn(say("Modèle vierge","Blank template"),"editor.newBook()")+
      btn(say("Annuler la saisie","Discard edits"),"editor.reset()")+
      btn(say("Appliquer","Apply"),"editor.apply(false)","apply")+
      btn(icon("Download",15)+say("Exporter Excel","Export Excel"),"editor.apply(true)","primary")+
      '</div><div class="sheets">'+labels().map((t,i)=>btn(t,"editor.switchTab("+i+")",tab===i?"picked":"")).join("")+
      '</div><div class="editInfo"><b id="editState">'+status()+'</b><span>'+say("Gris = lecture seule. Les formules se recalculent dans Excel.","Grey cells are read-only. Formulas recalculate in Excel.")+
      '</span></div><div class="formula"><output id="address">—</output><input id="entry" readonly aria-label="'+say("Valeur de la cellule","Cell value")+'" placeholder="'+say("Sélectionnez une cellule pour afficher son contenu","Select a cell to see its contents")+'"></div><div role="alert" id="editError"></div>'+grid()+
      '<div class="editInfo">'+esc(sheets[tab])+' · '+say("Appliquer enregistre le classeur dans ce navigateur. Exporter crée une copie Excel.","Apply saves the workbook in this browser. Export creates an Excel copy.")+'</div></section>';
  }
  function bind(){
    const box=by("editor");
    const entry=by("entry");
    let active;
    box.addEventListener("focusin",e=>{
      if(!e.target.dataset.ref) return;
      active=e.target;
      by("address").textContent=active.dataset.ref;
      entry.value=active.value;
      entry.readOnly=active.tagName==="SELECT" || active.type==="date";
    });
    entry.oninput=()=>{
      if(!active || entry.readOnly) return;
      active.value=entry.value;
      active.dispatchEvent(new Event("input",{bubbles:true}));
    };
    entry.onkeydown=e=>{
      if(active && e.key==="Enter") active.focus();
    };
    box.onpaste=pasteBlock;
    box.oninput=e=>{
      const el=e.target, ref=el.dataset.ref;
      if(!ref) return;
      if(active===el && entry.value!==el.value) entry.value=el.value;
      const k=sheets[tab], key=k+"!"+ref;
      if(el.value===el.dataset.base) edits.delete(key);
      else edits.set(key,{k,ref,value:el.value});
      el.classList.toggle("changed",edits.has(key));
      by("editState").textContent=status();
      by("editError").textContent="";
    };
    box.onkeydown=e=>{
      const el=e.target;
      if(!el.dataset.ref) return;
      if(e.key==="Enter"){
        e.preventDefault();
        const td=el.parentElement;
        td.parentElement.nextElementSibling?.cells[td.cellIndex]?.firstElementChild.focus();
      }
      if(e.key==="Escape"){
        el.value=el.dataset.base;
        el.dispatchEvent(new Event("input",{bubbles:true}));
      }
    };
  }
  function pasteBlock(e){
    const el=e.target;
    if(!el.dataset.ref) return;
    const text=e.clipboardData.getData("text/plain").replace(/\r\n?/g,"\n").replace(/\n$/,"");
    if(!/[\t\n]/.test(text)) return;
    e.preventDefault();
    const td=el.parentElement, row=td.parentElement, body=row.parentElement;
    const fields=[];
    // Validate the entire rectangle before changing a single cell.
    try{
      text.split("\n").forEach((line,i)=>line.split("\t").forEach((raw,j)=>{
        const field=body.rows[row.sectionRowIndex+i]?.cells[td.cellIndex+j]?.firstElementChild;
        if(!field || field.disabled) throw Error(say("Le collage dépasse la grille ou touche une cellule protégée.","Paste exceeds the grid or includes a locked cell."));
        const ref=field.dataset.ref;
        const value=field.type==="date"?raw.replace(/^(\d\d)\/(\d\d)\/(\d{4})$/,"$3-$2-$1"):raw;
        const check=field.cloneNode(true);
        check.value=value;
        if(check.value!==value) throw Error(ref+say(" — valeur invalide"," — invalid value"));
        typed({k:sheets[tab],ref,value});
        fields.push([field,value]);
      }));
      for(const [field,value] of fields){
        field.value=value;
        field.dispatchEvent(new Event("input",{bubbles:true}));
      }
    }catch(error){by("editError").textContent=error.message}
  }
  function typed({k,ref,value}){
    const type=info(k,ref[0]), s=value.trim();
    const invalid=()=>{throw Error(k+"!"+ref+say(" — valeur invalide"," — invalid value"))};
    if(!s) return null;
    if(type==="text"){
      if(s.length>32767 || /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(s)) invalid();
      return s;
    }
    if(type==="date"){
      const serial=Date.parse(s)/86400000+25569;
      if(!Number.isFinite(serial)||serial<61) invalid();
      return serial;
    }
    const n=Number(s.replace(",",".").replace(type==="percent"?/%$/:/$/,""));
    if(!Number.isFinite(n)||n<0||(type==="percent"&&n>100)||(k===FORM&&!Number.isInteger(n))) invalid();
    return type==="percent"?n/100:n;
  }
  function patch(zip,k,items){
    const path=sheetMeta.get(data()[k]).file;
    const doc=new DOMParser().parseFromString(fflate.strFromU8(zip[path]),"application/xml");
    const ns=doc.documentElement.namespaceURI;
    const create=name=>doc.createElementNS(ns,name);
    const body=doc.getElementsByTagNameNS(ns,"sheetData")[0];
    const rows=new Map([...body.children].map(r=>[+r.getAttribute("r"),r]));
    for(const item of items){
      const {ref}=item, n=+ref.slice(1), value=typed(item);
      let row=rows.get(n);
      if(!row){
        row=create("row");
        row.setAttribute("r",n);
        body.insertBefore(row,[...body.children].find(r=>+r.getAttribute("r")>n)||null);
        rows.set(n,row);
      }
      let cell=[...row.children].find(c=>c.getAttribute("r")===ref);
      if(!cell){
        cell=create("c");
        cell.setAttribute("r",ref);
        row.insertBefore(cell,[...row.children].find(c=>c.getAttribute("r")?.[0]>ref[0])||null);
      }
      if(cell.getElementsByTagNameNS(ns,"f").length) throw Error(k+"!"+ref);
      cell.replaceChildren();
      cell.removeAttribute("t");
      if(value===null) continue;
      if(typeof value==="number"){
        const v=create("v"); v.textContent=String(value); cell.append(v);
      }else{
        cell.setAttribute("t","inlineStr");
        const inline=create("is"), t=create("t");
        t.textContent=value;
        inline.append(t); cell.append(inline);
      }
    }
    // Never present a stale derived amount as the target after a cost edit.
    for(const {ref} of items){
      const n=+ref.slice(1);
      const derived=k===FORM ? ["E","F"] :
        k===CON && ref[0]==="G" ? ["N","O"] :
        k===CON && ref[0]==="N" ? ["O"] : [];
      for(const cell of rows.get(n).children){
        if(!derived.includes(cell.getAttribute("r")?.[0])) continue;
        if(!cell.getElementsByTagNameNS(ns,"f").length) continue;
        cell.getElementsByTagNameNS(ns,"v")[0]?.remove();
      }
    }
    zip[path]=fflate.strToU8(new XMLSerializer().serializeToString(doc));
  }
  function updated(){
    const source=blank?decodeBook(TEMPLATE):bytes;
    // Bound the entire archive, including unused drawings and attachments.
    let size=0;
    const zip=fflate.unzipSync(source,{filter:f=>{
      if((size+=f.originalSize)>80000000) throw Error(say("Classeur trop volumineux","Workbook too large"));
      return true;
    }});
    for(const k of sheets){
      const items=[...edits.values()].filter(item=>item.k===k);
      if(items.length) patch(zip,k,items);
    }
    // Ask Excel to refresh all linked formulas when opening the exported copy.
    const bookPath="xl/workbook.xml";
    const book=new DOMParser().parseFromString(fflate.strFromU8(zip[bookPath]),"application/xml");
    const calc=book.getElementsByTagNameNS("*","calcPr")[0];
    if(calc){
      calc.setAttribute("fullCalcOnLoad","1");
      calc.setAttribute("forceFullCalc","1");
      zip[bookPath]=fflate.strToU8(new XMLSerializer().serializeToString(book));
    }
    const updatedBytes=fflate.zipSync(zip);
    const db=parse(updatedBytes);
    for(const k of sheets){
      const ids=new Set();
      for(const row of db[k]){
        if(row.line<5 || (!manual() && (!row[0] || (k===FORM && row[0]==="Groupe")))) continue;
        const values=row.filter((_,i)=>!(k===FORM && i>=4) && !(k===CON && i===14));
        if(!values.some(v=>v!==""&&v!=null)) continue;
        if(!row[0] || ids.has(row[0]) ||
          (k===FORM && (zone(row[0])==="Groupe" || ![1,2,3].every(i=>Number.isInteger(row[i])&&row[i]>=0)
            || row[3]>row[2] || row[2]>row[1])) ||
          (k===PLAN && (!row[2]||!row[6])) ||
          (k===REG && !row[2]) || (k===CON && !Number.isFinite(row[6])))
          throw Error(say("Vérifiez les données et l’identifiant","Check fields and ID")+" — "+row.ref);
        ids.add(row[0]);
      }
    }
    return updatedBytes;
  }
  function apply(download){
    try{
      const changed=edits.size>0 || !!blank;
      if(changed) start(updated(),blank?"Dashboard.xlsx":current,true);
      if(changed || !download || failed) saveLocal();
      if(download){
        const a=document.createElement("a");
        a.href=URL.createObjectURL(new Blob([bytes],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}));
        a.download=current.replace(/\.xlsx$/i,"")+"-edit.xlsx";
        a.click();
        setTimeout(()=>URL.revokeObjectURL(a.href),30000);
        unsaved=false;
        by("editState").textContent=status();
      }
      if(!download || failed) toast(status());
    }catch(err){
      by("editError").textContent=tr(err.message);
    }
  }
  return {view,load,bind,apply,newBook,reset,canReplace,restore,clearLocal,
    switchTab(i){tab=i;offset=0;render()},
    move(step){offset=Math.max(0,offset+step);render()}
  };
})();
