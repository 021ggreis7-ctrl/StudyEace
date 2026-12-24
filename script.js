// ===== Utilitários =====
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

const LIMITS = { trabalhoMes: 3, exercicioDia: 3 }; // plano Gratuito

// ===== Armazenamento temporário neste aparelho (será trocado pelo Supabase) =====
const KEY = "studyEace_v2";
let db = { user: null, items: [], usage: { trabalho: [], exercicio: [] } };
try {
  const raw = JSON.parse(localStorage.getItem(KEY));
  if (raw) db = Object.assign(db, raw);
} catch (e) {}
db.usage = db.usage || { trabalho: [], exercicio: [] };
db.items = db.items || [];
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {}
}

// ===== Toast e modal =====
let toastTimer;
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 3200);
}
function showLimit(kind) {
  $("#modal-title").textContent = "Limite do plano Gratuito atingido";
  $("#modal-text").textContent =
    kind === "trabalho"
      ? "Você já usou os 3 trabalhos deste mês. O Premium oferece até 50 trabalhos por mês."
      : "Você já usou os 3 arquivos de hoje no solucionador. Volte amanhã ou conheça o Premium.";
  $("#modal").classList.remove("hidden");
}
$("#modal-close").onclick = () => $("#modal").classList.add("hidden");
$("#modal-premium").onclick = () => {
  $("#modal").classList.add("hidden");
  goApp("conta");
  setTimeout(() => $("#planos").scrollIntoView({ behavior: "smooth" }), 100);
};

// ===== Navegação =====
function showScreen(name, mode) {
  ["pub", "auth", "app"].forEach((s) => $("#screen-" + s).classList.toggle("hidden", s !== name));
  if (name === "auth") setAuthMode(mode || "login");
  window.scrollTo(0, 0);
}
function goApp(view) {
  $$("#screen-app .view").forEach((v) => v.classList.remove("active"));
  $("#v-" + view).classList.add("active");
  const tabView = view === "historico" || view === "detalhe" ? "conta" : view;
  $$(".tab").forEach((t) => t.classList.toggle("active", t.dataset.go === tabView));
  renderAll();
  window.scrollTo(0, 0);
}
document.addEventListener("click", (e) => {
  const s = e.target.closest("[data-screen]");
  if (s) return showScreen(s.dataset.screen, s.dataset.mode);
  const g = e.target.closest("[data-go]");
  if (g) goApp(g.dataset.go);
});

// ===== Cadastro e login (somente visual; será substituído pelo Supabase Auth) =====
function setAuthMode(mode) {
  $("#form-login").classList.toggle("hidden", mode !== "login");
  $("#form-cadastro").classList.toggle("hidden", mode !== "cadastro");
  $$("#auth-seg button").forEach((b) => b.classList.toggle("active", b.dataset.mode === mode));
  $("#l-erro").textContent = "";
  $("#c-erro").textContent = "";
}
$$("#auth-seg button").forEach((b) => (b.onclick = () => setAuthMode(b.dataset.mode)));

function entrar(user) {
  db.user = user;
  save();
  showScreen("app");
  goApp("inicio");
}
$("#form-cadastro").addEventListener("submit", (e) => {
  e.preventDefault();
  const nome = $("#c-nome").value.trim();
  const email = $("#c-email").value.trim();
  const s1 = $("#c-senha").value;
  const s2 = $("#c-senha2").value;
  const erro = $("#c-erro");
  if (!nome || !email || !s1) return (erro.textContent = "Preencha todos os campos.");
  if (!/^\S+@\S+\.\S+$/.test(email)) return (erro.textContent = "Digite um e-mail válido.");
  if (s1.length < 6) return (erro.textContent = "A senha deve ter pelo menos 6 caracteres.");
  if (s1 !== s2) return (erro.textContent = "As senhas não são iguais.");
  entrar({ nome, email });
});
$("#form-login").addEventListener("submit", (e) => {
  e.preventDefault();
  const email = $("#l-email").value.trim();
  const senha = $("#l-senha").value;
  const erro = $("#l-erro");
  if (!email || !senha) return (erro.textContent = "Informe e-mail e senha.");
  if (!/^\S+@\S+\.\S+$/.test(email)) return (erro.textContent = "Digite um e-mail válido.");
  const nome = db.user && db.user.email === email ? db.user.nome : email.split("@")[0];
  entrar({ nome, email });
});
$("#btn-esqueci").onclick = () => toast("A recuperação de senha será ativada com a autenticação.");
$("#btn-sair").onclick = () => {
  db.user = null;
  save();
  showScreen("pub");
};
$("#btn-premium").onclick = () => toast("O Premium será lançado em breve. Preço a divulgar.");
$("#btn-limpar").onclick = () => {
  if (!confirm("Apagar histórico e contadores salvos neste aparelho?")) return;
  db.items = [];
  db.usage = { trabalho: [], exercicio: [] };
  save();
  renderAll();
  toast("Dados apagados.");
};

// ===== Contadores de uso =====
function countMonth() {
  const n = new Date();
  return db.usage.trabalho.filter((t) => { const d = new Date(t); return d.getMonth() === n.getMonth() && d.getFullYear() === n.getFullYear(); }).length;
}
function countDay() {
  const n = new Date().toDateString();
  return db.usage.exercicio.filter((t) => new Date(t).toDateString() === n).length;
}

// ===== Renderização geral =====
const fmtDate = (t) => new Date(t).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" }) + " · " + new Date(t).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

function itemHTML(it) {
  return `<button class="card item" data-open="${esc(it.id)}">
    <div class="info"><b>${esc(it.title)}</b><span class="muted small">${it.subject ? esc(it.subject) + " · " : ""}${fmtDate(it.date)}</span></div>
    <span class="tag">${it.type === "trabalho" ? "Trabalho" : "Exercício"}</span></button>`;
}
function emptyHTML() {
  return `<div class="empty"><b>Nenhum item ainda</b>Seus trabalhos e exercícios aparecerão aqui.</div>`;
}

let histFilter = "todos";
function renderAll() {
  const nome = db.user ? db.user.nome : "";
  $("#saudacao").textContent = "Olá" + (nome ? ", " + nome.split(" ")[0] : "") + "!";

  const m = countMonth(), d = countDay();
  ["m", "a"].forEach((p) => {
    $("#" + p + "1-txt").textContent = m + " de " + LIMITS.trabalhoMes;
    $("#" + p + "1-bar").style.width = Math.min(100, (m / LIMITS.trabalhoMes) * 100) + "%";
    $("#" + p + "2-txt").textContent = d + " de " + LIMITS.exercicioDia;
    $("#" + p + "2-bar").style.width = Math.min(100, (d / LIMITS.exercicioDia) * 100) + "%";
  });

  const rec = db.items.slice(0, 3);
  $("#recent").innerHTML = rec.length ? rec.map(itemHTML).join("") : emptyHTML();

  const lista = db.items.filter((i) => histFilter === "todos" || i.type === histFilter);
  $("#hist-list").innerHTML = lista.length ? lista.map(itemHTML).join("") : emptyHTML();

  $("#c-nome-txt").textContent = nome || "Estudante";
  $("#c-email-txt").textContent = db.user ? db.user.email : "";
  $("#av").textContent = (nome || "E").trim().charAt(0).toUpperCase();
}

document.addEventListener("click", (e) => {
  const o = e.target.closest("[data-open]");
  if (o) openItem(o.dataset.open);
});
$$("#hist-seg button").forEach((b) => {
  b.onclick = () => {
    histFilter = b.dataset.f;
    $$("#hist-seg button").forEach((x) => x.classList.toggle("active", x === b));
    renderAll();
  };
});

/* ==================================================================
   MOTOR DE DIAGRAMAÇÃO E PDF  (sem bibliotecas externas)
   ================================================================== */
/* ==== ENGINE START ==== */

// Página A4 em pontos. Margens ABNT: esquerda/superior 3 cm, direita/inferior 2 cm.
const PG = { W: 595.28, H: 841.89, L: 85.04, R: 56.69, T: 85.04, B: 56.69 };
const CW = PG.W - PG.L - PG.R;

// Larguras (em 1/1000 de em) dos caracteres ASCII 32..126 das fontes padrão do PDF.
const WIDTHS = {
  R: [250,333,408,500,500,833,778,333,333,333,500,564,250,333,250,278,
      500,500,500,500,500,500,500,500,500,500,278,278,564,564,564,444,921,
      722,667,667,722,611,556,722,722,333,389,722,611,889,722,722,556,722,667,556,611,722,722,944,722,722,611,
      333,278,333,469,500,333,
      444,500,444,500,444,333,500,500,278,278,500,278,778,500,500,500,500,333,389,278,500,500,722,500,500,444,
      480,200,480,541],
  B: [250,333,555,500,500,1000,833,333,333,333,500,570,250,333,250,278,
      500,500,500,500,500,500,500,500,500,500,333,333,570,570,570,500,930,
      722,667,722,722,667,611,778,778,389,500,778,667,944,722,778,611,778,722,556,667,722,722,1000,722,722,667,
      333,278,333,581,500,333,
      500,556,444,556,444,333,500,556,278,333,556,278,833,556,500,556,556,444,389,333,556,500,722,500,500,444,
      394,220,394,520],
};
const SPECIAL = { 149: 350, 150: 500, 151: 1000, 145: 333, 146: 333, 147: 444, 148: 444, 133: 1000, 170: 276, 186: 310, 171: 500, 187: 500, 176: 400, 167: 500, 215: 564, 247: 564, 191: 444, 161: 333, 169: 760, 183: 250, 128: 500, 153: 980 };
const WINMAP = { 8211: 0x96, 8212: 0x97, 8216: 0x91, 8217: 0x92, 8220: 0x93, 8221: 0x94, 8226: 0x95, 8230: 0x85, 8364: 0x80, 8482: 0x99 };
const UNWIN = {};
Object.keys(WINMAP).forEach((k) => { UNWIN[WINMAP[k]] = String.fromCharCode(+k); });

