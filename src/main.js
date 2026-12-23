// ------------------------------------------------------------------ app shell
// The rail is navigation only: the circles show the step's number, not progress (Gabriel's call, Nov 24 2026).
// The status functions still feed the export's "still empty" list.
function stepBtn(tab, key, title, sub, status, num) {
  return h("button", { class: "step", "aria-current": String(state[tab] === key), onclick: () => { state[tab] = key; state.sel = null; renderAll(); $("work").scrollTop = 0; } },
    h("span", { class: "n", "aria-hidden": "true" }, num || ""),
    h("span", {}, h("b", {}, title), sub ? h("small", {}, sub) : null), statusDot(status));
}
// Status differs by shape as well as color: hollow, half, filled.
const STATUS = { "": ["", "Not started"], part: ["part", "In progress"], done: ["done", "Complete"] };
function statusDot(s) { const [c, t] = STATUS[s] || STATUS[""]; return h("span", { class: "dotw" }, h("i", { class: "dot " + c, "aria-hidden": "true" }), h("span", { class: "sr" }, ", " + t.toLowerCase())); }
const dotKey = () => h("div", { class: "dotkey", "aria-hidden": "true" }, Object.values(STATUS).map(([c, t]) => h("span", {}, h("i", { class: "dot " + c }), t)));
const railItems = () => [...(state.tab === "log" ? railLog() : state.tab === "var" ? railVar() : railSsp()).flat(), dotKey(), h("button", { class: "trash railreset", onclick: resetTab }, ico("trash"), `Reset ${TABNAME[state.tab]}`)];
// The line under the top bar is redrawn while the team types. This keeps the button's beat in step instead of starting over.
const beatAt = () => `--at:-${Math.round(performance.now() % 2000)}ms`;
// Refreshes the dots and the facts line in place, so a click that is under way is not lost.
function refreshStatus() {
  if (state.tab === "diagram") return;
  const fresh = railItems();
  [...$("rail").children].forEach((c, i) => { const a = c.querySelector(".dotw"), b = fresh[i]?.querySelector?.(".dotw"); if (a && b && a.innerHTML !== b.innerHTML) a.replaceWith(b); });
  const tiles = $("tiles"), l = state.tab === "log" && LABS.find((x) => x.num === state.log);
  if (tiles && l) tiles.replaceWith(hubTiles(l));
}
for (const ev of ["change", "click"]) document.addEventListener(ev, (e) => { if (e.target.closest?.("#work, #modal")) setTimeout(refreshStatus, 60); });
document.addEventListener("keydown", (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); backupNow(); } });
function renderRail() {
  const r = $("rail"), y = r.scrollTop;
  r.replaceChildren(...railItems());
  r.scrollTop = y;
}
function renderWork() {
  const w = $("work");
  const parts = [].concat(state.tab === "log" ? viewLog() : state.tab === "var" ? viewVar() : viewSsp()).flat(Infinity).filter(Boolean);
  // The page opens like every box in the design language: an amber rule across the top, a label, then the title. The band
  // is part of the white page, in the same tint as the open section in the list, so the title belongs to what is below it.
  const title = parts[0]?.tagName === "H2" ? parts.shift() : null, facts = parts[0]?.id === "tiles" ? parts.shift() : null;
  let label = { log: "Team Log", var: "Vulnerability Assessment Report", ssp: "System Security Plan" }[state.tab];
  const hub = title?.textContent.match(/^(Cyber Hub \d+): (.+)$/); if (hub) { label = hub[1]; title.textContent = hub[2]; }
  const page = h("div", { class: "sheet" }, title ? h("header", { class: "pagehead" }, boxLabel(label), title, facts) : null, ...parts);
  w.replaceChildren(h("div", { class: "pagewrap" }, page));
  if (state.tab === "log") page.append(h("div", { class: "tools", style: "margin-top:24px" }, h("button", { onclick: () => exportDoc("log") }, "Export the whole Team Log as PDF")));
}
function renderPanel() {
  const p = $("panel");
  let content = null;
  if (state.tab === "var" && state.var === "findings" && state.sel) { const f = V().findings.find((x) => x.id === state.sel); if (f) content = findingPanel(f); }
  if (state.tab === "var" && state.var === "triage" && state.sel) { const t = V().triage.find((x) => x.id === state.sel); if (t) content = triagePanel(t); }
  if (!content) { p.hidden = true; return; }
  const y = p.scrollTop; p.hidden = false; p.replaceChildren(...[].concat(content).flat(Infinity).filter(Boolean)); p.scrollTop = y;
}
// The team's logo and name lead every tab, in the space the app's name takes until there is a logo.
function renderBrand() {
  const go = () => { state.tab = "log"; state.log = "cover"; state.sel = null; renderAll(); $("work").scrollTop = 0; }, b = $("brand"), { logo, company } = doc.meta;
  const rack = rackNum(), key = [logo, company, rack].join("|"); if (b.dataset.key === key) return; b.dataset.key = key;
  b.replaceChildren(...[logo ? h("button", { class: "brandlogo", title: "Go to the cover page", "aria-label": `${company || "Company"} logo. Go to the cover page.`, onclick: go }, h("img", { src: logo, alt: "" })) : null,
    h("div", { class: "brandtx" }, h("b", { title: company || null }, company || "Report Builder"), h("small", {}, (company ? "Report Builder" : "Cyber Hub") + (rack ? " · Rack " + rack : "")))].filter(Boolean));
}
function renderAll() {
  for (const b of document.querySelectorAll("[data-tab]")) b.setAttribute("aria-selected", String(b.dataset.tab === state.tab));
  renderBrand(); applyAccent(doc.meta.logo, doc.meta.stdColors);
  const dg = state.tab === "diagram", f = $("dframe");
  document.querySelector(".main").classList.toggle("diagram", dg);
  $("rail").hidden = dg; $("work").hidden = dg;
  if (f) f.classList.toggle("offstage", !dg);
  if (dg) { $("panel").hidden = true; renderSaveBar(); fillWho(); reloadDiagram(); return; }
  const wy = $("work").scrollTop;
  renderRail(); renderWork(); renderPanel(); renderSaveBar(); fillWho();
  $("work").scrollTop = wy;
}

