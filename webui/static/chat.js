// CHAT-MOBILE.7: the task chat page. It renders ChatViewModel events (message, delta, done, using_changed, attached)
// and nothing else; every chat text is set with textContent, never parsed as HTML. Live: refetch on the SSE "change".
"use strict";

const $ = (id) => document.getElementById(id);
const ROOM = new URLSearchParams(location.search).get("room") || "";
const ROOM_OK = /^[A-Za-z0-9._:-]{1,80}$/.test(ROOM);
const HEX = /^#[0-9a-fA-F]{6}$/;
const STATES = { todo: "#6a7fa8", doing: "#e08a3a", review: "#9a6ad0", done: "#5fb06e", blocked: "#e0563a" };
const NAMES = { claude: "Claude", grok: "Grok", cursor: "Cursor" };

// pixel art, the desktop card's own maps (card_art, bubble_art, using_line)
const CREST = ["....ggg....", "...gRRRg...", "..gRrrrRg..", ".gRrrGrrRg.", "gRrrGYGrrRg", "gRrGYwYGrRg",
  "gRrrGYGrrRg", ".gRrrGrrRg.", "..gRrrrRg..", "...gRRRg...", "....ggg...."];
const CREST_COLORS = { g: "#e8b04a", R: "#7a2238", r: "#4e1424", G: "#b8862e", Y: "#ffd870", w: "#fff4d0" };
const KEEPER = ["...oooo...", "..ohhhho..", ".ohhHHhho.", ".ohHsssHo.", "ohHsesesHo", "ohHsssssHo", ".oHssmsHo.",
  ".ogHHHHgo.", "ohgghhggho", "ohhhgGhhho"];
const FAMILIAR = ["..oooooo..", ".occCCcco.", "occCCCCcco", "ocooooooco", "ocoeooeoco", "ocooooooco", ".occcccco.",
  "..oCggCo..", ".occgGgco.", "occcccccco"];
const KEEPER_COLORS = { o: "#1a0a10", h: "#7a2238", H: "#4e1424", s: "#e9c19a", e: "#2a1a10", m: "#b0705a", g: "#c8962e",
  G: "#ffd870" };
const RUNE = ["..x..", ".xXx.", "xX.Xx", ".xXx.", "..x.."];
const DOC = ["xxxxx..", "xpppxx.", "xpppppx", "xpllllx", "xpppppx", "xpllllx", "xpppppx", "xpllllx", "xxxxxxx"];

const view = { tail: 40, more: false, writes: false, csrf: "", running: false, sending: false, opened: false,
  msgs: new Map(), order: [], using: null, live: false, busy: false, again: false, pinned: true };

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function shade(color, k) {
  const rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  const mix = k > 1 ? (v) => Math.min(255, Math.round(v + (255 - v) * (k - 1))) : (v) => Math.round(v * k);
  return "#" + rgb.map((v) => mix(v).toString(16).padStart(2, "0")).join("");
}

function pixels(canvas, rows, colors) {
  canvas.width = rows[0].length;
  canvas.height = rows.length;
  const g = canvas.getContext("2d");
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    if (!colors[ch]) return;
    g.fillStyle = colors[ch];
    g.fillRect(x, y, 1, 1);
  }));
  return canvas;
}

function colorOf(ev) { return HEX.test(ev.color || "") ? ev.color : "#9a90a8"; }

function portrait(ev) {
  const c = el("canvas", "face");
  c.setAttribute("aria-hidden", "true");
  if (ev.role === "owner" || ev.type === "attached") return pixels(c, KEEPER, KEEPER_COLORS);
  const color = colorOf(ev);
  return pixels(c, FAMILIAR, { o: "#0e0b12", c: shade(color, 0.55), C: color, e: shade(color, 1.6), g: shade(color, 0.8),
    G: "#ffffff" });
}