// Converte texto Unicode para a codificação WinAnsi (1 byte por caractere).
function win(s) {
  let o = "";
  for (const ch of String(s == null ? "" : s)) {
    const c = ch.codePointAt(0);
    if (c === 160 || c === 8201 || c === 8239 || c === 9 || c === 10 || c === 13) { o += " "; continue; }
    if (c === 8203 || c < 32) continue;
    if ((c >= 32 && c < 127) || (c >= 161 && c <= 255)) o += String.fromCharCode(c);
    else if (WINMAP[c]) o += String.fromCharCode(WINMAP[c]);
    else o += "?";
  }
  return o;
}
function unwin(s) { return s.replace(/[\x80-\x9f]/g, (c) => UNWIN[c.charCodeAt(0)] || "?"); }

const _cw = {};
function charW(c, f) {
  const k = f + c;
  if (_cw[k] !== undefined) return _cw[k];
  const t = WIDTHS[f];
  let w = 500;
  if (c >= 32 && c <= 126) w = t[c - 32];
  else if (SPECIAL[c]) w = SPECIAL[c] + ((c === 147 || c === 148) && f === "B" ? 56 : 0);
  else {
    const ch = String.fromCharCode(c);
    const b = ch.normalize("NFD").charAt(0);
    const bc = b.charCodeAt(0);
    if (b !== ch && bc >= 32 && bc < 127) w = t[bc - 32];
  }
  _cw[k] = w;
  return w;
}
function tw(str, f, size) {
  let w = 0;
  for (let i = 0; i < str.length; i++) w += charW(str.charCodeAt(i), f);
  return (w * size) / 1000;
}

// Quebra de linha. Retorna linhas com texto, largura e número de espaços.
function wrap(text, f, size, w1, w2) {
  const words = text.split(" ").filter(Boolean);
  const sp = tw(" ", f, size);
  const lines = [];
  let cur = [], curW = 0, limit = w1;
  const push = () => { lines.push({ t: cur.join(" "), w: curW, n: cur.length - 1 }); cur = []; curW = 0; limit = w2; };
  for (let word of words) {
    let ww = tw(word, f, size);
    while (ww > limit) {
      if (cur.length) push();
      let i = word.length;
      while (i > 1 && tw(word.slice(0, i), f, size) > limit) i--;
      cur = [word.slice(0, i)]; curW = tw(cur[0], f, size); push();
      word = word.slice(i); ww = tw(word, f, size);
      if (!word) break;
    }
    if (!word) continue;
    const add = cur.length ? sp + ww : ww;
    if (cur.length && curW + add > limit) { push(); cur = [word]; curW = ww; }
    else { cur.push(word); curW += add; }
  }
  if (cur.length) push();
  return lines;
}

// ----- Estado de diagramação -----
function newState() { return { pages: [], cy: PG.T, heads: {} }; }
function addPage(st, kind) { st.pages.push({ kind, ops: [], rects: [] }); st.cy = PG.T; }
function curPage(st) { return st.pages[st.pages.length - 1]; }

function placeBlocks(st, blocks) { blocks.forEach((b) => placeBlock(st, b)); }

function placeBlock(st, b) {
  if (!st.pages.length) addPage(st, "body");
  const yMax = PG.H - PG.B;
  let f = "R", size = 12, LH = 18, before = 0, after = 6, indent = 0, first = 0, just = true, keep = false;
  let text = b.text || "";
  if (b.t === "h2") { f = "B"; size = 14; LH = 21; after = 14; just = false; keep = true; text = text.toUpperCase(); }
  else if (b.t === "h3") { f = "B"; before = 10; after = 4; just = false; keep = true; }
  else if (b.t === "li") { indent = 20; after = 4; }
  else first = 35.4;
  text = win(text);
  const avail1 = CW - indent - first, avail2 = CW - indent;
  const lines = wrap(text, f, size, avail1 - 2, avail2 - 2);
  if (!lines.length) return;
  if (st.cy > PG.T + 0.1) st.cy += before;
  if (keep && yMax - st.cy < lines.length * LH + 36 + 0.5) addPage(st, "body");
  let i = 0;
  while (i < lines.length) {
    const left = lines.length - i;
    const rem = Math.floor((yMax - st.cy + 0.01) / LH);
    let k;
    if (left <= rem) k = left;
    else {
      k = rem;
      if (left - k < 2) k = left - 2;
      if (i === 0 && k < 2) k = 0;
      if (i > 0 && k < 1) k = 0;
    }
    if (k <= 0) {
      if (st.cy <= PG.T + 0.1) k = Math.max(1, rem);
      else { addPage(st, "body"); continue; }
    }
    if (b.ti !== undefined && i === 0) st.heads[b.ti] = st.pages.length;
    const page = curPage(st);
    for (let j = 0; j < k; j++) {
      const idx = i + j, ln = lines[idx];
      const isLast = idx === lines.length - 1;
      const x0 = PG.L + indent + (idx === 0 ? first : 0);
      let tws = 0;
      if (just && !isLast && ln.n > 0) {
        const extra = (idx === 0 ? avail1 : avail2) - 1 - ln.w;
        const t = extra / ln.n;
        if (t > 0 && t < size * 0.8) tws = t;
      }
      const y = st.cy + LH / 2 + size * 0.3;
      page.ops.push({ f, size, x: x0, y, s: ln.t, tw: tws });
      if (b.t === "li" && idx === 0) page.ops.push({ f: "R", size: 12, x: PG.L + 4, y, s: b.prefix ? win(b.prefix) : "\x95", tw: 0 });
      st.cy += LH;
    }
    i += k;
    if (i < lines.length) addPage(st, "body");
  }
  st.cy += after;
}

// ----- Capa e contracapa: grupos posicionados na página -----
function placeGroups(st, groups) {
  const yMax = PG.H - PG.B, page = curPage(st);
  const BOXW = 215, PAD = 9;
  const G = groups.map((g) => {
    const w = g.box ? BOXW - 2 * PAD - 2 : CW - 4;
    const lines = [];
    let h = 0;
    g.items.forEach((it) => {
      const wl = wrap(win(it.text), it.f, it.size, w, w);
      wl.forEach((ln, i) => {
        const gap = i === wl.length - 1 ? it.gap || 0 : 0;
        lines.push({ f: it.f, size: it.size, LH: it.LH, gap, s: ln.t, w: ln.w });
        h += it.LH + gap;
      });
    });
    if (g.box) h += 2 * PAD;
    return { g, lines, h };
  });
  const n = G.length;
  G.forEach((o, i) => {
    let top;
    if (i === 0) top = PG.T;
    else if (i === n - 1) top = yMax - o.h;
    else top = PG.T + (yMax - PG.T) * (i / (n - 1)) - o.h / 2;
    let cy = top + (o.g.box ? PAD : 0);
    if (o.g.box) page.rects.push({ x: PG.L + CW - BOXW, y: top, w: BOXW, h: o.h });
    o.lines.forEach((ln) => {
      const y = cy + ln.LH / 2 + ln.size * 0.3;
      const x = o.g.box ? PG.L + CW - BOXW + PAD : PG.L + (CW - ln.w) / 2;
      page.ops.push({ f: ln.f, size: ln.size, x, y, s: ln.s, tw: 0 });
      cy += ln.LH + ln.gap;
    });
  });
}

// ----- Sumário -----
function placeToc(st, entries, nums) {
  const yMax = PG.H - PG.B;
  const title = "SUM\xC1RIO";
  curPage(st).ops.push({ f: "B", size: 14, x: PG.L + (CW - tw(title, "B", 14)) / 2, y: st.cy + 10.5 + 4.2, s: title, tw: 0 });
  st.cy += 21 + 18;
  const numW = tw("000", "R", 12);
  entries.forEach((e) => {
    const f = e.lvl === 1 ? "B" : "R";
    const indent = e.lvl === 1 ? 0 : 16;
    const txt = win(e.lvl === 1 ? e.text.toUpperCase() : e.text);
    const num = String(nums[e.ti] || "");
    const lines = wrap(txt, f, 12, CW - indent - numW - 14, CW - indent - numW - 14);
    if (st.cy + lines.length * 18 + 4 > yMax) addPage(st, "toc");
    lines.forEach((ln, j) => {
      const page = curPage(st);
      const y = st.cy + 9 + 3.6;
      page.ops.push({ f, size: 12, x: PG.L + indent, y, s: ln.t, tw: 0 });
      if (j === lines.length - 1) {
        const startX = PG.L + indent + ln.w + 4;
        const endX = PG.L + CW - tw(num, "R", 12) - 4;
        const nd = Math.floor((endX - startX) / 3);
        if (nd > 2) page.ops.push({ f: "R", size: 12, x: startX, y, s: ".".repeat(nd), tw: 0 });
        if (num) page.ops.push({ f: "R", size: 12, x: PG.L + CW - tw(num, "R", 12), y, s: num, tw: 0 });
      }
      st.cy += 18;
    });
    st.cy += e.lvl === 1 ? 4 : 2;
  });
}

// ----- Documento completo -----
function layoutDoc(model, nums) {
  const st = newState();
  model.parts.forEach((p) => {
    if (p.kind === "cover" || p.kind === "rosto") { addPage(st, p.kind); placeGroups(st, p.groups); }
    else if (p.kind === "toc") { addPage(st, "toc"); placeToc(st, model.toc, nums); }
    else { addPage(st, "body"); placeBlocks(st, p.blocks); }
  });
  return st;
}
function paginate(model) {
  const pass1 = layoutDoc(model, {});
  const st = layoutDoc(model, pass1.heads);
  st.pages.forEach((p, i) => {
    if (p.kind === "cover" || p.kind === "rosto") return;
    const s = String(i + 1);
    p.ops.push({ f: "R", size: 10, x: PG.L + CW - tw(s, "R", 10), y: 52, s, tw: 0 });
  });
  return st;
}
function pagesOf(blocks) {
  const st = newState();
  addPage(st, "body");
  placeBlocks(st, blocks);
  return st.pages.length;
}

// ----- Leitura do documento (HTML editável -> modelo) -----
const clean = (t) => String(t).replace(/\s+/g, " ").trim();
function inlineText(n) {
  let s = "";
  n.childNodes.forEach((c) => {
    if (c.nodeType === 3) s += c.nodeValue;
    else if (c.nodeType === 1) s += c.tagName === "BR" ? "\n" : inlineText(c);
  });
  return s;
}
const splitLines = (t) => t.split("\n").map(clean).filter(Boolean);