// ---- save bar
function renderSaveBar() {
  const bar = $("savebar"), s = $("saved"), b = $("backup");
  bar.classList.toggle("bad", saveFailed || !db);
  if (!db) s.textContent = "This browser cannot save your work. Save a team file.";
  else if (saveFailed) s.textContent = "Your work was not saved. Back up now.";
  else s.textContent = doc.meta.updated ? `Saved in this browser ${fmtTime(doc.meta.updated).replace(/^.*?, /, "at ")}` : "Saves in this browser";
  const age = Date.now() - (lastBackup || sessionStart), edited = !!doc.meta.updated && dirtySinceBackup;
  const act = $("bkact"), ok = (s) => b.replaceChildren(h("span", { class: "bk ok" }, h("i"), s)), warn = (s) => b.replaceChildren(h("span", { class: "bk red" }, h("i"), s));
  // Only the button carries the red. The words beside it say why.
  const red = (label, fn) => act.replaceChildren(h("span", { class: "bkwarn", style: beatAt() }, h("button", { onclick: fn }, label)));
  if (backupState === "on") { ok(lastBackup ? `Automatic backup, ${ago(lastBackup)}` : "Automatic backup on"); act.replaceChildren(); }
  else if (backupState === "paused") { warn("Automatic backup is paused"); red("Resume backups", resumeBackup); }
  else if (edited && (!lastBackup || age > 20 * 60e3)) { warn(lastBackup ? `Last backup ${ago(lastBackup)}` : "This work has no backup"); red("Back up now", backupNow); }
  else { ok(lastBackup ? `Backed up ${ago(lastBackup)}` : "Nothing to back up yet"); act.replaceChildren(...(lastBackup ? [h("button", { onclick: backupNow }, "Back up now")] : [])); }
}
setInterval(renderSaveBar, 60e3);
setInterval(() => writeBackup(false), BACKUP_EVERY);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") { save(); writeBackup(false); } });
window.addEventListener("beforeunload", (e) => {
  if (dirtySinceBackup && backupState !== "on" && doc.meta.updated && Date.now() - (lastBackup || 0) > 20 * 60e3) { e.preventDefault(); e.returnValue = ""; }
});

