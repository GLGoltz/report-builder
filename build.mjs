// Report Builder: build script.
//
//   node build.mjs    writes index.html
//
// src/shell.html   page layout
// src/shared.js    icons and the accent colors from the logo, used by both pages
// src/style.css    styles, including the printed documents
// src/diagram/     the Network Diagram, built into diagram.html and shown in the Diagram tab
// src/*.js         data, core (storage, files, helpers), log, signoff (Cyber Hub 15 record), var, ssp, report (printing), main (shell)
// labs.json        Cyber Hub titles, questions and deliverables, made from the course pages by tools/labs.py
//
// The app ships no answers or expected values. See REPORT_BUILDER_SPEC.md, section 2.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const HERE = dirname(fileURLToPath(import.meta.url));
const read = (p) => readFileSync(join(HERE, p), "utf8");
const labs = JSON.stringify(JSON.parse(read("labs.json")));
const js = ["shared", "data", "core", "log", "signoff", "var", "ssp", "report", "main"].map((f) => read(`src/${f}.js`)).join("\n")
  .replace("/*LABS*/[]", () => labs);
// The favicon (favicon.svg) is inlined, so the page needs no other file.
const icon = `<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,${encodeURIComponent(read("favicon.svg").trim())}">`;
const withIcon = (s) => s.replace("</title>", () => "</title>" + icon);
const html = withIcon(read("src/shell.html")).replace("{{CSS}}", () => read("src/style.css")).replace("{{JS}}", () => js);
writeFileSync(join(HERE, "index.html"), html);
console.log("index.html", html.length, "bytes");
// The Diagram tab: its own page, shown in a frame so its code stays separate. See DIAGRAM_SPEC.md.
const dhtml = withIcon(read("src/diagram/shell.html")).replace("{{CSS}}", () => read("src/diagram/style.css")).replace("{{JS}}", () => read("src/shared.js") + "\n" + read("src/diagram/app.js"));
writeFileSync(join(HERE, "diagram.html"), dhtml);
console.log("diagram.html", dhtml.length, "bytes");
// The Copy button that the lab pages show in a terminal block. snippets.json comes from tools/labs.py.
const chtml = read("src/copy.html").replace("/*SNIPPETS*/{}", () => JSON.stringify(JSON.parse(read("snippets.json"))).replace(/</g, "\\u003c"));
writeFileSync(join(HERE, "copy.html"), chtml);
console.log("copy.html", chtml.length, "bytes");