function walk(parent, out) {
  let buf = "";
  const flush = () => { splitLines(buf).forEach((t) => out.push({ t: "p", text: t })); buf = ""; };
  parent.childNodes.forEach((ch) => {
    if (ch.nodeType === 3) { buf += ch.nodeValue; return; }
    if (ch.nodeType !== 1) return;
    const tag = ch.tagName;
    if (tag === "BR") buf += "\n";
    else if (tag === "H1" || tag === "H2") { flush(); const t = clean(inlineText(ch)); if (t) out.push({ t: "h2", text: t }); }
    else if (/^H[3-6]$/.test(tag)) { flush(); const t = clean(inlineText(ch)); if (t) out.push({ t: "h3", text: t }); }
    else if (tag === "P") { flush(); splitLines(inlineText(ch)).forEach((t) => out.push({ t: "p", text: t })); }
    else if (tag === "UL" || tag === "OL") {
      flush();
      let n = 0;
      ch.querySelectorAll(":scope > li").forEach((li) => {
        const t = clean(inlineText(li));
        if (t) { n++; out.push({ t: "li", text: t, prefix: tag === "OL" ? n + "." : null }); }
      });
    }
    else if (tag === "DIV" || tag === "SECTION" || tag === "BLOCKQUOTE") { flush(); walk(ch, out); }
    else buf += inlineText(ch);
  });
  flush();
}

function groupItems(node) {
  const tag = node.tagName;
  const isH = /^H[1-6]$/.test(tag);
  const up = node.classList && node.classList.contains("up");
  return splitLines(inlineText(node)).map((line) =>
    isH ? { text: line, f: "B", size: 20, LH: 26, gap: 6 }
    : up ? { text: line.toUpperCase(), f: "B", size: 12, LH: 17, gap: 3 }
    : { text: line, f: "R", size: 12, LH: 17, gap: 3 });
}
function coverGroups(el) {
  const groups = [];
  [...el.children].forEach((ch) => {
    const kids = [...ch.children].filter((c) => /^(P|H[1-6]|DIV)$/.test(c.tagName));
    const items = kids.length ? kids.flatMap(groupItems) : groupItems(ch);
    if (items.length) groups.push({ items, box: ch.classList.contains("box") });
  });
  return groups;
}

function parseDoc(root) {
  const parts = [];
  [...root.children].forEach((el) => {
    const cl = el.classList;
    if (cl.contains("cover") || cl.contains("rosto")) {
      const groups = coverGroups(el);
      if (groups.length) parts.push({ kind: cl.contains("cover") ? "cover" : "rosto", groups });
    } else if (cl.contains("toc")) parts.push({ kind: "toc" });
    else {
      const blocks = [];
      walk({ childNodes: [el] }, blocks);
      if (blocks.length) parts.push({ kind: "sec", blocks });
    }
  });
  const toc = [];
  parts.forEach((p) => {
    if (p.kind !== "sec") return;
    p.blocks.forEach((b) => {
      if (b.t === "h2" || b.t === "h3") { b.ti = toc.length; toc.push({ text: b.text, lvl: b.t === "h2" ? 1 : 2, ti: b.ti }); }
    });
  });
  return { parts, toc };
}

// Atualiza o sumário do HTML com os números de página reais.
function refreshToc(paper) {
  const model = parseDoc(paper);
  const st = paginate(model);
  const tocEl = paper.querySelector(".toc");
  if (tocEl) {
    let ol = tocEl.querySelector("ol");
    if (!ol) { ol = document.createElement("ol"); ol.className = "toc-list"; tocEl.appendChild(ol); }
    ol.innerHTML = model.toc.map((e) => `<li class="l${e.lvl}"><span class="tt">${esc(e.text)}</span><i class="dots"></i><b>${st.heads[e.ti] || ""}</b></li>`).join("");
  }
  return { model, st };
}