// ---- who's typing
function fillWho() { }
// ---- tabs and menus
for (const b of document.querySelectorAll("[data-tab]")) b.addEventListener("click", () => { state.tab = b.dataset.tab; state.sel = null; renderAll(); $("work").scrollTop = 0; });
const menu = $("filemenu"), mbtn = $("b-file");
const items = [...menu.querySelectorAll("button")];
for (const b of items) b.prepend(ico(b.dataset.i));
// The menu hangs from the bottom edge of the top bar, in line with its button.
function setMenu(open, focus) {
  menu.hidden = !open; mbtn.setAttribute("aria-expanded", String(open));
  if (open) menu.style.top = document.querySelector(".bar").getBoundingClientRect().bottom - mbtn.parentElement.getBoundingClientRect().top + "px";
  if (open && focus) items[0].focus();
}
mbtn.addEventListener("click", (e) => { e.stopPropagation(); setMenu(menu.hidden, e.detail === 0); });
document.addEventListener("click", () => setMenu(false));
window.addEventListener("blur", () => setMenu(false));   // a click in the diagram lands in its own frame
menu.addEventListener("keydown", (e) => {
  const i = items.indexOf(document.activeElement), to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: items.length - 1 }[e.key];
  if (to !== undefined) { e.preventDefault(); items[(to + items.length) % items.length].focus(); }
  if (e.key === "Escape") { setMenu(false); mbtn.focus(); }
  if (e.key === "Tab") setMenu(false);
});
$("b-export").addEventListener("click", () => {
  if (state.tab === "diagram") return exportDoc("diagram");
  if (state.tab === "var") return exportDoc("var");
  if (state.tab === "ssp") return exportDoc("ssp");
  const l = LABS.find((x) => x.num === state.log);
  ask("Export the Team Log", [h("p", {}, "For a lab, export that Cyber Hub's section. For the final submission, export the whole log.")],
    [["Cancel"], ["Whole log", () => exportDoc("log")], l ? [`Cyber Hub ${l.num}`, () => exportDoc("log-hub", l.num), "primary"] : ["Cyber Hub 00", () => exportDoc("log-hub", "00"), "primary"]]);
});
$("b-png").addEventListener("click", async () => {
  const src = await diagramPNG(true); if (!src) return toast("The diagram is empty. Record a device or a cable first.", true);
  const a = h("a", { href: src, download: ((doc.meta.company || "network").replace(/[^\w-]+/g, "-").replace(/^-|-$/g, "") || "network") + "-diagram-" + today() + ".png" });
  document.body.append(a); a.click(); a.remove(); toast("PNG downloaded.");
});
$("b-share").addEventListener("click", async () => {
  let url = ""; try { url = await dframe().rbShareURL(); } catch {}
  if (!url) return toast("The share link was not created. Reload the page, then try again.", true);
  try { await navigator.clipboard.writeText(url); toast("Share link copied. Anyone with this link can view this version of your diagram."); }
  catch { ask("Diagram share link", [h("p", {}, "Select the link and copy it."), h("textarea", { readonly: true, onfocus: (e) => e.target.select() }, url)], [["Close"]]); }
});
$("b-save").addEventListener("click", backupNow);
$("b-open").addEventListener("click", async () => {
  const f = await pickFile(".cyberhub,application/json"); if (!f) return;
  let x; try { x = parseTeamFile(await f.text()); } catch (e) { return toast(e.message, true); }
  const newer = doc.meta.updated > x.savedAt + 60e3 && imageRefs(doc).size + JSON.stringify(doc.log).length > 2000;
  ask("Open this team file?", [h("p", {}, `${f.name}, saved ${x.savedAt ? fmtTime(x.savedAt) : "at an unknown time"}${x.savedBy ? " by " + x.savedBy : ""}.`),
    newer ? h("p", { class: "note warn" }, `This browser has work from ${fmtTime(doc.meta.updated)}, which is newer than this file. The file replaces the newer work. A copy of the newer work stays in History.`) : h("p", {}, "The file replaces the work in this browser. A copy of your current work stays in History.")],
    [["Cancel"], ["Add to my work instead", () => mergeFile(x)], ["Open file", () => loadTeamFile(x).then(() => toast("Team file opened.")), "primary"]]);
});
$("b-merge").addEventListener("click", async () => {
  const f = await pickFile(".cyberhub,application/json"); if (!f) return;
  try { mergeFile(parseTeamFile(await f.text())); } catch (e) { toast(e.message, true); }
});
$("b-history").addEventListener("click", showHistory);
$("b-setup").addEventListener("click", () => {
  const framed = (() => { try { return window.self !== window.top; } catch { return true; } })();
  if (framed) return ask("Open the app on its own page", [h("p", {}, "Automatic backup does not work inside another page, such as a preview. Set up the backup at the Report Builder's own address:"), h("p", {}, h("code", {}, "https://glgoltz.github.io/report-builder/"))], [["OK", null, "primary"]]);
  if (!canAutoBackup()) return ask("Automatic backup is not available", [h("p", {}, "Automatic backup works in Chrome and Edge on Windows, Mac and Chromebook laptops. Phones, tablets, Firefox, Safari and Brave do not support automatic backup."), h("p", {}, "At the end of each session, select Back up now at the top of the page. Then upload the file to your team's Google Drive folder.")], [["OK", null, "primary"]]);
  ask("Set up automatic backup", [h("p", {}, "Choose where to keep your backup file. The Report Builder updates the file every few minutes while you work, and again when you leave the page."),
    h("p", {}, "If this laptop has Google Drive for desktop, choose your team's Drive folder, and Drive uploads each backup for you. Otherwise, choose Documents, and upload the file to Drive at the end of each session.")],
    [["Cancel"], ["Choose the file", setupBackup, "primary"]]);
});
// ---- reset
// Every reset asks first and keeps a copy in History. The company name and logo stay until the whole project is reset,
// because every tab uses them.
const TABNAME = { log: "Team Log", var: "VAR", ssp: "SSP" };
async function doReset(label, fn, done) {
  if (!(await snapshot("Before resetting " + label))) return toast("The reset stopped, because History could not keep a copy of your work.", true);
  await fn(); state.sel = null; await save(); renderAll(); $("work").scrollTop = 0; toast(done);
}
const signedNote = (nums) => (nums.includes("15") && doc.log.hubs["15"]?.extra?.restore?.sign ? h("p", { class: "note warn" }, "This also removes the instructor's sign-off in Cyber Hub 15.") : null);
function resetTab() {
  const t = state.tab, name = TABNAME[t], kept = " To restore your work later, select File > History.";
  const one = t === "log" && LABS.find((x) => x.num === state.log);
  const whole = () => doReset("the " + name, () => { doc[t] = blankDoc()[t]; commit(); }, `The ${name} was reset. History has a copy.`);
  const what = { log: "the roster, the team agreement, and every session, ticket, answer and screenshot in every Cyber Hub", var: "every host, scanner result, finding and recommendation", ssp: "every section of the security plan" }[t];
  if (one) return ask("Reset the Team Log?", [h("p", {}, `You can clear Cyber Hub ${one.num} alone, or the whole Team Log: ${what}.`), signedNote(["15"]), h("p", {}, "Your company name and logo stay." + kept)].filter(Boolean),
    [["Cancel"], [`Reset Cyber Hub ${one.num}`, () => doReset("Cyber Hub " + one.num, () => { delete doc.log.hubs[one.num]; commit(); }, `Cyber Hub ${one.num} was reset. History has a copy.`), "danger"], ["Reset the whole Team Log", whole, "danger solid"]]);
  ask(`Reset the ${name}?`, [h("p", {}, `This removes ${what}.`), t === "log" ? signedNote(["15"]) : null, h("p", {}, (t === "log" ? "Your company name and logo stay." : "The other tabs do not change.") + kept)].filter(Boolean), [["Cancel"], [`Reset the ${name}`, whole, "danger solid"]]);
}
const PHRASE = "Yes, reset my project.";
const plainWords = (s) => s.toLowerCase().replace(/[^a-z ]+/g, " ").replace(/\s+/g, " ").trim();
function resetProject() {
  const ok = () => plainWords(inp.value) === plainWords(PHRASE);
  const run = () => doReset("the project", async () => {
    await writeBackup(false); await forgetBackup();
    doc = blankDoc(); state.tab = "log"; state.log = "cover"; reloadDiagram(); dirtySinceBackup = false;
  }, "The project was reset. History has a copy.");
  const inp = h("input", { id: "resetphrase", autocomplete: "off", spellcheck: "false", oninput: () => { $("m-acts").lastElementChild.disabled = !ok(); }, onkeydown: (e) => { if (e.key === "Enter" && ok()) { closeModal(); run(); } } });
  ask("Reset the whole project?", [
    h("p", {}, "This clears the Team Log, the diagram, the VAR, the SSP, your company name and your logo from this browser."),
    signedNote(["15"]),
    h("p", {}, "History keeps a copy on this laptop for 14 days. For a copy that lasts, save a team file first. Automatic backup stops, so the new project does not replace your old backup file."),
    h("div", { class: "tools", style: "margin:0 0 16px" }, h("button", { onclick: backupNow }, ico("save"), "Save team file")),
    h("label", { for: "resetphrase" }, "To confirm, type: ", h("b", {}, PHRASE)), inp].filter(Boolean),
    [["Cancel"], ["Reset the project", run, "danger solid"]]);
  $("m-acts").lastElementChild.disabled = true; inp.focus();
}
$("b-resetall").addEventListener("click", resetProject);
// ---- welcome: shown once per browser (and again when WELCOME_V changes), and from the menu
const WELCOME_KEY = "cyberhub-reports-welcome", WELCOME_V = "3";
// The lab pages' callout: a colored rule across the top, the label with its icon, then the title.
const callout = (kind, title, ...kids) => h("div", { class: "callout " + kind, role: kind === "danger" ? "note" : null }, boxLabel(kind[0].toUpperCase() + kind.slice(1)), h("p", { class: "ct" }, title), ...kids);
function welcomeBody() {
  const b = (s) => h("b", {}, s), li = (...k) => h("li", {}, ...k);
  return [
    h("p", { class: "wlead" }, "The Report Builder holds your team's project records. You fill in the forms, and the Report Builder formats every PDF you submit."),
    h("div", { class: "wcols" },
      callout("note", "Tabs", h("ul", {},
        li(b("Team Log: "), "cover page, team agreement, and a section for each Cyber Hub"),
        li(b("Diagram: "), "a drawing of the network on your rack"),
        li(b("VAR: "), "your report about another team's network, in Cyber Hub 12"),
        li(b("SSP: "), "the security plan for your own network, in Cyber Hub 13"))),
      callout("caution", "Saving your work", h("p", {}, "Your work is saved only in this browser on this laptop."), h("ul", {},
        li(b("End of every session: "), "select ", b("File > Save team file"), ", and upload the file to your team's Drive folder."),
        li(b("On another laptop: "), "select ", b("File > Open team file"), "."),
        li(b("In Chrome or Edge: "), "select ", b("Set up automatic backup"), " in the same menu.")))),
    callout("danger", "Keep the VAR confidential", h("p", {}, "Your VAR describes how to attack another team's network. Share the VAR only with that team and your instructor.")),
  ];
}
function showWelcome(first) {
  ask(first ? "Welcome to the Report Builder" : "About the Report Builder", welcomeBody(), [[first ? "I understand" : "Close", null, "primary"]]);
  if (first) modalClosed = () => { try { localStorage.setItem(WELCOME_KEY, WELCOME_V); } catch {} };
  $("modal").querySelector(".card").classList.add("wide");
}
$("b-help").addEventListener("click", () => showWelcome(false));