function bytes(n) { return n >= 1048576 ? (n / 1048576).toFixed(1) + " MB" : n >= 1024 ? (n / 1024).toFixed(1) + " KB" : n + " B"; }
function size(chars) { return chars >= 1000 ? (chars / 1000).toFixed(1).replace(/\.0$/, "") + " k" : chars + " ch"; }

// --- one bubble per event -------------------------------------------------------------------------------
function partNode(part) {
  const node = el("p", "part " + (part.kind || "speech"));
  node.append(el("span", "seg", part.text));
  return node;
}

function writing() {
  const row = el("p", "writing");
  row.append(el("span", "quill"), el("span", "", "writing"), el("span", "dots"));
  return row;
}

function sig(ev) { return [ev.type, ev.role || "", ev.cli || "", ev.who || ev.name || ""].join("|"); }

function bubble(ev) {
  const owner = ev.role === "owner" || ev.type === "attached";
  const li = el("li", "turn " + (ev.type === "attached" ? "owner" : ev.role || "app"));
  li.dataset.id = ev.id;
  const plate = el("article", "bubble");
  if (!owner) plate.style.setProperty("--accent", colorOf(ev));
  const head = el("header", "said");
  head.append(el("b", "who", owner ? "You" : ev.who || NAMES[ev.cli] || "App"), el("time", "", ev.clock || ""));
  plate.append(head);
  if (ev.type === "attached") {
    const file = el("div", "file");
    const icon = pixels(el("canvas", "doc"), DOC, { x: "#c8962e", p: "#f3e2b6", l: "#a88440" });
    const text = el("div", "file-text");
    text.append(el("b", "", ev.name), el("small", "", "saved in " + (ev.where || "resources/") + " · " + bytes(ev.size || 0)));
    file.append(icon, text);
    plate.append(file);
  } else {
    const body = el("div", "parts");
    for (const part of ev.parts || []) body.append(partNode(part));
    plate.append(body);
    if (ev.streaming) plate.append(writing());
  }
  if (ev.role === "app") li.replaceChildren(plate);
  else li.append(owner ? plate : portrait(ev), owner ? portrait(ev) : plate);
  return li;
}

// a snapshot's change to a known bubble becomes delta and done events, as the desktop view gets them
function changes(old, now) {
  const out = [];
  (now.parts || []).forEach((part, i) => {
    const was = (old.parts || [])[i];
    if (!was) out.push({ type: "delta", id: now.id, part });
    else if (was.text !== part.text || was.kind !== part.kind) out.push({ type: "delta", id: now.id, at: i, was, part });
  });
  if (old.streaming && !now.streaming) out.push({ type: "done", id: now.id });
  if (!old.streaming && now.streaming) out.push({ type: "message", id: now.id, reopen: true });
  return out;
}

function apply(ev) {
  const had = view.msgs.get(ev.id);
  if (!had) return;
  const plate = had.node.querySelector(".bubble");
  const body = plate.querySelector(".parts");
  if (ev.type === "delta" && body) {
    if (ev.at === undefined) {
      const node = partNode(ev.part);
      node.classList.add("ink");
      body.append(node);
    } else {
      const node = body.children[ev.at];
      if (ev.part.kind === ev.was.kind && ev.part.text.startsWith(ev.was.text)) {
        node.append(el("span", "seg ink", ev.part.text.slice(ev.was.text.length)));
      } else {
        node.className = "part " + ev.part.kind;
        node.replaceChildren(el("span", "seg", ev.part.text));
      }
    }
  } else if (ev.type === "done") {
    const row = plate.querySelector(".writing");
    if (row) row.remove();
    plate.classList.add("settled");
  } else if (ev.type === "message" && ev.reopen && !plate.querySelector(".writing")) {
    plate.append(writing());
  }
}

