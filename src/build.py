from pathlib import Path
import base64
p=Path(__file__).parent
read=lambda f:(p/f).read_text(encoding='utf-8')
html=read("shell.html").replace("/*CSS*/",read("style.css")).replace("/*JS*/","\n".join(["/*"+read("lucide-LICENSE")+read("fflate-LICENSE")+"*/",read("fflate.js"),";const ICONS="+read("icons.json")+", SAMPLE='"+base64.b64encode((p.parent/"KEROVA.xlsx").read_bytes()).decode()+"';",";const EN="+read("en.json")+";",read("lang.js"),read("model.js"),read("ui.js")]))
(p.parent/"KEROVA.html").write_text(html,encoding='utf-8')