// ---- history
async function showHistory() {
  let list = []; try { list = (await historyList()).sort((a, b) => b.at - a.at); } catch {}
  if (!list.length) return ask("History", [h("p", {}, "No saved versions yet. The Report Builder saves a new version every few minutes while you work.")], [["OK", null, "primary"]]);
  ask("History", [h("p", {}, "A restored version replaces your current work. History keeps a copy of your current work first."),
    h("ul", { class: "hist" }, list.slice(0, 120).map((x) => h("li", {}, h("span", {}, h("b", {}, fmtTime(x.at)), " · ", x.label, x.by ? " · " + x.by : ""),
      h("button", { class: "small", onclick: async () => { closeModal(); await snapshot("Before restoring"); try { doc = normalize(JSON.parse(x.json)); commit(); await save(); renderAll(); toast("Restored the version from " + fmtTime(x.at) + "."); } catch { toast("That version was not restored.", true); } } }, "Restore"))))],
  [["Close"]]);
}

// ---- merge a teammate's file: add what's missing, overwrite nothing
async function mergeFile(x) {
  await snapshot("Before adding a teammate's file");
  const o = x.doc; let n = { hosts: 0, triage: 0, findings: 0, sessions: 0, problems: 0, images: 0, poam: 0, answers: 0 };
  for (const id in x.images) if (!images[id]) { images[id] = x.images[id]; try { await imgPut(id, x.images[id]); } catch {} }
  const V2 = doc.var;
  for (const hst of o.var.hosts) if (!V2.hosts.some((y) => y.ip === hst.ip)) { V2.hosts.push(hst); n.hosts++; }
  for (const t of o.var.triage) if (!V2.triage.some((y) => y.id === t.id || (y.oid === t.oid && y.port === t.port))) { V2.triage.push(t); n.triage++; }
  for (const f of o.var.findings) if (!V2.findings.some((y) => y.id === f.id)) { V2.findings.push(f); n.findings++; }
  for (const num in o.log.hubs) {
    const a = hubData(num), b = o.log.hubs[num];
    for (const s of b.sessions) if (!a.sessions.some((y) => y.date === s.date && y.who === s.who)) { a.sessions.push(s); n.sessions++; }
    for (const p of b.problems) if (!a.problems.some((y) => y.broke === p.broke && y.fixed === p.fixed)) { a.problems.push(p); n.problems++; }
    for (const id of b.shots || []) { a.shots = a.shots || []; if (!a.shots.includes(id)) { a.shots.push(id); n.images++; } }
    for (const k in b.answers) if (!(a.answers[k] || "").trim() && (b.answers[k] || "").trim()) { a.answers[k] = b.answers[k]; n.answers++; }
    for (const k in b.deliv) { const ad = a.deliv[k] || (a.deliv[k] = { images: [], note: "", link: "" }); for (const id of b.deliv[k].images || []) if (!ad.images.includes(id)) { ad.images.push(id); n.images++; } if (!ad.note && b.deliv[k].note) ad.note = b.deliv[k].note; if (!ad.link && b.deliv[k].link) ad.link = b.deliv[k].link; }
    if (!a.commands.trim() && b.commands) a.commands = b.commands; else if (b.commands && !a.commands.includes(b.commands)) a.commands += "\n\n" + b.commands;
  }
  if (o.diagram && !doc.diagram) { doc.diagram = o.diagram; n.diagram = 1; }
  for (const r of o.ssp.poam) if (!doc.ssp.poam.some((y) => y.source && y.source === r.source && y.weakness === r.weakness)) { doc.ssp.poam.push(r); n.poam++; }
  commit(); renderAll();
  const parts = Object.entries({ findings: "findings", hosts: "hosts", triage: "scanner results", sessions: "sessions", problems: "problems", answers: "answers", images: "screenshots", poam: "POA&M rows", diagram: "diagram" }).filter(([k]) => n[k]).map(([k, t]) => `${n[k]} ${t}`);
  toast(parts.length ? "Added " + parts.join(", ") + "." : "Nothing new in that file.");
}

// ---- start
const sessionStart = Date.now();
(async function init() {
  try { db = await openDB(); } catch { db = null; }
  if (db) {
    try { const s = await kvGet("doc"); if (s) doc = normalize(JSON.parse(s)); } catch {}
    try { images = await imgAll(); } catch {}
    try { lastBackup = (await kvGet("lastBackup")) || 0; } catch {}
    await restoreBackupHandle();
    try { if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist(); } catch {}
  }
  dirtySinceBackup = !!doc.meta.updated && doc.meta.updated > lastBackup;
  if (location.hash === "#diagram") state.tab = "diagram";
  // The Diagram tab's page loads once the document is here, and stays loaded (off screen) so exports can draw it.
  document.querySelector(".main").prepend(h("iframe", { id: "dframe", src: "diagram.html", title: "Network diagram", class: "offstage" }));
  renderAll();
  let seen = ""; try { seen = localStorage.getItem(WELCOME_KEY) || ""; } catch {}
  if (seen !== WELCOME_V) showWelcome(true);
})();