function paintThread(events) {
  const list = $("thread"), hall = list.parentElement;
  const stick = view.pinned;
  const fromEnd = hall.scrollHeight - hall.scrollTop;
  const ids = events.map((e) => e.id);
  const start = ids.length ? view.order.indexOf(ids[0]) : -1;
  const keep = view.order.length > 0 && start >= 0 && view.order.slice(start).every((id, i) => ids[i] === id)
    && events.every((e) => !view.msgs.has(e.id) || sig(view.msgs.get(e.id).ev) === sig(e));
  const first = view.order.length === 0;
  if (!keep) {
    list.replaceChildren();
    view.msgs.clear();
  } else {
    for (const id of view.order.slice(0, start)) { view.msgs.get(id).node.remove(); view.msgs.delete(id); }
  }
  for (const ev of events) {
    const had = view.msgs.get(ev.id);
    if (had) {
      for (const change of changes(had.ev, ev)) apply(change);
      had.ev = ev;
      continue;
    }
    const node = bubble(ev);
    if (keep && !first) node.classList.add("fresh");
    list.append(node);
    view.msgs.set(ev.id, { ev, node });
  }
  view.order = ids;
  $("empty").hidden = events.length > 0;
  if (stick || first) hall.scrollTop = hall.scrollHeight;
  else if (!keep) hall.scrollTop = hall.scrollHeight - fromEnd;
}

// --- header, «using», composer ----------------------------------------------------------------------------
function paintHead(body) {
  const head = body.head || {};
  $("title").textContent = head.title || ROOM;
  document.title = (head.title || "Task chat") + " · Dungeon";
  const where = [head.summary ? "where we are · " + head.summary : "", head.topic || ""].filter(Boolean);
  $("where").textContent = where.join("  ·  ");
  $("where").hidden = !where.length;
  const state = $("state");
  state.hidden = !head.state;
  state.textContent = head.state || "";
  state.style.setProperty("--state", STATES[head.state] || "#9b8fa5");
  const last = [...body.events].reverse().find((e) => e.role === "cli");
  $("lane").hidden = !last;
  if (last) {
    $("lane").textContent = NAMES[last.cli] || last.who;
    $("lane").style.setProperty("--accent", colorOf(last));
  }
}

function paintUsing(u) {
  view.using = u;
  $("using").hidden = !u;
  if (!u) return;
  $("usingLine").textContent = u.line.join(" · ");
  const rows = u.items.map((item) => {
    const li = el("li", "use " + item.kind);
    const top = el("div", "use-top");
    top.append(el("b", "", item.label), el("span", "tag", item.kind), el("span", "size", size(item.chars)));
    li.append(top, el("div", "use-source", item.source));
    if (item.terms && item.terms.length) li.append(el("div", "use-terms", "found: " + item.terms.join(", ")));
    if (item.text) li.append(el("div", "use-text", item.text));
    return li;
  });
  $("usingItems").replaceChildren(...rows);
  const foot = [size(u.chars) + " of " + size(u.budget)];
  if (u.skipped) foot.push(u.skipped + " already sent");
  foot.push(u.fts ? "full-text index" : "simple search");
  $("usingFoot").textContent = foot.join(" · ");
}

function toggleUsing() {
  if (!view.using) return;
  view.opened = !view.opened;
  $("usingDetail").hidden = !view.opened;
  $("usingStrip").setAttribute("aria-expanded", String(view.opened));
  $("usingMore").textContent = view.opened ? "details ▴" : "details ▾";
}

const fine = () => window.matchMedia("(pointer: fine)").matches;

function paintComposer(note) {
  const off = !view.writes;
  $("composer").classList.toggle("off", off);
  $("prompt").disabled = off;
  $("send").disabled = off || view.running || view.sending;
  $("prompt").placeholder = off ? "Reading only" : view.running ? "Answering… wait for the reply" : "Write a message…";
  if (note) $("hint").textContent = note;
  else if (off) $("hint").textContent = "Sending from the phone is off (Dungeon: Settings › Phone).";
  else $("hint").textContent = fine() ? "Enter sends · Shift+Enter new line · A CLI starts only on your Enter"
    : "A CLI starts only when you tap Send";
}

