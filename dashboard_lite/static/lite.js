"use strict";
// Every value from the vault is untrusted: it only ever reaches the page as textContent.
(() => {
  const GROUPS = [["1-Projects", "Projects"], ["2-Areas", "Areas"], ["3-Resources", "Resources"], ["4-Archive", "Archive"]];
  // Same buckets as vault/para.py canonical_para: "10 - Projects" and "zz_archive" join the four groups.
  function bucket(name) {
    let word = String(name || "").trim().toLowerCase();
    if (/^\d/.test(word)) word = word.replace(/^\d+[\s._\-\u2013\u2014]*/, "");
    else word = word.replace(/^[z]{1,4}[\s._\-\u2013\u2014]+/, "");
    if (word === "project" || word === "projects") return "1-Projects";
    if (word === "area" || word === "areas") return "2-Areas";
    if (word === "resource" || word === "resources") return "3-Resources";
    if (word === "archive") return "4-Archive";
    return "";
  }
  const ORDER = ["blocked", "doing", "review", "todo", "done"];
  const $ = (id) => document.getElementById(id);
  let token = location.hash.slice(1) || sessionStorage.getItem("lite-token") || "";
  if (location.hash) { sessionStorage.setItem("lite-token", token); history.replaceState(null, "", location.pathname + location.search); }
  let tasks = [], selected = new URLSearchParams(location.search).get("task") || "", onlyNeeds = false;
  let csrf = "", lastSync = null, lastState = "", login = { state: "none", name: "" };

  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = String(text);
    return node;
  };
  const statusOf = (t) => (t.error ? "unreadable" : (t.status || "todo").toLowerCase());
  const notice = (text) => { $("notice").textContent = text; $("notice").hidden = !text; };

  async function api(path, post) {
    const headers = { "X-Lite-Token": token };
    if (post) Object.assign(headers, { "X-Lite-CSRF": csrf, "Content-Type": "application/json" });
    const body = post ? JSON.stringify(post === true ? {} : post) : undefined;
    const reply = await fetch(path, { method: post ? "POST" : "GET", headers, body, cache: "no-store" });
    if (reply.status === 401) throw new Error("Open the full link the panel printed when it started.");
    if (!reply.ok) {
      const said = await reply.json().catch(() => ({}));
      throw new Error(said.notice || "The panel answered " + reply.status + ".");
    }
    return reply.json();
  }

  async function refresh() {
    try {
      const data = await api("/api/tasks");
      tasks = data.tasks;
      csrf = data.csrf;
      drawSync(data.sync);
      drawLogin(data.login);
      const at = new Date(data.read_at);
      $("read").textContent = "read " + (isNaN(at) ? data.read_at : at.toLocaleTimeString());
      notice("");
      drawList();
      if (selected) await openTask(selected, false);
    } catch (err) { notice(err.message); }
  }

  // The sync state is a badge only: offline or a conflict never raises an error box.
  function drawSync(s) {
    const badge = $("sync"), note = $("sync-note");
    const shown = s && !["off", "local"].includes(s.state);
    badge.hidden = !shown;
    note.hidden = !(shown && s.notice);
    if (!shown) return;
    lastSync = s.last_sync;
    const at = s.last_sync ? new Date(s.last_sync) : null;
    const when = at && !isNaN(at) ? at.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "";
    const pending = s.pending ? s.pending + (s.pending > 1 ? " changes" : " change") + " pending" : "";
    const text = {
      ok: pending || (when ? "synced " + when : "synced"),
      offline: "offline" + (pending ? " · " + pending : ""),
      conflict: "conflict · edits kept here",
      error: "sync paused",
      auth: "inicia sesión",
      idle: "syncing…",
    }[s.state] || s.state;
    badge.textContent = text;
    lastState = s.state;
    badge.className = "sync " + s.state;
    badge.title = s.notice || (when ? "last sync " + when : "not synced yet");
    note.textContent = s.notice || "";
  }

  // The token goes out once in the login POST and is wiped from the field right away; replies never carry it.
  function drawLogin(state) {
    if (state) login = state;
    const on = login.state === "on";
    $("login").hidden = login.state === "none";
    $("login").textContent = on ? "conectado como " + login.name : "sin sesión";
    $("login").classList.toggle("on", on);
    $("login-fields").hidden = on;
    $("logout").hidden = !on;
    $("login-state").textContent = on ? "Conectado a Bitbucket como " + login.name + "."
      : "Sin sesión: la sincronización con Bitbucket necesita tu correo y un token de API.";
  }
  const loginNote = (text) => { $("login-note").textContent = text; $("login-note").hidden = !text; };
  function toggleLogin(open) {
    const form = $("login-form");
    form.hidden = !open;
    $("login").setAttribute("aria-expanded", String(open));
    if (open && login.state !== "on") $("login-email").focus();
  }

  async function signIn(event) {
    event.preventDefault();
    const sent = { email: $("login-email").value.trim(), token: $("login-token").value };
    $("login-token").value = "";
    $("login-go").disabled = true;
    loginNote("");
    try {
      drawLogin(await api("/api/login", sent));
      await syncNow();
    } catch (err) { loginNote(err.message); }
    $("login-go").disabled = false;
  }

  async function signOut() {
    try { drawLogin(await api("/api/logout", true)); loginNote(""); } catch (err) { loginNote(err.message); }
  }

  async function syncNow() {
    $("refresh").disabled = true;
    try { if (csrf) drawSync(await api("/api/sync", true)); } catch (err) { /* the badge keeps its last state */ }
    $("refresh").disabled = false;
    await refresh();
  }

  async function poll() {
    try {
      const s = await api("/api/sync");
      if (lastSync !== null && s.last_sync !== lastSync) await refresh(); else drawSync(s);
    } catch (err) { /* the next poll tries again */ }
  }

  function drawList() {
    const list = $("list"), needs = tasks.filter((t) => t.needs_you);
    $("needs-n").textContent = needs.length;
    const shown = onlyNeeds ? needs : tasks;
    $("count").textContent = shown.length + (onlyNeeds ? " need you" : " tasks");
    list.replaceChildren();
    if (!shown.length) { list.append(el("p", "empty", onlyNeeds ? "Nothing needs you right now." : "No rooms in this folder.")); return; }
    const groups = GROUPS.map(([key, label]) => [label, shown.filter((t) => bucket(t.para) === key)])
      .filter(([, inPara]) => inPara.length);
    const other = shown.filter((t) => !bucket(t.para));
    if (other.length) groups.push(["Other", other]);
    for (const [label, inPara] of groups) {
      const group = el("section", "group");
      group.append(el("h3", "", label + " (" + inPara.length + ")"));
      const states = [...new Set(inPara.map(statusOf))].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
      for (const state of states) {
        group.append(el("div", "status", state));
        for (const t of inPara.filter((x) => statusOf(x) === state)) group.append(row(t));
      }
      list.append(group);
    }
  }
  const rank = (s) => (s === "unreadable" ? -1 : ORDER.indexOf(s) < 0 ? ORDER.length : ORDER.indexOf(s));

  function row(t) {
    const button = el("button", "task" + (t.rel === selected ? " sel" : "") + (t.needs_you ? " need" : "") + (t.error ? " bad" : ""));
    button.type = "button";
    button.append(el("span", "badge " + statusOf(t), statusOf(t)), el("span", "title", t.title || t.rel));
    const meta = el("span", "meta");
    if (t.id) meta.append(el("span", "", t.id));
    if (t.owner_bot) meta.append(el("span", "", "@" + t.owner_bot));
    if (t.updated) meta.append(el("span", "", t.updated));
    const open = t.questions.filter((q) => !q.done).length;
    if (t.needs_you) meta.append(el("span", "flag", open ? open + " open question" + (open > 1 ? "s" : "") : "needs input"));
    if (t.error) meta.append(el("span", "flag", t.error));
    button.append(meta);
    button.addEventListener("click", () => openTask(t.rel, true));
    return button;
  }

  async function openTask(rel, scroll) {
    selected = rel;
    drawList();
    const box = $("detail");
    let t;
    try { t = await api("/api/task?rel=" + encodeURIComponent(rel)); } catch (err) {
      box.replaceChildren(el("p", "empty", "This room is gone or cannot be read."));
      $("detail-title").textContent = "Task";
      return;
    }
    $("detail-title").textContent = t.title || t.rel;
    const facts = el("dl", "facts");
    for (const [k, v] of [["id", t.id], ["status", statusOf(t)], ["owner", t.owner_bot], ["updated", t.updated],
                          ["waiting", t.waiting], ["next", t.next], ["turn", t.turn], ["taken by", t.taken_by],
                          ["folder", t.rel], ["needs you", t.needs_you ? "yes" : "no"]]) {
      if (v) facts.append(el("dt", "", k), el("dd", "", v));
    }
    const parts = [facts];
    if (t.error) parts.push(el("p", "flag", t.error));
    if (t.questions.length) {
      parts.push(el("h3", "section", "Open questions"));
      const qs = el("ul", "qs");
      for (const q of t.questions) qs.append(el("li", q.done ? "done" : "", (q.done ? "✓ " : "? ") + q.q + (q.a ? " → " + q.a : "")));
      parts.push(qs);
    }
    if (t.body) parts.push(el("h3", "section", /\.md$/i.test(t.rel) ? "Note" : "TASK.md"), el("pre", "brief", t.body));
    parts.push(el("h3", "section", "Last messages"));
    if (t.chat.length) {
      const chat = el("ul", "chat");
      for (const m of t.chat) {
        const li = el("li");
        const head = el("div");
        head.append(el("span", "who", m.who), el("span", "at", m.at));
        li.append(head, el("div", "text", m.text));
        chat.append(li);
      }
      parts.push(chat);
    } else parts.push(el("p", "empty", "No messages yet."));
    if (t.resources.length) parts.push(el("h3", "section", "Resources"), el("p", "files", t.resources.join("  ·  ")));
    box.replaceChildren(...parts);
    box.scrollTop = 0;
    if (scroll && matchMedia("(max-width: 759px)").matches) $("detail-title").scrollIntoView({ behavior: "smooth" });
  }

  $("needs").addEventListener("click", () => {
    onlyNeeds = !onlyNeeds;
    $("needs").setAttribute("aria-pressed", String(onlyNeeds));
    drawList();
  });
  $("refresh").addEventListener("click", syncNow);
  $("login").addEventListener("click", () => toggleLogin($("login-form").hidden));
  $("sync").addEventListener("click", () => { if (lastState === "auth") toggleLogin(true); });
  $("login-form").addEventListener("submit", signIn);
  $("logout").addEventListener("click", signOut);
  if (new URLSearchParams(location.search).get("login") === "1") toggleLogin(true);
  setInterval(poll, 30000);
  if (new URLSearchParams(location.search).get("needs") === "1") $("needs").click();
  refresh();
})();
