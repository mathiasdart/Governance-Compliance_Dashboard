from pathlib import Path
import base64

src = Path(__file__).resolve().parent
root = src.parent

def read(name):
    return (src / name).read_text(encoding="utf-8")

def encode(path):
    return base64.b64encode((root / path).read_bytes()).decode("ascii")

parts = [
    "/*" + read("lucide-LICENSE") + read("fflate-LICENSE") +
    (root / "LICENSE").read_text(encoding="utf-8") + "*/",
    read("fflate.js"),
    ";const ICONS=" + read("icons.json") + ";",
    "const SAMPLE='" + encode("examples/KEROVA.xlsx") + "';",
    "const TEMPLATE='" + encode("templates/Dashboard.xlsx") + "';",
    "const EN=" + read("en.json") + ";",
    read("lang.js"), read("model.js"), read("editor.js"), read("ui.js"),
]
html = read("shell.html").replace("/*CSS*/", read("style.css") + read("editor.css")).replace("/*JS*/", "\n".join(parts))
(root / "app/KEROVA.html").write_text(html, encoding="utf-8")