function grow() {
  const t = $("prompt");
  t.style.height = "auto";
  t.style.height = Math.min(t.scrollHeight + 2, window.innerHeight * 0.3) + "px";
}

async function send() {
  const text = $("prompt").value;
  if (!text.trim() || view.sending || view.running || !view.writes) return;
  view.sending = true;
  paintComposer();
  let res = null, data = {};
  try {
    res = await fetch("/api/chat/" + ROOM, {
      method: "POST", credentials: "same-origin", cache: "no-store",
      headers: { "Content-Type": "application/json", "X-CLI-Avatars-CSRF": view.csrf },
      body: JSON.stringify({ text }),
    });
    data = await res.json().catch(() => ({}));
  } catch (_e) { res = null; }
  view.sending = false;
  if (res && res.ok) {
    $("prompt").value = "";
    grow();
    view.running = true;
    paintComposer();
    refresh();
    return;
  }
  const why = res === null ? "Not sent (offline)." : res.status === 429 ? "Too many sends: wait a minute."
    : typeof data.why === "string" ? data.why : "Not sent (" + res.status + ").";
  paintComposer(why);
}

// --- data and the live channel -----------------------------------------------------------------------------
function blocked(text) {
  $("empty").hidden = false;
  $("empty").textContent = text;
  $("composer").hidden = true;
  $("hint").textContent = "";
}

async function refresh() {
  if (view.busy) { view.again = true; return; }
  view.busy = true;
  try {
    const res = await fetch("/api/taskchat/" + ROOM + "?tail=" + view.tail, { credentials: "same-origin", cache: "no-store" });
    if (res.status === 401) return blocked("Not paired: open the pairing link from the app's Settings, Phone tab.");
    if (!res.ok) return blocked("This chat is not on the phone (chat bubbles are off, or there is no such chat).");
    const body = await res.json();
    view.writes = !!body.writes;
    view.csrf = body.csrf || "";
    view.running = !!body.running;
    view.more = !!body.more;
    $("more").hidden = !view.more;
    paintHead(body);
    paintThread(body.events || []);
    paintUsing(body.using || null);
    paintComposer();
  } catch (_e) {
    setLive(false);
  } finally {
    view.busy = false;
    if (view.again) { view.again = false; refresh(); }
  }
}

function setLive(on) { view.live = on; $("live").classList.toggle("on", on); }

function listen() {
  const src = new EventSource("/api/events");
  src.addEventListener("open", () => setLive(true));
  src.addEventListener("error", () => setLive(false));
  src.addEventListener("change", () => refresh());
}

function boot() {
  pixels($("crest"), CREST, CREST_COLORS);
  pixels($("rune"), RUNE, { x: "#a88440", X: "#e8b04a" });
  if (!ROOM_OK) return blocked("No chat named here. Open a task chat from the dungeon.");
  const hall = $("thread").parentElement;
  // a reader at the end stays there while the reply grows or fonts load
  hall.addEventListener("scroll", () => { view.pinned = hall.scrollHeight - hall.scrollTop - hall.clientHeight < 80; }, { passive: true });
  new ResizeObserver(() => { if (view.pinned) hall.scrollTop = hall.scrollHeight; }).observe($("thread"));
  $("usingStrip").addEventListener("click", toggleUsing);
  $("more").addEventListener("click", () => { view.tail = Math.min(400, view.tail + 40); refresh(); });
  $("composer").addEventListener("submit", (e) => { e.preventDefault(); send(); });
  $("prompt").addEventListener("input", grow);
  $("prompt").addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing && fine()) { e.preventDefault(); send(); }
  });
  $("send").addEventListener("pointerdown", (e) => { if (document.activeElement === $("prompt")) e.preventDefault(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
  setInterval(() => { if (view.running && !document.hidden) refresh(); }, 3000);
  paintComposer();
  refresh();
  listen();
}

boot();
