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
  toastTimer = setTimeout(() => t.classList.remove("show"), 2600);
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

// ===== Cadastro e login (somente visual) =====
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

// ===== GERAR TRABALHO =====
$("#f-ano").value = new Date().getFullYear();
let workStep = 1;
function setStep(n) {
  workStep = n;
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
    tema: v("f-tema"), serie: v("f-serie"), cidade: v("f-cidade"), uf: $("#f-uf").value,
    ano: v("f-ano"), bimestre: $("#f-bim").value, tipo,
    paginas: Math.max(1, parseInt($("#f-paginas").value, 10) || 1),
    opts: {
      capa: $("#t-capa").checked, rosto: $("#t-rosto").checked, sumario: $("#t-sumario").checked,
      intro: $("#t-intro").checked, dev: $("#t-dev").checked, conc: $("#t-conc").checked, ref: $("#t-ref").checked,
    },
  };
}

function buildWorkHTML(d) {
  const o = d.opts, full = d.tipo === "completo";
  const local = [d.cidade, d.uf].filter(Boolean).join(" - ");
  const ano = d.ano || new Date().getFullYear();
  const txt = `Este é um texto de exemplo para mostrar a diagramação do trabalho sobre ${esc(d.tema)}. O conteúdo real será produzido pela inteligência artificial quando ela for conectada ao Study EACE.`;
  let h = "";

  if (o.capa) {
    h += `<div class="pg cover">
      <div><p class="up">${esc(d.escola)}</p>${local ? `<p>${esc(local)}</p>` : ""}</div>
      <div><h1>${esc(d.tema)}</h1><p>${esc(d.materia)}</p></div>
      <div><p>Estudante: ${esc(d.nome)}</p>${d.serie ? `<p>Série/Turma: ${esc(d.serie)}</p>` : ""}${d.prof ? `<p>Professor(a): ${esc(d.prof)}</p>` : ""}${d.bimestre ? `<p>${esc(d.bimestre)}</p>` : ""}</div>
      <p class="foot">${esc(local)}${local ? " · " : ""}${esc(ano)}</p></div>`;
  }
  if (o.rosto) {
    h += `<div class="pg rosto">
      <p class="up">${esc(d.nome)}</p>
      <div><h1>${esc(d.tema)}</h1>
      <p>Trabalho apresentado à disciplina de ${esc(d.materia)}${d.prof ? ", sob orientação do(a) professor(a) " + esc(d.prof) : ""}, ${esc(d.escola)}${d.serie ? ", " + esc(d.serie) : ""}.</p></div>
      <p class="foot">${esc(local)}${local ? " · " : ""}${esc(ano)}${d.bimestre ? " · " + esc(d.bimestre) : ""}</p></div>`;
  }

  const secs = [];
  if (o.intro) secs.push(["Introdução", full ? 2 : 1]);
  if (o.dev) secs.push(["Desenvolvimento", full ? 3 : 1]);
  if (o.conc) secs.push(["Conclusão", 1]);
  if (o.ref) secs.push(["Referências", 0]);

  if (o.sumario && secs.length) {
    h += `<div class="pg"><h2>Sumário</h2><ol>${secs.map((s) => `<li>${s[0]}</li>`).join("")}</ol></div>`;
  }
  if (secs.length) {
    h += `<div class="pg">` + secs.map(([nome, n]) => {
      if (nome === "Referências") return `<h2>Referências</h2><p>[Referência de exemplo 1]</p><p>[Referência de exemplo 2]</p>`;
      return `<h2>${nome}</h2>` + Array.from({ length: n }, () => `<p>${txt}</p>`).join("");
    }).join("") + `</div>`;
  }
  if (!h) h = `<div class="pg"><p>Nenhum elemento foi selecionado.</p></div>`;
  return h;
}

let busyWork = false;
let currentWork = null;
function generateWork(existing) {
  if (busyWork) return;
  if (countMonth() >= LIMITS.trabalhoMes) return showLimit("trabalho");
  const data = existing ? existing.data : collectWork();
  busyWork = true;
  setStep(3);
  $("#work-result").innerHTML = `<div class="loader"><div class="spin"></div>Preparando o trabalho...</div>`;
  setTimeout(() => {
    const html = buildWorkHTML(data);
    let item;
    if (existing) {
      existing.html = html;
      existing.date = Date.now();
      item = existing;
    } else {
      item = { id: uid(), type: "trabalho", title: data.tema, subject: data.materia, date: Date.now(), data, html };
      db.items.unshift(item);
    }
    db.usage.trabalho.push(Date.now());
    save();
    currentWork = item;
    mountWork($("#work-result"), item, { regen: true });
    renderAll();
    busyWork = false;
  }, 900);
}
$("#gerar").onclick = () => generateWork(null);
$("#novo-trabalho").onclick = () => {
  ["f-tema"].forEach((id) => ($("#" + id).value = ""));
  currentWork = null;
  setStep(1);
};

function mountWork(el, item, opts) {
  opts = opts || {};
  const d = item.data || {};
  el.innerHTML = `
    <div class="notice">Conteúdo de exemplo. O texto real será gerado pela IA em uma próxima etapa.</div>
    <div class="meta">${esc(d.tipo === "resumo" ? "Resumo" : "Trabalho completo")} · ${esc(d.paginas || "")} página(s) solicitada(s) · ${fmtDate(item.date)}</div>
    <div class="paper">${item.html}</div>
    <div class="actions">
      <button class="btn b-edit">Editar</button>
      <button class="btn ghost b-pdf">Baixar PDF</button>
      ${opts.regen ? `<button class="btn ghost b-regen">Gerar novamente</button>` : ""}
      ${opts.del ? `<button class="btn danger b-del">Excluir</button>` : ""}
    </div>`;
  const paper = $(".paper", el), be = $(".b-edit", el);
  be.onclick = () => {
    const on = paper.getAttribute("contenteditable") === "true";
    if (on) {
      paper.setAttribute("contenteditable", "false");
      paper.classList.remove("editing");
      item.html = paper.innerHTML;
      save();
      be.textContent = "Editar";
      toast("Alterações salvas.");
    } else {
      paper.setAttribute("contenteditable", "true");
      paper.classList.add("editing");
      paper.focus();
      be.textContent = "Salvar edição";
    }
  };
  $(".b-pdf", el).onclick = () => toast("O download em PDF será ativado na versão final.");
  const r = $(".b-regen", el);
  if (r) r.onclick = () => generateWork(item);
  const x = $(".b-del", el);
  if (x) x.onclick = () => deleteItem(item.id);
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