// ----- Escrita do arquivo PDF -----
function pesc(s) { return s.replace(/[\\()]/g, (c) => "\\" + c); }
const n2 = (x) => (Math.round(x * 100) / 100).toString();
function pdfBytes(st, meta) {
  const n = st.pages.length;
  const objs = [];
  const kids = [];
  for (let i = 0; i < n; i++) kids.push(`${6 + 2 * i} 0 R`);
  const d = new Date();
  const p2 = (x) => String(x).padStart(2, "0");
  const date = `D:${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}`;
  objs[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objs[2] = `<< /Type /Pages /Kids [${kids.join(" ")}] /Count ${n} >>`;
  objs[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman /Encoding /WinAnsiEncoding >>";
  objs[4] = "<< /Type /Font /Subtype /Type1 /BaseFont /Times-Bold /Encoding /WinAnsiEncoding >>";
  objs[5] = `<< /Title (${pesc(win(meta.title || "Trabalho"))}) /Author (${pesc(win(meta.author || ""))}) /Creator (Study EACE) /Producer (Study EACE) /CreationDate (${date}) >>`;
  st.pages.forEach((pg, i) => {
    let c = "";
    if (pg.rects.length) {
      c += "0.6 w 0 G\n";
      pg.rects.forEach((r) => { c += `${n2(r.x)} ${n2(PG.H - r.y - r.h)} ${n2(r.w)} ${n2(r.h)} re S\n`; });
    }
    pg.ops.forEach((o) => {
      c += `BT /${o.f === "B" ? "F2" : "F1"} ${o.size} Tf ${n2(o.x)} ${n2(PG.H - o.y)} Td ${n2(o.tw)} Tw (${pesc(o.s)}) Tj ET\n`;
    });
    objs[6 + 2 * i] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PG.W} ${PG.H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${7 + 2 * i} 0 R >>`;
    objs[7 + 2 * i] = `<< /Length ${c.length} >>\nstream\n${c}endstream`;
  });
  let out = "%PDF-1.4\n%\xE2\xE3\xCF\xD3\n";
  const offs = [];
  for (let id = 1; id < objs.length; id++) {
    offs[id] = out.length;
    out += `${id} 0 obj\n${objs[id]}\nendobj\n`;
  }
  const xref = out.length;
  out += `xref\n0 ${objs.length}\n0000000000 65535 f \n`;
  for (let id = 1; id < objs.length; id++) out += String(offs[id]).padStart(10, "0") + " 00000 n \n";
  out += `trailer\n<< /Size ${objs.length} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${xref}\n%%EOF`;
  const u = new Uint8Array(out.length);
  for (let i = 0; i < out.length; i++) u[i] = out.charCodeAt(i) & 255;
  return u;
}

// ----- Visualizador: desenha as mesmas páginas que vão para o PDF -----
function drawPage(canvas, page, scale) {
  const ctx = canvas.getContext("2d");
  canvas.width = Math.round(PG.W * scale);
  canvas.height = Math.round(PG.H * scale);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, PG.W, PG.H);
  ctx.fillStyle = "#000";
  ctx.strokeStyle = "#000";
  ctx.lineWidth = 0.6;
  page.rects.forEach((r) => ctx.strokeRect(r.x, r.y, r.w, r.h));
  ctx.textBaseline = "alphabetic";
  page.ops.forEach((o) => {
    ctx.font = (o.f === "B" ? "bold " : "") + o.size + 'px "Times New Roman", Times, serif';
    if (o.tw > 0) {
      let x = o.x;
      const sp = tw(" ", o.f, o.size) + o.tw;
      o.s.split(" ").forEach((w) => { ctx.fillText(unwin(w), x, o.y); x += tw(w, o.f, o.size) + sp; });
    } else ctx.fillText(unwin(o.s), o.x, o.y);
  });
}

// ----- Geração do conteúdo -----
// Formato do "plano de conteúdo" (o mesmo que a IA devolverá na fase 3):
// { intro: [texto...], dev: [{ title, essential, paras: [texto...] }], conc: [texto...] }
// - essential: tópico que NÃO pode faltar no tema; recebe prioridade e profundidade.
// - paras[0] é sempre o parágrafo-núcleo (definição/enunciado), usado também no resumo.
function rng32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SECTION_KEYS = ["intro", "dev", "conc", "ref"];
const LABELS = { intro: "Introdução", dev: "Desenvolvimento", conc: "Conclusão", ref: "Referências" };
const normTheme = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const toBlock = (x) => (typeof x === "string" ? { t: "p", text: x } : x);
const pickShort = (arr) => (arr.length > 2 ? [arr[0], arr[2]] : arr.slice(0, 2));

// Plano genérico: usado quando o tema ainda não tem conteúdo especializado.
function genericPlan(d, rnd) {
  const T = d.tema, M = d.materia, o = d.opts;
  const q = "\u201C" + T + "\u201D";
  const prof = d.prof ? `o(a) professor(a) ${d.prof}` : "o(a) professor(a)";
  const intro = [
      `O presente trabalho tem como tema ${q} e foi elaborado para a disciplina de ${M}. A escolha desse assunto justifica-se pela necessidade de compreender, de maneira organizada e fundamentada, os principais aspectos que o envolvem e a sua relação com os conteúdos estudados em sala de aula.`,
      `Estudar um tema com atenção exige método. Por isso, este trabalho apresenta primeiro os conceitos básicos, depois discute o contexto em que o assunto se insere e, em seguida, analisa suas características, sua importância e algumas formas de aplicação ou relação com o cotidiano. Essa organização busca facilitar a leitura e a compreensão por parte do leitor.`,
      `O objetivo geral é compreender o tema ${q} e apresentar, em linguagem clara, as ideias centrais que o caracterizam. Como objetivos específicos, pretende-se definir os conceitos principais, contextualizar o assunto, discutir sua relevância e registrar as conclusões a que se chegou ao final do estudo.`,
      `A abordagem adotada é a da pesquisa bibliográfica, que consiste em reunir e analisar informações de materiais já publicados, como livros, artigos e textos de apoio. As informações devem ser comparadas e reescritas de forma organizada, com o cuidado de respeitar o nível de ensino e a linguagem adequada a um trabalho escolar.`,
      `Ao final, espera-se que o leitor consiga identificar os principais pontos do tema, compreender sua importância na disciplina de ${M} e perceber como o conhecimento sobre ele contribui para a formação do estudante.`,
  ];
  const subs = [
      { h: "Conceito e definição", p: [
        `Para compreender o tema ${q}, é necessário partir de sua definição. Definir um assunto significa delimitar aquilo de que se está falando, indicando suas características essenciais e diferenciando-o de outros temas próximos. Na disciplina de ${M}, essa delimitação ajuda o estudante a organizar o raciocínio e a evitar confusões entre ideias semelhantes.`,
        `Os conceitos costumam ser construídos ao longo do tempo, a partir da observação, do estudo e do debate entre diferentes autores e especialistas. Por esse motivo, é comum encontrar mais de uma forma de explicar o mesmo assunto, e todas elas contribuem para uma visão mais completa quando analisadas em conjunto.`,
        `Ao apresentar a definição de um tema, é importante utilizar linguagem precisa e cuidar para que cada termo seja explicado. Dessa maneira, o leitor consegue acompanhar o raciocínio e perceber como as ideias se relacionam entre si ao longo do trabalho.`] },
      { h: "Contexto e origem", p: [
        `Todo assunto estudado possui um contexto, isto é, um conjunto de circunstâncias que ajuda a explicar por que ele surgiu, como se desenvolveu e por que continua sendo discutido. Observar o contexto permite compreender que o conhecimento não é isolado, mas faz parte de um processo mais amplo.`,
        `Ao estudar a origem do tema ${q}, recomenda-se identificar em que período, lugar ou área do conhecimento ele ganhou destaque e quais necessidades ou questões o tornaram importante. Esse tipo de análise deve se apoiar em fontes confiáveis, para que as informações apresentadas sejam verdadeiras e verificáveis.`,
        `Além da origem, o contexto atual também merece atenção. Com o passar do tempo, os assuntos podem ser reinterpretados, ganhar novos significados ou ser relacionados a situações diferentes daquelas em que foram inicialmente estudados.`] },
      { h: "Principais características", p: [
        `Identificar as características de um tema é uma forma eficiente de conhecê-lo melhor. As características são os aspectos que o distinguem e que aparecem de maneira recorrente quando ele é observado. Ao descrevê-las, o estudante organiza as informações e torna a leitura mais objetiva.`,
        `Em um trabalho escolar, é recomendável apresentar as características em ordem lógica, partindo das mais gerais para as mais específicas. Cada característica deve ser explicada com clareza e, sempre que possível, acompanhada de exemplos que ajudem a ilustrar o que foi afirmado.`,
        `Também é importante observar que nem todas as características têm o mesmo peso. Algumas são centrais e definem o assunto, enquanto outras são complementares. Saber diferenciar umas das outras demonstra maturidade na análise e contribui para a qualidade do texto.`] },
      { h: "Elementos fundamentais", p: [
        `Todo tema complexo pode ser dividido em partes menores, mais fáceis de compreender. Esses elementos fundamentais funcionam como blocos que, juntos, formam a visão geral do assunto. Estudar cada bloco separadamente e depois relacioná-los é uma estratégia que facilita a aprendizagem.`,
        `No caso de ${q}, o estudante pode examinar quais são as ideias, as etapas, os agentes ou os conceitos que o compõem, de acordo com o que indicam os materiais de estudo da disciplina de ${M}. A pesquisa em fontes confiáveis é indispensável nessa etapa, pois evita afirmações imprecisas.`,
        `A relação entre os elementos também deve ser explicada. Não basta listar as partes: é preciso mostrar como elas se conectam, de que forma uma influencia a outra e que resultado surge dessa combinação.`] },
      { h: "Importância do tema", p: [
        `A importância de um tema pode ser avaliada de diversas maneiras: pelo impacto que ele causa na sociedade, pela contribuição que oferece ao desenvolvimento do conhecimento ou pela forma como ajuda a compreender situações do dia a dia. Refletir sobre esses pontos dá sentido ao estudo realizado.`,
        `Na disciplina de ${M}, estudar o tema ${q} contribui para o desenvolvimento de habilidades como a leitura crítica, a interpretação de informações e a capacidade de argumentar com base em dados. Essas habilidades são úteis em todas as áreas da vida escolar e também fora dela.`,
        `Além disso, compreender a relevância de um assunto estimula a curiosidade e o interesse por novas pesquisas. Quando o estudante percebe a utilidade daquilo que aprende, torna-se mais motivado a aprofundar seus conhecimentos.`] },
      { h: "Relação com o cotidiano", p: [
        `Muitos assuntos estudados na escola parecem distantes da realidade, mas, em geral, mantêm relação direta com situações cotidianas. Identificar essas conexões torna o aprendizado mais significativo, pois permite aplicar os conceitos a exemplos concretos.`,
        `Ao relacionar o tema ${q} à vida diária, o estudante pode observar situações vividas em sua comunidade, informações divulgadas pelos meios de comunicação ou experiências de familiares e colegas. Esses exemplos devem ser apresentados com cuidado, sempre distinguindo o que é fato comprovado do que é opinião pessoal.`,
        `A articulação entre teoria e prática é uma das principais finalidades do ensino de ${M}. Por meio dela, o conhecimento deixa de ser apenas conteúdo a ser memorizado e passa a ser instrumento para compreender o mundo.`] },
      { h: "Diferentes pontos de vista", p: [
        `Poucos temas são tratados da mesma forma por todos os autores. Diferentes pesquisadores, com formações e objetivos distintos, podem enfatizar aspectos variados de um mesmo assunto. Conhecer essas perspectivas amplia a compreensão e evita visões simplificadas.`,
        `Ao analisar pontos de vista distintos sobre ${q}, é fundamental manter o respeito e a imparcialidade, apresentando cada posição com fidelidade e indicando de onde ela provém. A comparação entre as ideias permite identificar semelhanças, diferenças e possíveis pontos de debate.`,
        `Esse exercício de comparação também desenvolve o pensamento crítico, pois exige que o estudante avalie argumentos, verifique a qualidade das fontes e chegue às suas próprias conclusões de maneira fundamentada.`] },
      { h: "Exemplos e aplicações", p: [
        `Os exemplos são recursos valiosos em qualquer trabalho escolar. Eles ilustram as ideias apresentadas, tornam o texto mais claro e permitem que o leitor visualize como os conceitos funcionam na prática. Um bom exemplo deve ser pertinente, verdadeiro e bem explicado.`,
        `Para o tema ${q}, podem ser apresentados casos, situações ou ocorrências que demonstrem suas características e sua importância, desde que provenham de fontes confiáveis. Recomenda-se que o estudante verifique cada informação antes de incluí-la no trabalho, a fim de garantir a correção do conteúdo.`,
        `As aplicações práticas mostram o alcance do conhecimento estudado. Ao descrevê-las, é possível perceber de que maneira o assunto contribui para resolver problemas, orientar decisões ou ampliar a compreensão sobre a realidade.`] },
      { h: "Desafios e debates atuais", p: [
        `Todo campo de estudo enfrenta questionamentos e desafios. Alguns deles dizem respeito à necessidade de atualizar informações, outros à dificuldade de chegar a consensos, e outros ainda à forma como o conhecimento é divulgado e compreendido pela sociedade.`,
        `Discutir os desafios relacionados ao tema ${q} permite compreender que o conhecimento está em constante construção. Aquilo que hoje é aceito pode ser revisto à luz de novas descobertas, razão pela qual a pesquisa e a atualização das fontes são práticas importantes.`,
        `Também é válido refletir sobre o papel de cada pessoa diante dessas questões. O estudante, ao pesquisar com responsabilidade, contribui para que informações corretas circulem e para que o debate seja realizado de maneira informada e respeitosa.`] },
      { h: "Reflexões sobre o desenvolvimento", p: [
        `Ao longo desta seção, foram abordados aspectos conceituais, contextuais e práticos relacionados ao tema ${q}. A análise mostrou que um assunto só pode ser bem compreendido quando observado sob diferentes ângulos e quando as informações são organizadas de forma lógica.`,
        `Constatou-se também que a qualidade de um trabalho escolar depende da clareza das ideias, da seriedade da pesquisa e do cuidado com a linguagem. Esses elementos garantem que o conteúdo seja compreendido e que o estudo realizado alcance seus objetivos.`,
        o.conc
          ? `Com base nessas reflexões, a próxima seção apresenta as conclusões do trabalho, retomando os principais pontos discutidos e destacando a contribuição do estudo para a aprendizagem em ${M}.`
          : `Esses pontos resumem o que se pretendeu demonstrar ao longo do trabalho e indicam caminhos para novos estudos na disciplina de ${M}.`] },
  ];
  const mid = subs.slice(1, subs.length - 1);
  for (let i = mid.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [mid[i], mid[j]] = [mid[j], mid[i]]; }
  const order = [subs[0], ...mid, subs[subs.length - 1]];
  const conc = [
      `A realização deste trabalho permitiu estudar o tema ${q} de forma organizada, passando por seus conceitos, seu contexto, suas características e sua importância. Verificou-se que o assunto possui relevância para a disciplina de ${M} e pode ser relacionado a diversas situações do cotidiano.`,
      `Os objetivos propostos na introdução foram retomados ao longo do texto: definiram-se os principais conceitos, discutiram-se diferentes pontos de vista e apresentaram-se exemplos e aplicações que ajudam a compreender o assunto. Dessa forma, entende-se que o estudo cumpriu sua finalidade educativa.`,
      `Conclui-se que a pesquisa é um instrumento essencial para a aprendizagem, pois exige leitura atenta, análise crítica e capacidade de organizar as ideias por escrito. Além do conteúdo em si, o estudante desenvolve habilidades que serão úteis em toda a sua trajetória escolar.`,
      `Como sugestão para estudos futuros, recomenda-se o aprofundamento do tema por meio de novas leituras e do contato com diferentes fontes, de modo a ampliar o conhecimento e a manter as informações atualizadas.`,
      `Por fim, registra-se a importância de consultar sempre ${prof} e os materiais indicados pela escola, que orientam o aprofundamento correto do assunto.`,
  ];
  return { intro, dev: order.map((s) => ({ title: s.h, essential: false, paras: s.p })), conc };
}

// Biblioteca de temas com conteúdo especializado.
// Para adicionar um tema: inclua um item com test (reconhece o tema) e plan (devolve o plano de conteúdo).
const TOPIC_LIBRARY = [
  {
    id: "leis-de-newton",
    test: (n) => /leis? de newton/.test(n),
    plan: (d) => {
      const q = "\u201C" + d.tema + "\u201D", M = d.materia;
      const prof = d.prof ? `o(a) professor(a) ${d.prof}` : "o(a) professor(a)";
      return {
        intro: [
          `O presente trabalho tem como tema ${q} e foi elaborado para a disciplina de ${M}. As leis formuladas por Isaac Newton estão entre os fundamentos da Mecânica Clássica, ramo da Física que estuda o movimento dos corpos e as forças que o provocam ou o modificam. Compreendê-las é essencial para explicar fenômenos que vão desde um simples empurrão em uma porta até o lançamento de um foguete.`,
          `Em conjunto, as três leis respondem a perguntas que intrigaram estudiosos durante séculos: o que é necessário para que um corpo se movimente, o que determina a maneira como seu movimento muda e como os corpos interagem entre si. A Primeira Lei trata da inércia, a Segunda estabelece a relação entre força, massa e aceleração, e a Terceira descreve o par de forças que surge em toda interação.`,
          `O objetivo geral deste trabalho é explicar cada uma das três leis, apresentando seu enunciado, seu significado físico e exemplos do cotidiano. Como objetivos específicos, pretende-se apresentar o contexto histórico em que foram formuladas, definir os conceitos de força, massa e inércia, resolver situações simples com a Segunda Lei, esclarecer equívocos frequentes e indicar os limites de validade dessas leis.`,
          `A abordagem adotada é a pesquisa bibliográfica, que consiste em reunir e organizar informações de livros, artigos e materiais didáticos. O texto segue uma sequência lógica: contexto histórico, conceitos fundamentais, Primeira Lei, Segunda Lei, Terceira Lei e, por fim, as relações entre as leis, suas aplicações e seus limites.`,
          `Espera-se que, ao final da leitura, o leitor seja capaz de enunciar as três leis com suas próprias palavras, identificá-las em situações reais e utilizá-las para explicar por que os corpos se comportam da maneira como se observa no dia a dia.`,
        ],
        dev: [
          { title: "Contexto histórico: Isaac Newton e os Principia", essential: false, paras: [
            `As leis do movimento foram apresentadas por Isaac Newton (1643–1727) na obra Philosophiæ Naturalis Principia Mathematica, publicada em 1687 e conhecida simplesmente como Principia. Nesse livro, Newton reuniu e organizou, com rigor matemático, ideias sobre o movimento que vinham sendo discutidas por diversos estudiosos.`,
            `Antes de Newton, a explicação dominante sobre o movimento era a de Aristóteles, segundo a qual um corpo só permanece em movimento enquanto houver algo que o empurre continuamente. No século XVII, Galileu Galilei realizou estudos que questionaram essa visão e indicaram que o movimento pode se manter sem a ação constante de uma força, o que preparou o caminho para a Primeira Lei.`,
            `Newton também se beneficiou dos trabalhos de Johannes Kepler sobre o movimento dos planetas e das ideias de René Descartes sobre a inércia. Ao reunir essas contribuições em uma teoria única, mostrou que as mesmas leis explicam tanto o movimento de objetos na Terra quanto o dos corpos celestes, o que representou uma das maiores sínteses da história da ciência.`] },
          { title: "Conceitos fundamentais: força, massa e inércia", essential: true, paras: [
            `Para estudar as leis de Newton, é preciso dominar alguns conceitos. Força é a grandeza física associada a uma interação capaz de alterar o estado de movimento de um corpo ou de deformá-lo. Trata-se de uma grandeza vetorial, ou seja, é caracterizada por intensidade, direção e sentido. No Sistema Internacional de Unidades, a força é medida em newtons (N).`,
            `Massa é a medida da quantidade de matéria de um corpo e também a medida de sua inércia, isto é, de sua resistência a mudanças no movimento. Corpos de maior massa são mais difíceis de colocar em movimento, de parar ou de desviar. A massa é expressa em quilogramas (kg) e não deve ser confundida com o peso, que é a força com que a Terra atrai o corpo.`,
            `Outro conceito importante é o de força resultante, que corresponde à soma vetorial de todas as forças que atuam sobre um corpo. É a força resultante, e não cada força isolada, que determina como o movimento do corpo se modifica. Quando duas forças de mesma intensidade atuam em sentidos opostos, por exemplo, a resultante é nula e o efeito sobre o movimento é o mesmo que se nenhuma força atuasse.`,
            `Por fim, as leis de Newton são válidas em referenciais inerciais, isto é, referenciais que não estão acelerados. Nos problemas escolares, considera-se, com boa aproximação, que a superfície da Terra ou um veículo que se desloca em linha reta com velocidade constante constitui um referencial inercial adequado.`] },
          { title: "Primeira Lei de Newton: a lei da inércia", essential: true, paras: [
            `A Primeira Lei de Newton, também chamada de lei da inércia, pode ser enunciada da seguinte forma: todo corpo permanece em repouso ou em movimento retilíneo uniforme, a menos que uma força resultante não nula atue sobre ele. Em outras palavras, se a força resultante sobre um corpo é nula, sua velocidade não se altera: se estava parado, continua parado; se estava em movimento, continua se movendo em linha reta e com velocidade constante.`,
            `A inércia é a tendência dos corpos de manter seu estado de movimento. A lei rompe com a ideia de que é necessária uma força para manter um corpo em movimento. Um objeto que desliza sobre o chão acaba parando não porque o movimento se esgote por si mesmo, mas porque o atrito, que é uma força, atua sobre ele. Em uma situação ideal, sem atrito, o objeto continuaria deslizando indefinidamente com velocidade constante.`,
            `A Primeira Lei também define a condição de equilíbrio. Um corpo está em equilíbrio quando a força resultante sobre ele é nula, o que pode ocorrer em duas situações: o equilíbrio estático, em que o corpo está em repouso, como um livro sobre uma mesa, e o equilíbrio dinâmico, em que o corpo se move em linha reta com velocidade constante, como um carro que percorre uma estrada plana e reta a 80 km/h constantes.`,
            `Os exemplos da inércia são frequentes no cotidiano. Quando um ônibus freia bruscamente, os passageiros são projetados para a frente, pois seus corpos tendem a continuar em movimento com a velocidade que tinham. Quando o ônibus arranca, ocorre o contrário: os passageiros parecem ser lançados para trás, porque tendem a permanecer em repouso em relação ao solo. Outro exemplo é puxar rapidamente a toalha de uma mesa com objetos leves sobre ela: se o movimento for rápido o bastante, os objetos tendem a permanecer no lugar.`,
            `A aplicação mais importante da Primeira Lei na vida moderna é o cinto de segurança. Em uma colisão ou frenagem brusca, o veículo reduz rapidamente sua velocidade, mas os ocupantes tendem a continuar se movendo para a frente. O cinto aplica sobre o corpo uma força que o desacelera junto com o carro, reduzindo o risco de lesões. O mesmo raciocínio explica o uso do encosto de cabeça, que protege o pescoço quando o carro é atingido por trás.`] },
          { title: "Segunda Lei de Newton: o princípio fundamental da dinâmica", essential: true, paras: [
            `A Segunda Lei de Newton, conhecida como princípio fundamental da dinâmica, estabelece que a força resultante sobre um corpo é igual ao produto de sua massa pela aceleração que ele adquire. Matematicamente, escreve-se F = m · a, em que F é a força resultante, em newtons, m é a massa, em quilogramas, e a é a aceleração, em metros por segundo ao quadrado (m/s²).`,
            `Dessa expressão decorrem três conclusões importantes. Primeira: a aceleração é diretamente proporcional à força resultante, ou seja, quanto maior a força aplicada, maior a aceleração. Segunda: a aceleração é inversamente proporcional à massa, de modo que, com a mesma força, um corpo de massa maior acelera menos. Terceira: a aceleração tem sempre a mesma direção e o mesmo sentido da força resultante, pois ambas são grandezas vetoriais.`,
            `A própria unidade de força deriva da lei: um newton é a força que, aplicada a um corpo de massa igual a 1 kg, produz nele uma aceleração de 1 m/s². Assim, 1 N = 1 kg · m/s². A Segunda Lei também engloba a Primeira como caso particular: se a força resultante é nula, a aceleração é nula e a velocidade permanece constante.`,
            `Na prática, a lei explica por que é mais fácil empurrar um carrinho de supermercado vazio do que um carrinho cheio. Com a mesma força, o carrinho vazio, de menor massa, adquire maior aceleração. Explica também por que um veículo leve atinge velocidade com mais facilidade do que um caminhão carregado, e por que a frenagem de um caminhão exige maior força ou maior distância do que a de um automóvel.`,
            `Considere um bloco de massa 2 kg sobre uma superfície sem atrito, empurrado por uma força horizontal de 10 N. Pela Segunda Lei, a aceleração é a = F / m = 10 / 2 = 5 m/s². Isso significa que, a cada segundo, a velocidade do bloco aumenta 5 m/s. Se a massa fosse dobrada para 4 kg, com a mesma força, a aceleração cairia para 2,5 m/s².`,
            `A Segunda Lei também permite definir o peso. O peso é a força com que um planeta atrai um corpo e vale P = m · g, em que g é a aceleração da gravidade. Próximo à superfície da Terra, g vale aproximadamente 9,8 m/s², valor frequentemente arredondado para 10 m/s² em exercícios escolares. Assim, uma pessoa de massa 60 kg tem peso aproximado de 60 × 9,8 = 588 N. Na Lua, onde a gravidade é cerca de seis vezes menor, a massa seria a mesma, mas o peso seria bem menor.`] },
          { title: "Terceira Lei de Newton: a lei da ação e reação", essential: true, paras: [
            `A Terceira Lei de Newton, conhecida como lei da ação e reação, afirma que, quando um corpo A exerce uma força sobre um corpo B, o corpo B exerce sobre A uma força de mesma intensidade, mesma direção e sentido oposto. As forças surgem sempre aos pares, e é indiferente chamar uma delas de ação e a outra de reação, pois nenhuma existe sem a outra.`,
            `Há uma característica essencial: as forças de ação e reação atuam em corpos diferentes. Por isso, elas não se anulam, embora tenham a mesma intensidade e sentidos opostos. Só é possível anular forças que atuam sobre o mesmo corpo. Cada uma das forças do par produz efeito no corpo em que é aplicada, e esse efeito depende da massa desse corpo, conforme a Segunda Lei.`,
            `Outra característica é que as duas forças do par são da mesma natureza. Se a ação é uma força de contato, a reação também é; se a ação é gravitacional, a reação também é. A Terra atrai a Lua e a Lua atrai a Terra com forças de mesma intensidade, mas a aceleração da Terra é imperceptível porque sua massa é muito maior.`,
            `Há muitos exemplos da Terceira Lei. Ao caminhar, o pé empurra o chão para trás, e o chão empurra a pessoa para a frente, o que permite o deslocamento. Um nadador impulsiona a água para trás e é impulsionado para a frente. Ao empurrar uma parede estando sobre patins, a pessoa se afasta da parede, pois a parede também a empurra. Quando uma arma de fogo dispara, o projétil é lançado para a frente e a arma sofre um recuo.`,
            `O funcionamento dos foguetes e dos motores a jato também se baseia nessa lei. O motor expele gases em alta velocidade para trás, e esses gases exercem sobre o foguete uma força para a frente. O foguete não precisa se apoiar em nada, razão pela qual consegue se propulsionar até no espaço, onde não há ar.`,
            `Convém distinguir o par ação e reação de outros pares de forças. Um livro em repouso sobre uma mesa recebe o peso, exercido pela Terra, e a força normal, exercida pela mesa. Essas duas forças se equilibram, mas não formam um par de ação e reação, pois atuam no mesmo corpo. A reação ao peso do livro é a força de atração que o livro exerce sobre a Terra, e a reação à normal é a força que o livro exerce sobre a mesa.`] },
          { title: "Relação entre as três leis", essential: false, paras: [
            `As três leis formam um conjunto coerente e se complementam. A Primeira indica o que acontece na ausência de força resultante e define a inércia. A Segunda mostra de que modo uma força resultante modifica o movimento, relacionando-a com a massa e a aceleração. A Terceira esclarece de onde as forças vêm, ao indicar que elas resultam da interação entre dois corpos e aparecem sempre em pares.`,
            `Um chute em uma bola de futebol permite observar as três leis. Antes do chute, a bola está em repouso e permanece assim por inércia. Durante o contato, o pé exerce sobre a bola uma força que, de acordo com a Segunda Lei, produz uma aceleração proporcional a essa força e inversamente proporcional à massa da bola. Ao mesmo tempo, conforme a Terceira Lei, a bola exerce sobre o pé uma força de mesma intensidade e sentido oposto, que o jogador percebe no impacto.`,
            `Depois que a bola perde o contato com o pé, o movimento continua por inércia, mas a trajetória se modifica porque o peso e a resistência do ar atuam sobre ela. Esse exemplo mostra que, para analisar uma situação real, é preciso identificar todas as forças envolvidas, calcular a força resultante e, a partir dela, prever o movimento.`] },
          { title: "Aplicações no cotidiano e na tecnologia", essential: false, paras: [
            `As leis de Newton estão presentes em inúmeras tecnologias. No projeto de automóveis, são usadas para dimensionar freios, suspensões e sistemas de segurança. O cinto de segurança e o airbag, por exemplo, aumentam o tempo durante o qual o corpo do passageiro é desacelerado em uma colisão; com isso, a força média sobre o corpo diminui, e o risco de lesões graves é menor.`,
            `Na engenharia civil, a Primeira Lei fundamenta a análise do equilíbrio de pontes, edifícios e estruturas, que devem ser projetados de modo que a força resultante sobre cada elemento seja nula. Na aeronáutica e na astronáutica, a Terceira Lei explica a propulsão de aviões a jato e foguetes, enquanto a Segunda Lei permite calcular a força necessária para que um veículo atinja determinada aceleração.`,
            `No esporte, as leis ajudam a compreender e aprimorar movimentos. Um corredor, ao largar, empurra o bloco de partida para trás, e a reação o impulsiona para a frente; um saltador, ao se impulsionar para cima, empurra o solo para baixo. Técnicos e atletas aplicam esses princípios para melhorar o desempenho e reduzir o risco de lesões.`] },
          { title: "Equívocos frequentes", essential: false, paras: [
            `Alguns equívocos são comuns no estudo das leis de Newton. O primeiro é acreditar que é necessária uma força para manter um corpo em movimento. A Primeira Lei mostra que, em movimento retilíneo e uniforme, a força resultante é nula; a força só é necessária para modificar a velocidade, como ocorre ao acelerar, frear ou fazer uma curva.`,
            `O segundo equívoco é supor que as forças de ação e reação se anulam. Como atuam em corpos diferentes, elas não podem se cancelar, e é justamente por isso que ocorre o movimento: quando uma pessoa empurra um carrinho, o carrinho a empurra de volta com a mesma intensidade, mas a aceleração de cada um depende de sua massa e das demais forças que atuam sobre ele.`,
            `O terceiro equívoco é confundir massa e peso. A massa é uma propriedade do corpo e não muda com o local; o peso é uma força que depende da gravidade. Uma pessoa mantém a mesma massa na Terra e na Lua, mas seu peso é diferente. Também é comum chamar de peso o valor indicado pelas balanças, que são calibradas para fornecer a massa em quilogramas.`] },
          { title: "Limites de validade das leis", essential: false, paras: [
            `As leis de Newton descrevem com excelente precisão o movimento de objetos de tamanho comum, com velocidades muito menores que a da luz, o que inclui praticamente todas as situações do cotidiano e grande parte da engenharia. Por essa razão, continuam sendo ensinadas e utilizadas amplamente.`,
            `No início do século XX, no entanto, a Teoria da Relatividade, de Albert Einstein, mostrou que a Mecânica de Newton deixa de ser adequada para velocidades próximas à da luz e para campos gravitacionais muito intensos. Já a Mecânica Quântica passou a descrever o comportamento de partículas em escala atômica. Essas teorias não tornam as leis de Newton inúteis: elas as reconhecem como uma ótima aproximação dentro de seu campo de aplicação.`] },
        ],
        conc: [
          `Ao longo deste trabalho, foram estudadas as três leis formuladas por Isaac Newton e publicadas nos Principia, em 1687. Verificou-se que a Primeira Lei, ou lei da inércia, estabelece que um corpo mantém seu estado de repouso ou de movimento retilíneo uniforme enquanto a força resultante sobre ele for nula.`,
          `A Segunda Lei, expressa por F = m · a, mostrou que a força resultante provoca uma aceleração proporcional à sua intensidade e inversamente proporcional à massa do corpo. A Terceira Lei, por sua vez, demonstrou que as forças surgem em pares de mesma intensidade e sentidos opostos, aplicados em corpos distintos.`,
          `Os exemplos analisados, como o uso do cinto de segurança, o movimento de um carrinho, a propulsão de um foguete e o chute em uma bola, evidenciam que as leis de Newton não são apenas conteúdo teórico, mas ferramentas para explicar e prever fenômenos do cotidiano. Também foi possível esclarecer equívocos frequentes, como a ideia de que as forças de ação e reação se anulam.`,
          `Conclui-se que as três leis constituem a base da Mecânica Clássica e mantêm grande importância científica e tecnológica, mesmo diante dos avanços da Relatividade e da Mecânica Quântica, que delimitam seu campo de validade. Para estudos futuros, recomenda-se aprofundar os conceitos de trabalho, energia e quantidade de movimento, que ampliam o alcance dessas leis.`,
          `Por fim, registra-se a importância de consultar sempre ${prof} e os materiais indicados pela escola, que orientam o aprofundamento correto do assunto.`,
        ],
      };
    },
  },
];

// Valida um plano de conteúdo (da biblioteca ou, no futuro, devolvido pela IA).
function sanitizePlan(p) {
  if (!p || typeof p !== "object") return null;
  const okS = (a) => Array.isArray(a) && a.length > 0 && a.every((s) => typeof s === "string" && s.trim());
  if (!okS(p.intro) || !okS(p.conc) || !Array.isArray(p.dev) || !p.dev.length) return null;
  const dev = p.dev.map((g) => (g && typeof g.title === "string" && g.title.trim() && okS(g.paras)
    ? { title: g.title.trim(), essential: !!g.essential, paras: g.paras.map((s) => s.trim()) } : null));
  if (dev.some((g) => !g)) return null;
  return { intro: p.intro.map((s) => s.trim()), dev, conc: p.conc.map((s) => s.trim()) };
}

// Converte o plano em "seções com grupos" prontas para medir e encaixar nas páginas.
function buildPools(d, seed) {
  const o = d.opts, full = d.tipo === "completo";
  const rnd = rng32(seed || 1);
  let cp = sanitizePlan(d.aiPlan);
  if (!cp) {
    const t = TOPIC_LIBRARY.find((x) => x.test(normTheme(d.tema)));
    cp = t ? sanitizePlan(t.plan(d)) : null;
  }
  const special = !!cp;
  if (!cp) cp = genericPlan(d, rnd);
  let n = 0;
  const num = {};
  ["intro", "dev", "conc"].forEach((k) => { if (o[k]) num[k] = ++n; });
  const single = (arr) => (full ? arr : pickShort(arr)).map((t) => ({ title: null, essential: false, paras: [t] }));
  const pools = {};
  if (o.intro) pools.intro = { num: num.intro, head: { t: "h2", text: `${num.intro} Introdução` }, groups: single(cp.intro) };
  if (o.dev) pools.dev = { num: num.dev, head: { t: "h2", text: `${num.dev} Desenvolvimento` }, groups: cp.dev.map((g) => ({ title: g.title, essential: g.essential, paras: full ? g.paras : g.paras.slice(0, 1) })) };
  if (o.conc) pools.conc = { num: num.conc, head: { t: "h2", text: `${num.conc} Conclusão` }, groups: single(cp.conc) };
  if (o.ref) {
    pools.ref = { head: { t: "h2", text: "Referências" }, groups: [
      "Esta página está reservada às fontes que você realmente consultou. Para evitar o registro de obras inexistentes, nenhuma referência foi gerada automaticamente. Antes de baixar o PDF, abra a aba Editar texto, apague estas orientações e informe os livros, artigos e sites utilizados, seguindo os modelos da ABNT:",
      { t: "li", text: "Livro: SOBRENOME, Nome. Título da obra. Edição. Cidade: Editora, ano." },
      { t: "li", text: "Artigo: SOBRENOME, Nome. Título do artigo. Nome da revista, cidade, volume, número, páginas, ano." },
      { t: "li", text: "Site: SOBRENOME, Nome. Título da página. Nome do site, ano. Disponível em: endereço. Acesso em: dia mês ano." },
    ].map((p) => ({ title: null, essential: true, paras: [p] })) };
  }
  return { pools, special };
}

// Monta os blocos de uma seção conforme quantos parágrafos de cada grupo entram.
function assemble(pool, counts) {
  const blocks = [pool.head];
  let k = 0;
  pool.groups.forEach((g, i) => {
    if (!counts[i]) return;
    if (g.title) { k++; blocks.push({ t: "h3", text: `${pool.num}.${k} ${g.title}` }); }
    for (let j = 0; j < counts[i]; j++) blocks.push(toBlock(g.paras[j]));
  });
  return blocks;
}
const capOf = (pool) => pagesOf(assemble(pool, pool.groups.map((g) => g.paras.length)));
const minOf = (pool) => pagesOf(assemble(pool, pool.groups.map((g) => (g.essential ? 1 : 0))));

function planPages(d, seed) {
  const { pools, special } = buildPools(d, seed);
  const keys = SECTION_KEYS.filter((k) => pools[k]);
  if (!keys.length) return { error: "Selecione ao menos uma seção de conteúdo: introdução, desenvolvimento, conclusão ou referências." };
  const mins = {}, caps = {};
  keys.forEach((k) => { mins[k] = Math.max(1, minOf(pools[k])); caps[k] = k === "ref" ? 1 : capOf(pools[k]); });
  const minTotal = keys.reduce((a, k) => a + mins[k], 0);
  if (d.paginas < minTotal) {
    return { error: special
      ? `Para cobrir os tópicos essenciais deste tema, com cada seção em página própria, são necessárias ao menos ${minTotal} página(s) de conteúdo.`
      : `Com ${keys.length} seção(ões) selecionada(s), são necessárias ao menos ${minTotal} página(s), porque cada seção começa em uma página nova.` };
  }
  const total = keys.reduce((a, k) => a + caps[k], 0);
  if (d.paginas > total) {
    return { error: special
      ? `O conteúdo preparado para este tema comporta no máximo ${total} página(s) nesta configuração. Reduza a quantidade de páginas.`
      : `Sem a IA conectada, o texto-base comporta no máximo ${total} página(s) de conteúdo nesta configuração. Reduza a quantidade de páginas.` };
  }
  const targets = {};
  keys.forEach((k) => { targets[k] = mins[k]; });
  let extra = d.paginas - minTotal;
  ["dev", "intro", "conc"].forEach((k) => {
    if (pools[k] && extra > 0) { const add = Math.min(extra, caps[k] - targets[k]); targets[k] += add; extra -= add; }
  });
  return { pools, targets, special };
}

// Encaixa o conteúdo no número de páginas da seção, por prioridade:
// 1) tópicos essenciais (parágrafo-núcleo); 2) aprofundar os essenciais;
// 3) demais tópicos (parágrafo-núcleo, em ordem); 4) aprofundar os demais.
function fitSection(pool, target) {
  const G = pool.groups, counts = G.map(() => 0);
  const tryAdd = (i) => {
    if (counts[i] >= G[i].paras.length) return;
    counts[i]++;
    if (pagesOf(assemble(pool, counts)) > target) counts[i]--;
  };
  G.forEach((g, i) => { if (g.essential) counts[i] = 1; });
  const depth = (ess) => Math.max(0, ...G.map((g) => (g.essential === ess ? g.paras.length : 0)));
  for (let r = 2; r <= depth(true); r++) G.forEach((g, i) => { if (g.essential && counts[i] === r - 1) tryAdd(i); });
  G.forEach((g, i) => { if (!g.essential) tryAdd(i); });
  for (let r = 2; r <= depth(false); r++) G.forEach((g, i) => { if (!g.essential && counts[i] === r - 1) tryAdd(i); });
  return assemble(pool, counts);
}

function blocksToHTML(blocks) {
  let h = "", list = [];
  const flush = () => { if (list.length) { h += `<ul>${list.join("")}</ul>`; list = []; } };
  blocks.forEach((b) => {
    if (b.t === "li") list.push(`<li>${esc(b.text)}</li>`);
    else { flush(); const tag = b.t === "h2" ? "h2" : b.t === "h3" ? "h3" : "p"; h += `<${tag}>${esc(b.text)}</${tag}>`; }
  });
  flush();
  return h;
}

function buildWorkHTML(d, plan) {
  const o = d.opts;
  const local = [d.cidade, d.uf].filter(Boolean).join(" - ");
  const ano = d.ano || String(new Date().getFullYear());
  const linhaSerie = [d.serie, d.turma ? "Turma " + d.turma : "", d.turno].filter(Boolean).join(" \u00B7 ");
  let h = "";

  if (o.capa) {
    h += `<div class="pg cover" data-label="Capa">
<div class="g"><p class="up">${esc(d.escola)}</p></div>
<div class="g"><h1>${esc(d.tema)}</h1><p>${esc(d.materia)}${d.bimestre ? " \u00B7 " + esc(d.bimestre) : ""}</p></div>
<div class="g"><p>Estudante: ${esc(d.nome)}</p>${linhaSerie ? `<p>${esc(linhaSerie)}</p>` : ""}${d.prof ? `<p>Professor(a): ${esc(d.prof)}</p>` : ""}</div>
<div class="g">${local ? `<p>${esc(local)}</p>` : ""}<p>${esc(ano)}</p></div></div>`;
  }
  if (o.rosto) {
    const decl = `Trabalho solicitado ${d.prof ? "pelo(a) professor(a) " + d.prof : "pelo(a) professor(a)"} para obtenção de nota na disciplina de ${d.materia}${d.bimestre ? ", referente ao " + d.bimestre : ""}.`;
    h += `<div class="pg rosto" data-label="Contracapa">
<div class="g"><p class="up">${esc(d.nome)}</p>${linhaSerie ? `<p>${esc(linhaSerie)}</p>` : ""}${d.prof ? `<p>Professor(a): ${esc(d.prof)}</p>` : ""}</div>
<div class="g"><h1>${esc(d.tema)}</h1></div>
<div class="g box"><p>${esc(decl)}</p></div>
<div class="g">${local ? `<p>${esc(local)}</p>` : ""}<p>${esc(ano)}</p></div></div>`;
  }
  if (o.sumario) h += `<div class="pg toc" data-label="Sumário" contenteditable="false"><h2>Sumário</h2><ol class="toc-list"></ol></div>`;
  SECTION_KEYS.forEach((k) => {
    if (!plan.pools[k]) return;
    h += `<div class="pg sec" data-label="${LABELS[k]}">${blocksToHTML(fitSection(plan.pools[k], plan.targets[k]))}</div>`;
  });
  return h;
}

/* ==== ENGINE END ==== */

// ===== GERAR TRABALHO (interface) =====
$("#f-ano").value = new Date().getFullYear();
function setStep(n) {
  $$(".step-pane").forEach((p) => p.classList.toggle("active", +p.dataset.step === n));
  $$(".stepper .st").forEach((s) => {
    const i = +s.dataset.st;
    s.classList.toggle("active", i === n);
    s.classList.toggle("done", i < n);
  });
  window.scrollTo(0, 0);
}
let tipo = "completo";
$$("#tipo-seg button").forEach((b) => {
  b.onclick = () => {
    tipo = b.dataset.tipo;
    $$("#tipo-seg button").forEach((x) => x.classList.toggle("active", x === b));
  };
});

$("#to-2").onclick = () => {
  const falta = [["f-nome", "o nome do estudante"], ["f-escola", "a escola"], ["f-materia", "a matéria"], ["f-tema", "o tema"]].find(([id]) => !$("#" + id).value.trim());
  if (falta) return toast("Informe " + falta[1] + ".");
  setStep(2);
};
$("#back-1").onclick = () => setStep(1);

function collectWork() {
  const v = (id) => $("#" + id).value.trim();
  return {
    nome: v("f-nome"), escola: v("f-escola"), prof: v("f-prof"), materia: v("f-materia"),
    tema: v("f-tema"), serie: v("f-serie"), turma: v("f-turma"), turno: $("#f-turno").value,
    cidade: v("f-cidade"), uf: $("#f-uf").value,
    ano: v("f-ano"), bimestre: $("#f-bim").value, tipo,
    paginas: Math.max(1, parseInt($("#f-paginas").value, 10) || 1),
    opts: {
      capa: $("#t-capa").checked, rosto: $("#t-rosto").checked, sumario: $("#t-sumario").checked,
      intro: $("#t-intro").checked, dev: $("#t-dev").checked, conc: $("#t-conc").checked, ref: $("#t-ref").checked,
    },
  };
}

let busyWork = false;
function generateWork(existing) {
  if (busyWork) return;
  const data = existing ? existing.data : collectWork();
  const seed = Math.floor(Math.random() * 99999) + 1;
  const plan = planPages(data, seed);
  if (plan.error) { setStep(2); return toast(plan.error); }
  if (countMonth() >= LIMITS.trabalhoMes) return showLimit("trabalho");
  busyWork = true;
  setStep(3);
  $("#work-result").innerHTML = `<div class="loader"><div class="spin"></div>Preparando o trabalho...</div>`;
  setTimeout(() => {
    try {
      const html = buildWorkHTML(data, plan);
      let item;
      if (existing) {
        existing.html = html;
        existing.date = Date.now();
        existing.special = plan.special;
        item = existing;
      } else {
        item = { id: uid(), type: "trabalho", title: data.tema, subject: data.materia, date: Date.now(), data, html, special: plan.special };
        db.items.unshift(item);
      }
      db.usage.trabalho.push(Date.now());
      save();
      mountWork($("#work-result"), item, { regen: true });
      renderAll();
    } catch (err) {
      console.error(err);
      $("#work-result").innerHTML = `<div class="empty"><b>Não foi possível gerar o trabalho</b>Nenhuma utilização foi descontada. Tente novamente.</div>`;
    }
    busyWork = false;
  }, 600);
}
$("#gerar").onclick = () => generateWork(null);
$("#novo-trabalho").onclick = () => {
  $("#f-tema").value = "";
  setStep(1);
};

function pdfName(item) {
  const base = String(item.title || "trabalho").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50) || "trabalho";
  return "Study-EACE-" + base + ".pdf";
}
let lastPdfUrl = null;

function mountWork(el, item, opts) {
  opts = opts || {};
  const d = item.data || {};
  let canShare = false;
  try { canShare = typeof navigator.canShare === "function" && navigator.canShare({ files: [new File(["x"], "a.pdf", { type: "application/pdf" })] }); } catch (e) {}
  el.innerHTML = `
    <div class="notice">${item.special ? "Conteúdo desenvolvido especificamente para este tema. Revise e edite antes de baixar." : "Este tema ainda não tem conteúdo especializado: o texto-base é genérico e não aprofunda o assunto. A IA, na próxima etapa, fará essa redação. Revise e edite antes de baixar."}</div>
    <div class="meta"></div>
    <div class="seg vseg">
      <button class="active" data-v="pages">Páginas (PDF)</button>
      <button data-v="text">Editar texto</button>
    </div>
    <div class="pv">
      <div class="pv-bar"><button class="pv-prev" aria-label="Página anterior">‹</button><span class="pv-n"></span><button class="pv-next" aria-label="Próxima página">›</button></div>
      <canvas class="pv-canvas"></canvas>
    </div>
    <div class="edit-wrap hidden">
      <div class="edit-hint">Toque no texto para editar. As alterações são salvas ao voltar para Páginas ou ao baixar o PDF.</div>
      <div class="paper" contenteditable="true">${item.html}</div>
    </div>
    <div class="actions">
      <button class="btn b-pdf">Baixar PDF</button>
      ${canShare ? `<button class="btn ghost b-share">Compartilhar</button>` : ""}
      ${opts.regen ? `<button class="btn ghost b-regen">Gerar novamente</button>` : ""}
      ${opts.del ? `<button class="btn danger b-del">Excluir</button>` : ""}
    </div>
    <div class="pdf-box hidden"></div>`;

  const paper = $(".paper", el), canvas = $(".pv-canvas", el), pvn = $(".pv-n", el);
  const pv = $(".pv", el), editWrap = $(".edit-wrap", el);
  let st = null, page = 0, view = "pages";

  function render() {
    if (!st) return;
    page = Math.min(Math.max(page, 0), st.pages.length - 1);
    const w = canvas.parentElement.clientWidth || 340;
    const scale = Math.max(1, (w * Math.min(window.devicePixelRatio || 1, 3)) / PG.W);
    drawPage(canvas, st.pages[page], scale);
    pvn.textContent = "Página " + (page + 1) + " de " + st.pages.length;
  }
  function rebuild() {
    const info = refreshToc(paper);
    st = info.st;
    item.html = paper.innerHTML;
    save();
    const content = st.pages.filter((p) => p.kind === "body").length;
    const asked = d.paginas && d.paginas !== content ? ` (solicitadas: ${d.paginas})` : "";
    $(".meta", el).textContent = `${d.tipo === "resumo" ? "Resumo" : "Trabalho completo"} · ${content} página(s) de conteúdo${asked} · ${st.pages.length} no PDF · ${fmtDate(item.date)}`;
  }
  function setView(v) {
    if (v === "pages" && view === "text") rebuild();
    view = v;
    $$(".vseg button", el).forEach((b) => b.classList.toggle("active", b.dataset.v === v));
    pv.classList.toggle("hidden", v !== "pages");
    editWrap.classList.toggle("hidden", v !== "text");
    if (v === "pages") render();
  }
  $$(".vseg button", el).forEach((b) => (b.onclick = () => setView(b.dataset.v)));
  $(".pv-prev", el).onclick = () => { page--; render(); };
  $(".pv-next", el).onclick = () => { page++; render(); };

  function makePdf() {
    if (view === "text") setView("pages"); else rebuild();
    return pdfBytes(st, { title: item.title, author: d.nome });
  }
  $(".b-pdf", el).onclick = () => {
    try {
      const bytes = makePdf();
      if (lastPdfUrl) URL.revokeObjectURL(lastPdfUrl);
      lastPdfUrl = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
      const a = document.createElement("a");
      a.href = lastPdfUrl; a.download = pdfName(item); a.rel = "noopener";
      document.body.appendChild(a); a.click(); a.remove();
      const box = $(".pdf-box", el);
      box.classList.remove("hidden");
      box.innerHTML = `PDF gerado com ${st.pages.length} página(s). Se o download não iniciar, <a href="${lastPdfUrl}" target="_blank" rel="noopener">toque aqui para abrir o PDF</a>.`;
      toast("PDF gerado.");
    } catch (err) {
      console.error(err);
      toast("Não foi possível gerar o PDF. Tente novamente.");
    }
  };
  const sh = $(".b-share", el);
  if (sh) sh.onclick = () => {
    try {
      const bytes = makePdf();
      const file = new File([bytes], pdfName(item), { type: "application/pdf" });
      navigator.share({ files: [file], title: item.title }).catch((e) => { if (e && e.name !== "AbortError") toast("Não foi possível compartilhar o arquivo."); });
    } catch (err) { console.error(err); toast("Não foi possível compartilhar o arquivo."); }
  };
  const r = $(".b-regen", el);
  if (r) r.onclick = () => generateWork(item);
  const x = $(".b-del", el);
  if (x) x.onclick = () => deleteItem(item.id);

  rebuild();
  page = 0;
  setView("pages");
  requestAnimationFrame(render);
}

// ===== RESOLVER EXERCÍCIOS =====
let files = [];
let exStyle = "final";
const STYLE_NAMES = { final: "Resposta final", passo: "Passo a passo", didatica: "Explicação didática", resumida: "Resumida" };

$$("#in-seg button").forEach((b) => {
  b.onclick = () => {
    $$("#in-seg button").forEach((x) => x.classList.toggle("active", x === b));
    ["digitar", "foto", "arquivo"].forEach((k) => $("#in-" + k).classList.toggle("hidden", k !== b.dataset.in));
  };
});
$$("#style-grid .opt").forEach((b) => {
  b.onclick = () => {
    exStyle = b.dataset.style;
    $$("#style-grid .opt").forEach((x) => x.classList.toggle("active", x === b));
  };
});
function renderFiles() {
  $("#file-list").innerHTML = files.map((f, i) => `<div class="file-item"><span>${esc(f.name)}</span><button data-rm="${i}">Remover</button></div>`).join("");
}
["file-foto", "file-pdf"].forEach((id) => {
  $("#" + id).addEventListener("change", (e) => {
    files.push(...e.target.files);
    e.target.value = "";
    renderFiles();
  });
});
$("#file-list").addEventListener("click", (e) => {
  const r = e.target.closest("[data-rm]");
  if (r) { files.splice(+r.dataset.rm, 1); renderFiles(); }
});

function buildAnswerHTML(style) {
  const ex = "[Resposta de exemplo]";
  if (style === "final") return `<div class="ans"><p>${ex}</p></div>`;
  if (style === "passo") return `<ol><li>[Passo 1 de exemplo]</li><li>[Passo 2 de exemplo]</li><li>[Passo 3 de exemplo]</li></ol><div class="ans"><p>${ex}</p></div>`;
  if (style === "didatica") return `<p>[Explicação de exemplo do conceito envolvido na questão.]</p><p>[Aplicação do conceito, com a lógica explicada em linguagem simples.]</p><div class="ans"><p>${ex}</p></div>`;
  return `<div class="ans"><p>${ex} [Justificativa curta de exemplo.]</p></div>`;
}

let busyEx = false;
$("#resolver").onclick = () => {
  if (busyEx) return;
  const text = $("#ex-text").value.trim();
  if (!text && !files.length) return toast("Digite uma questão ou envie um arquivo.");
  if (countDay() >= LIMITS.exercicioDia) return showLimit("exercicio");
  busyEx = true;
  $("#ex-result").innerHTML = `<div class="loader"><div class="spin"></div>Analisando o exercício...</div>`;
  setTimeout(() => {
    const names = files.map((f) => f.name);
    const item = {
      id: uid(), type: "exercicio",
      title: text ? (text.length > 60 ? text.slice(0, 60) + "…" : text) : names[0],
      subject: $("#ex-materia").value.trim(),
      date: Date.now(), text, files: names, style: exStyle, html: buildAnswerHTML(exStyle),
    };
    db.items.unshift(item);
    db.usage.exercicio.push(Date.now());
    save();
    mountExercise($("#ex-result"), item);
    renderAll();
    busyEx = false;
  }, 900);
};

function mountExercise(el, item, opts) {
  opts = opts || {};
  el.innerHTML = `
    <div class="notice">Resposta de exemplo. A resolução real será feita pela IA em uma próxima etapa.</div>
    <div class="card result">
      <div class="meta">${esc(STYLE_NAMES[item.style])} · ${item.subject ? esc(item.subject) + " · " : ""}${fmtDate(item.date)}</div>
      ${item.text ? `<h3>Enunciado</h3><p>${esc(item.text)}</p>` : ""}
      ${item.files && item.files.length ? `<h3>Arquivos enviados</h3><p>${item.files.map(esc).join("\n")}</p>` : ""}
      <h3>Resposta · ${esc(STYLE_NAMES[item.style])}</h3>
      <div>${item.html}</div>
    </div>
    ${opts.del ? `<div class="actions"><button class="btn danger b-del">Excluir</button></div>` : ""}`;
  const x = $(".b-del", el);
  if (x) x.onclick = () => deleteItem(item.id);
}

// ===== Histórico: abrir e excluir =====
function openItem(id) {
  const it = db.items.find((i) => i.id === id);
  if (!it) return;
  goApp("detalhe");
  const el = $("#detalhe-body");
  if (it.type === "trabalho") mountWork(el, it, { del: true });
  else mountExercise(el, it, { del: true });
}
function deleteItem(id) {
  if (!confirm("Excluir este item do histórico?")) return;
  db.items = db.items.filter((i) => i.id !== id);
  save();
  goApp("historico");
  toast("Item excluído.");
}

// ===== Início =====
if (db.user) {
  showScreen("app");
  goApp("inicio");
} else {
  showScreen("pub");
}
renderAll();
