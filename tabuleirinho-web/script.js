/* =========================================================================
 * SCRIPT.JS - TABULEIRINHO (PORT WEB MODULAR)
 * ========================================================================= */

const FALLBACK_FASES_DATA = {
  "1": {
    "jogadas": 10,
    "objetivos": [{ "tipo": "pontos", "qtd": 500 }],
    "obstaculos": []
  },
  "2": {
    "jogadas": 12,
    "objetivos": [{ "tipo": "coleta", "id": "coentro", "qtd": 10 }],
    "obstaculos": []
  },
  "3": {
    "jogadas": 15,
    "objetivos": [{ "tipo": "destruir", "id": "coco", "qtd": 2 }],
    "obstaculos": [{ "id": "quiabo", "qtd": 2 }, { "id": "coco", "qtd": 2 }]
  },
  "4": {
    "jogadas": 12,
    "objetivos": [
      { "tipo": "coleta", "id": "amendoim", "qtd": 12 },
      { "tipo": "coleta", "id": "camarao", "qtd": 8 }
    ],
    "obstaculos": [{ "id": "quiabo", "qtd": 2 }, { "id": "coco", "qtd": 3 }]
  }
};

const PECAS = {
  cocada:   { tipo: "comum",     texture: "assets/cocada.png",   minLevel: 1,  corFx: "#f3efe3", vida: 1, podeMover: true },
  coentro:  { tipo: "comum",     texture: "assets/coentro.png",  minLevel: 1,  corFx: "#789f3b", vida: 1, podeMover: true },
  camarao:  { tipo: "comum",     texture: "assets/camarao.png",  minLevel: 1,  corFx: "#f85439", vida: 1, podeMover: true },
  amendoim: { tipo: "comum",     texture: "assets/amendoim.png", minLevel: 1,  corFx: "#e58538", vida: 1, podeMover: true },
  acaraje:  { tipo: "especial",  texture: "assets/acaraje.png",  minLevel: 1,  corFx: "#e78b22", vida: 1, podeMover: true },
  abara:    { tipo: "especial",  texture: "assets/abara.png",    minLevel: 1,  corFx: "#5fa736", vida: 1, podeMover: true },
  bolinho:  { tipo: "especial",  texture: "assets/bolinho.png",  minLevel: 1,  corFx: "#f5bc56", vida: 1, podeMover: true },
  pimenta:  { tipo: "obstaculo", texture: "assets/pimenta.png",  minLevel: 3,  corFx: "#f21009", vida: 3, podeMover: false },
  coco:     { tipo: "obstaculo", texture: "assets/coco.png",     minLevel: 4,  corFx: "#994e2b", vida: 1, podeMover: false, soEspecial: true },
  quiabo:   { tipo: "obstaculo", texture: "assets/quiabo.png",   minLevel: 2,  corFx: "#87bc36", vida: 2, podeMover: true },
  azeite:   { tipo: "obstaculo", texture: "assets/azeite.png",   minLevel: 5,  corFx: "#c43c26", vida: 1, podeMover: false, ehAzeite: true }
};

const DIFICULDADES = [
  { label: "1. DE QUEBRADA",    mult: 0.5, bonusJogadas: 2,  corBotao: "#00bfff", temaBg: "rgb(179, 204, 255)" },
  { label: "2. CASTELANO",      mult: 0.7, bonusJogadas: 1,  corBotao: "#32cd32", temaBg: "rgb(179, 255, 179)" },
  { label: "3. BATENO CERTO",   mult: 1.0, bonusJogadas: 0,  corBotao: "#ffd700", temaBg: "rgb(255, 255, 179)" },
  { label: "4. BARRIL DOBRADO", mult: 1.5, bonusJogadas: -1, corBotao: "#ffa500", temaBg: "rgb(255, 204, 153)" },
  { label: "5. VENO BICHO",     mult: 2.0, bonusJogadas: -2, corBotao: "#ff4500", temaBg: "rgb(255, 179, 179)" }
];

const IGNORAR_NA_BUSCA = ["quiabo", "pimenta", "coco", "acaraje", "abara", "bolinho", "azeite"];
const BOTOES_POR_PAGINA = 20;
const SAVE_KEY = "tabuleirinho_web_save_v1";

// --- ESTADO GLOBAL ---
const globalState = {
  dificuldadeSelecionada: 2,
  progressos: [1, 1, 1, 1, 1],
  faseParaCarregar: 1,
  somLigado: true,
  fasesDinamicas: { ...FALLBACK_FASES_DATA }
};

let bgAudio = null;
let paginaFases = 0;

// --- ESTADO DA FASE ATIVA ---
let width = 5;
let height = 6;
let faseAtual = 1;
let jogadasRestantes = 20;
let pontuacao = 0;
let turnoMatouAzeite = false;
let ultimaFoiVitoria = false;
let tentativasEmbaralhar = 0;
let estadoJogo = "AGUARDANDO_INPUT"; // AGUARDANDO_INPUT | PROCESSANDO_ANIMACAO | FIM_DE_JOGO

let matriz = [];
let selecao1 = null;
let selecao2 = null;
let ultimoCliquePeca = null;
let tempoUltimoClique = 0;
let nextPecaUid = 1;

// --- ELEMENTOS DOM ---
const scenes = {
  menu: document.getElementById("sceneMenu"),
  fases: document.getElementById("sceneFases"),
  main: document.getElementById("sceneMain")
};

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// --- SAVE / ÁUDIO ---
function carregarSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    if (Array.isArray(data.progressos)) {
      for (let i = 0; i < Math.min(globalState.progressos.length, data.progressos.length); i++) {
        globalState.progressos[i] = Math.max(1, parseInt(data.progressos[i], 10) || 1);
      }
    }
    if (typeof data.dificuldade === "number") {
      globalState.dificuldadeSelecionada = Math.max(0, Math.min(DIFICULDADES.length - 1, Math.floor(data.dificuldade)));
    }
    if (typeof data.somLigado === "boolean") {
      globalState.somLigado = data.somLigado;
    }
  } catch (_) {}
}

function salvarSave() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      progressos: globalState.progressos,
      dificuldade: globalState.dificuldadeSelecionada,
      somLigado: globalState.somLigado
    }));
  } catch (_) {}
}

function initAudio() {
  if (bgAudio) return;
  bgAudio = new Audio("assets/som_fundo.mp3");
  bgAudio.loop = true;
  bgAudio.volume = 0.25;
}

function syncAudioPlayback() {
  initAudio();
  if (globalState.somLigado) {
    bgAudio.play().catch(() => {});
  } else {
    bgAudio.pause();
  }
  atualizarVisualSom();
}

function alternarSom() {
  globalState.somLigado = !globalState.somLigado;
  salvarSave();
  syncAudioPlayback();
}

function atualizarVisualSom() {
  const imgSom = document.getElementById("imgSom");
  const hudSom = document.getElementById("btnHudSom");
  if (imgSom) {
    imgSom.src = globalState.somLigado ? "assets/som.jpg" : "assets/som_mute.jpg";
    imgSom.alt = globalState.somLigado ? "Som ligado" : "Som desligado";
  }
  if (hudSom) {
    hudSom.textContent = globalState.somLigado ? "🔊" : "🔇";
  }
}

async function carregarFasesJson() {
  try {
    const resp = await fetch("data/fases_data.json", { cache: "no-store" });
    if (!resp.ok) return;
    const json = await resp.json();
    if (json && typeof json === "object") {
      globalState.fasesDinamicas = json;
    }
  } catch (_) {
    // Mantém FALLBACK_FASES_DATA
  }
}

// --- DADOS E FASES ---
function getFaseMaximaAtual() {
  return globalState.progressos[globalState.dificuldadeSelecionada] || 1;
}

function desbloquearProximaFase(faseJogada) {
  const faseNum = parseInt(faseJogada, 10) || 1;
  const idx = globalState.dificuldadeSelecionada;
  const maxAtual = globalState.progressos[idx] || 1;
  if (faseNum >= maxAtual) {
    globalState.progressos[idx] = faseNum + 1;
    salvarSave();
  }
}

function getPecasComunsFase(fase) {
  return Object.keys(PECAS).filter((id) => PECAS[id].tipo === "comum" && fase >= (PECAS[id].minLevel || 1));
}

function getObstaculosFase(fase) {
  return Object.keys(PECAS).filter((id) => PECAS[id].tipo === "obstaculo" && fase >= (PECAS[id].minLevel || 99));
}

function gerarFaseProcedural(fase) {
  const jogadasBase = 20;
  const metaPontos = 400 + 100 * fase;
  const obstaculos = [];
  const disponiveis = getObstaculosFase(fase);
  if (disponiveis.length > 0) {
    const qtd = Math.min(2 + Math.floor(fase / 5), 4);
    const tipos = Math.min(2, disponiveis.length);
    for (let k = 0; k < tipos; k++) {
      obstaculos.push({ id: disponiveis[(fase + k) % disponiveis.length], qtd });
    }
  }
  return {
    jogadas: jogadasBase,
    objetivos: [{ tipo: "pontos", qtd: metaPontos }],
    obstaculos
  };
}

function sincronizarSpawnObstaculo(config, idObstaculo, novaQuantidade) {
  const existente = config.obstaculos.find((o) => o.id === idObstaculo);
  if (existente) {
    existente.qtd = novaQuantidade;
  } else {
    config.obstaculos.push({ id: idObstaculo, qtd: novaQuantidade });
  }
}

function getConfigFase(fase) {
  const numFase = Math.max(1, parseInt(fase, 10) || 1);
  const chave = String(numFase);
  const base = globalState.fasesDinamicas[chave]
    ? JSON.parse(JSON.stringify(globalState.fasesDinamicas[chave]))
    : gerarFaseProcedural(numFase);

  base.jogadas = parseInt(base.jogadas, 10) || 15;
  if (!Array.isArray(base.obstaculos)) base.obstaculos = [];
  if (!Array.isArray(base.objetivos)) base.objetivos = [{ tipo: "pontos", qtd: 500 }];

  base.objetivos.forEach((obj) => {
    obj.qtd = parseInt(obj.qtd, 10) || 1;
  });
  base.obstaculos.forEach((obs) => {
    obs.qtd = parseInt(obs.qtd, 10) || 1;
  });

  const dif = DIFICULDADES[globalState.dificuldadeSelecionada] || DIFICULDADES[2];
  const multMeta = dif.mult;
  base.jogadas = Math.max(5, base.jogadas + dif.bonusJogadas);

  base.objetivos.forEach((obj) => {
    if (obj.tipo === "pontos") {
      obj.qtd = Math.max(100, Math.floor(obj.qtd * multMeta));
    } else if (obj.tipo === "coleta") {
      obj.qtd = Math.max(3, Math.floor(obj.qtd * multMeta));
    } else if (obj.tipo === "destruir") {
      const novaQtd = Math.max(1, Math.floor(obj.qtd * multMeta));
      obj.qtd = novaQtd;
      sincronizarSpawnObstaculo(base, obj.id, novaQtd);
    }
  });

  return base;
}

// --- NAVEGAÇÃO DE CENAS ---
function trocarCena(nome) {
  Object.values(scenes).forEach((el) => el?.classList.remove("active"));
  scenes[nome]?.classList.add("active");
  if (nome === "menu") atualizarBotaoDificuldade();
  if (nome === "fases") abrirSelecaoFases();
  if (nome === "main") {
    iniciarJogoFase(globalState.faseParaCarregar || 1);
  }
}

function atualizarBotaoDificuldade() {
  const dif = DIFICULDADES[globalState.dificuldadeSelecionada];
  const btn = document.getElementById("btnDificuldade");
  if (btn) {
    btn.textContent = dif.label;
    btn.style.setProperty("--theme-tint", dif.corBotao);
  }
}

// --- SELEÇÃO DE FASES ---
function abrirSelecaoFases() {
  const fasesBg = document.getElementById("fasesBg");
  const dif = DIFICULDADES[globalState.dificuldadeSelecionada];
  if (fasesBg) {
    document.documentElement.style.setProperty("--phase-tint", dif.temaBg);
  }
  const maxFase = getFaseMaximaAtual();
  paginaFases = maxFase > 0 ? Math.floor((maxFase - 1) / BOTOES_POR_PAGINA) : 0;
  renderizarGridFases();
}

function renderizarGridFases() {
  const gridEl = document.getElementById("gridFases");
  const labelPag = document.getElementById("labelPagina");
  const btnAnt = document.getElementById("btnAnterior");
  const btnProx = document.getElementById("btnProximo");
  if (!gridEl) return;

  gridEl.innerHTML = "";
  const maxDesbloqueada = getFaseMaximaAtual();
  const inicio = paginaFases * BOTOES_POR_PAGINA + 1;
  const fim = inicio + BOTOES_POR_PAGINA - 1;

  if (labelPag) labelPag.textContent = `${inicio} - ${fim}`;

  for (let i = inicio; i <= fim; i++) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "fase-btn";
    btn.textContent = String(i);
    if (i > maxDesbloqueada) {
      btn.disabled = true;
    } else {
      btn.disabled = false;
      btn.addEventListener("click", () => {
        globalState.faseParaCarregar = i;
        trocarCena("main");
      });
    }
    gridEl.appendChild(btn);
  }

  if (btnAnt) btnAnt.disabled = paginaFases === 0;
  if (btnProx) btnProx.disabled = maxDesbloqueada <= fim;
}

// --- MATRIZ E PEÇAS ---
let objetivosFase = [];
let progressoMissao = {};
let obstaculosFase = [];

function criarPecaObj(x, y, id, dir = { x: 0, y: 0 }, corHerdada = "") {
  const dados = PECAS[id] || PECAS.cocada;
  let tipo = dados.tipo;
  let podeMover = Boolean(dados.podeMover);
  let soEspecial = Boolean(dados.soEspecial);
  let ehAzeite = Boolean(dados.ehAzeite);
  let vida = dados.vida || 1;

  let corMatch = "neutro";
  if (corHerdada) {
    corMatch = corHerdada;
  } else if (tipo === "comum") {
    corMatch = id;
  } else if (id === "acaraje") {
    corMatch = "curinga";
  }

  return {
    uid: nextPecaUid++,
    x,
    y,
    id,
    tipo,
    corMatch,
    dir: { x: dir.x || 0, y: dir.y || 0 },
    podeMover,
    soEspecial,
    ehAzeite,
    vida,
    corFx: dados.corFx || "#ffffff",
    morrendo: false,
    el: null
  };
}

function dentroLimites(x, y) {
  return x >= 0 && x < width && y >= 0 && y < height;
}

function pegarPeca(x, y) {
  return dentroLimites(x, y) ? matriz[x][y] : null;
}

function definirPeca(x, y, peca) {
  if (!dentroLimites(x, y)) return;
  matriz[x][y] = peca;
  if (peca) {
    peca.x = x;
    peca.y = y;
  }
}

function limparPosicao(x, y) {
  if (dentroLimites(x, y)) {
    matriz[x][y] = null;
  }
}

function trocarPecasMatriz(x1, y1, x2, y2) {
  const p1 = pegarPeca(x1, y1);
  const p2 = pegarPeca(x2, y2);
  definirPeca(x1, y1, p2);
  definirPeca(x2, y2, p1);
}

function pegarTodasPecas() {
  const lista = [];
  for (let x = 0; x < width; x++) {
    for (let y = 0; y < height; y++) {
      if (matriz[x][y]) lista.push(matriz[x][y]);
    }
  }
  return lista;
}

function verificarMatchSimples(x, y, idPeca) {
  if (IGNORAR_NA_BUSCA.includes(idPeca)) return false;
  if (x > 1 && matriz[x - 1]?.[y]?.id === idPeca && matriz[x - 2]?.[y]?.id === idPeca) return true;
  if (y > 1 && matriz[x]?.[y - 1]?.id === idPeca && matriz[x]?.[y - 2]?.id === idPeca) return true;
  return false;
}

function buscarGrupos(isHorizontal) {
  const grupos = [];
  const loopExt = isHorizontal ? height : width;
  const loopInt = isHorizontal ? width : height;

  for (let a = 0; a < loopExt; a++) {
    let b = 0;
    while (b < loopInt) {
      const peca = isHorizontal ? matriz[b][a] : matriz[a][b];
      if (!peca || peca.morrendo || IGNORAR_NA_BUSCA.includes(peca.id)) {
        b++;
        continue;
      }
      const idAtual = peca.id;
      let count = 1;
      while (b + count < loopInt) {
        const prox = isHorizontal ? matriz[b + count][a] : matriz[a][b + count];
        if (prox && !prox.morrendo && prox.id === idAtual) {
          count++;
        } else {
          break;
        }
      }
      if (count >= 3) {
        const grupo = [];
        for (let k = 0; k < count; k++) {
          grupo.push(isHorizontal ? matriz[b + k][a] : matriz[a][b + k]);
        }
        grupos.push(grupo);
      }
      b += count;
    }
  }
  return grupos;
}

function analisarTabuleiro(foco1 = null, foco2 = null) {
  const gruposH = buscarGrupos(true);
  const gruposV = buscarGrupos(false);
  const paraDestruir = [];
  const paraCriar = [];
  const hUsados = new Set();
  const vUsados = new Set();

  const addDestruir = (p) => {
    if (p && !p.morrendo && !paraDestruir.includes(p)) paraDestruir.push(p);
  };

  const registrarEspecial = (grupo, id, dir, f1, f2, posFixa = null) => {
    let pos = posFixa || { x: grupo[0].x, y: grupo[0].y };
    if (!posFixa && (f1 || f2)) {
      const matchFoco = grupo.find((p) => p === f1 || p === f2);
      if (matchFoco) pos = { x: matchFoco.x, y: matchFoco.y };
    }
    const cor = id === "acaraje" ? "curinga" : grupo[0].corMatch;
    paraCriar.push({ pos, id, dir, cor });
    grupo.forEach((p) => {
      if (p.x !== pos.x || p.y !== pos.y) addDestruir(p);
    });
  };

  // 1. ACARAJÉ (5+)
  gruposH.forEach((g, idx) => {
    if (g.length >= 5) {
      registrarEspecial(g, "acaraje", { x: 0, y: 0 }, foco1, foco2);
      hUsados.add(idx);
    }
  });
  gruposV.forEach((g, idx) => {
    if (g.length >= 5) {
      registrarEspecial(g, "acaraje", { x: 0, y: 0 }, foco1, foco2);
      vUsados.add(idx);
    }
  });

  // 2. ABARÁ (L / T)
  for (let h = 0; h < gruposH.length; h++) {
    if (hUsados.has(h)) continue;
    for (let v = 0; v < gruposV.length; v++) {
      if (vUsados.has(v)) continue;
      const inter = gruposH[h].find((p) => gruposV[v].includes(p));
      if (inter) {
        const uniao = [...gruposH[h]];
        gruposV[v].forEach((p) => {
          if (!uniao.includes(p)) uniao.push(p);
        });
        registrarEspecial(uniao, "abara", { x: 0, y: 0 }, foco1, foco2, { x: inter.x, y: inter.y });
        hUsados.add(h);
        vUsados.add(v);
        break;
      }
    }
  }

  // 3. BOLINHO (4) E SIMPLES (3)
  gruposH.forEach((g, idx) => {
    if (hUsados.has(idx)) return;
    if (g.length === 4) {
      registrarEspecial(g, "bolinho", { x: 0, y: 1 }, foco1, foco2);
    } else {
      g.forEach(addDestruir);
    }
  });
  gruposV.forEach((g, idx) => {
    if (vUsados.has(idx)) return;
    if (g.length === 4) {
      registrarEspecial(g, "bolinho", { x: 1, y: 0 }, foco1, foco2);
    } else {
      g.forEach(addDestruir);
    }
  });

  return { destruir: paraDestruir, criar: paraCriar };
}

// --- RENDERIZAÇÃO DO TABULEIRO ---
function calcularTamanhoCelula() {
  const stage = document.querySelector(".board-stage");
  const availW = stage ? Math.max(240, stage.clientWidth - 36) : 340;
  const availH = stage ? Math.max(260, stage.clientHeight - 36) : 420;
  const gap = 4;
  const byW = Math.floor((availW - gap * (width - 1)) / width);
  const byH = Math.floor((availH - gap * (height - 1)) / height);
  return Math.max(32, Math.min(72, byW, byH));
}

function construirEstruturaGridVisual() {
  const boardGrid = document.getElementById("boardGrid");
  if (!boardGrid) return;

  const cellSize = calcularTamanhoCelula();
  document.documentElement.style.setProperty("--cell-size", `${cellSize}px`);
  boardGrid.style.gridTemplateColumns = `repeat(${width}, ${cellSize}px)`;
  boardGrid.style.gridTemplateRows = `repeat(${height}, ${cellSize}px)`;
  boardGrid.innerHTML = "";

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const slot = document.createElement("div");
      slot.className = "cell-slot";
      slot.dataset.x = String(x);
      slot.dataset.y = String(y);
      boardGrid.appendChild(slot);
    }
  }
}

function getSlotEl(x, y) {
  return document.querySelector(`.cell-slot[data-x="${x}"][data-y="${y}"]`);
}

function criarElementoPeca(peca) {
  const el = document.createElement("div");
  el.className = "peca";
  el.dataset.uid = String(peca.uid);

  const img = document.createElement("img");
  img.src = (PECAS[peca.id] || PECAS.cocada).texture;
  img.alt = peca.id;
  el.appendChild(img);

  if (peca.tipo === "obstaculo" && peca.vida > 1) {
    const hp = document.createElement("span");
    hp.className = "hp-badge";
    hp.textContent = String(peca.vida);
    el.appendChild(hp);
  }

  el.addEventListener("click", () => onInputPeca(peca));
  peca.el = el;
  sincronizarVisualPeca(peca);
  return el;
}

function sincronizarVisualPeca(peca) {
  if (!peca || !peca.el) return;
  peca.el.classList.toggle("selected", selecao1 === peca);
  peca.el.classList.toggle("special-bolinho", peca.id === "bolinho");
  peca.el.classList.toggle("special-abara", peca.id === "abara");
  peca.el.classList.toggle("special-acaraje", peca.id === "acaraje");
  peca.el.classList.toggle("dir-vertical", peca.id === "bolinho" && peca.dir && peca.dir.y !== 0);

  const badge = peca.el.querySelector(".hp-badge");
  if (peca.tipo === "obstaculo" && peca.vida > 1) {
    if (badge) badge.textContent = String(peca.vida);
  } else if (badge) {
    badge.remove();
  }
}

function renderizarMatrizNaGrade() {
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const slot = getSlotEl(x, y);
      if (!slot) continue;
      slot.innerHTML = "";
      const peca = matriz[x][y];
      if (peca) {
        if (!peca.el) criarElementoPeca(peca);
        sincronizarVisualPeca(peca);
        slot.appendChild(peca.el);
      }
    }
  }
}

function spawnParticulas(x, y, cor) {
  const fxLayer = document.getElementById("fxLayer");
  const slot = getSlotEl(x, y);
  const painel = document.getElementById("painelTabuleiro");
  if (!fxLayer || !slot || !painel) return;

  const sRect = slot.getBoundingClientRect();
  const pRect = painel.getBoundingClientRect();
  const cx = sRect.left - pRect.left + sRect.width / 2;
  const cy = sRect.top - pRect.top + sRect.height / 2;

  for (let i = 0; i < 6; i++) {
    const dot = document.createElement("span");
    dot.className = "fx-particle";
    const angle = (Math.PI * 2 * i) / 6 + (Math.random() - 0.5) * 0.4;
    const dist = 24 + Math.random() * 24;
    dot.style.left = `${cx}px`;
    dot.style.top = `${cy}px`;
    dot.style.background = cor;
    dot.style.setProperty("--dx", `${Math.cos(angle) * dist}px`);
    dot.style.setProperty("--dy", `${Math.sin(angle) * dist}px`);
    fxLayer.appendChild(dot);
    setTimeout(() => dot.remove(), 480);
  }
}

// --- INICIALIZAÇÃO DA FASE ---
function iniciarJogoFase(fase) {
  faseAtual = fase;
  const config = getConfigFase(fase);

  if (faseAtual <= 5) {
    width = 5;
    height = 6;
  } else if (faseAtual <= 10) {
    width = 6;
    height = 8;
  } else {
    width = 7;
    height = 9;
  }

  jogadasRestantes = config.jogadas;
  pontuacao = 0;
  turnoMatouAzeite = false;
  ultimaFoiVitoria = false;
  tentativasEmbaralhar = 0;
  estadoJogo = "AGUARDANDO_INPUT";
  selecao1 = null;
  selecao2 = null;
  ultimoCliquePeca = null;

  objetivosFase = config.objetivos;
  obstaculosFase = config.obstaculos;
  progressoMissao = { pontos: 0 };
  objetivosFase.forEach((obj) => {
    if (obj.tipo === "coleta" || obj.tipo === "destruir") {
      progressoMissao[obj.id] = 0;
    }
  });

  document.getElementById("painelFimJogo")?.classList.add("hidden");
  construirEstruturaGridVisual();
  preencherTabuleiroInicial();
  renderizarMatrizNaGrade();
  atualizarUi();
}

function preencherTabuleiroInicial() {
  matriz = Array.from({ length: width }, () => Array(height).fill(null));

  obstaculosFase.forEach((obs) => {
    let colocados = 0;
    let tentativas = 0;
    while (colocados < obs.qtd && tentativas < 200) {
      tentativas++;
      const x = Math.floor(Math.random() * width);
      const y = Math.floor(Math.random() * height);
      if (!pegarPeca(x, y)) {
        definirPeca(x, y, criarPecaObj(x, y, obs.id));
        colocados++;
      }
    }
  });

  const comuns = getPecasComunsFase(faseAtual);
  for (let x = 0; x < width; x++) {
    for (let y = 0; y < height; y++) {
      if (!pegarPeca(x, y)) {
        let escolhido = comuns[0];
        let tentativas = 0;
        while (tentativas < 100) {
          escolhido = comuns[Math.floor(Math.random() * comuns.length)];
          tentativas++;
          if (!verificarMatchSimples(x, y, escolhido)) break;
        }
        definirPeca(x, y, criarPecaObj(x, y, escolhido));
      }
    }
  }
}

function limparSelecao() {
  const prev = selecao1;
  selecao1 = null;
  selecao2 = null;
  if (prev) sincronizarVisualPeca(prev);
}

// --- INPUT E TROCA ---
function onInputPeca(peca) {
  if (estadoJogo !== "AGUARDANDO_INPUT" || !peca || peca.morrendo) return;

  const agora = performance.now();
  if (ultimoCliquePeca === peca && agora - tempoUltimoClique < 500) {
    if (["acaraje", "abara", "bolinho"].includes(peca.id)) {
      turnoMatouAzeite = false;
      ativarEspecialManual(peca);
      return;
    }
  }
  ultimoCliquePeca = peca;
  tempoUltimoClique = agora;

  if (!selecao1) {
    turnoMatouAzeite = false;
    if (!peca.podeMover) return;
    selecao1 = peca;
    sincronizarVisualPeca(peca);
    return;
  }

  const anterior = selecao1;
  if (peca === anterior || !peca.podeMover) {
    limparSelecao();
    return;
  }

  const dist = Math.abs(anterior.x - peca.x) + Math.abs(anterior.y - peca.y);
  if (dist === 1) {
    selecao2 = peca;
    sincronizarVisualPeca(anterior);
    executarTroca();
  } else {
    limparSelecao();
    selecao1 = peca;
    sincronizarVisualPeca(peca);
  }
}

async function executarTroca() {
  estadoJogo = "PROCESSANDO_ANIMACAO";
  const p1 = selecao1;
  const p2 = selecao2;
  const x1 = p1.x;
  const y1 = p1.y;
  const x2 = p2.x;
  const y2 = p2.y;

  trocarPecasMatriz(x1, y1, x2, y2);
  renderizarMatrizNaGrade();
  await delay(180);

  let comboRealizado = false;
  const id1 = p1.id;
  const id2 = p2.id;

  if (p1.tipo === "especial" && p2.tipo === "especial") {
    comboRealizado = true;
    if (id1 === "acaraje" && id2 === "acaraje") {
      marcarCombo(p1, p2);
      await ativarBigBang();
      removerPecasCombo(p1, p2);
    } else if (id1 === "acaraje" || id2 === "acaraje") {
      const especial = id1 === "acaraje" ? p2 : p1;
      const idModelo = especial.id;
      const corModelo = especial.corMatch;
      await ativarAcarajeTransformador(p1, p2, idModelo, corModelo);
    } else if (id1 === "abara" && id2 === "abara") {
      marcarCombo(p1, p2);
      ativarAreaGigante(p1);
      removerPecasCombo(p1, p2);
    } else if (id1 === "bolinho" && id2 === "bolinho") {
      marcarCombo(p1, p2);
      ativarCruz(p1);
      removerPecasCombo(p1, p2);
    } else if ((id1 === "bolinho" && id2 === "abara") || (id2 === "bolinho" && id1 === "abara")) {
      marcarCombo(p1, p2);
      ativarSuperCruz(p1);
      removerPecasCombo(p1, p2);
    }
  } else if ((id1 === "acaraje" && p2.tipo === "comum") || (id2 === "acaraje" && p1.tipo === "comum")) {
    comboRealizado = true;
    const acaraj = id1 === "acaraje" ? p1 : p2;
    const comum = id1 === "acaraje" ? p2 : p1;
    ativarAcaraje(acaraj, comum.corMatch);
    removerPecasCombo(acaraj);
  }

  if (comboRealizado) {
    jogadasRestantes -= 1;
    limparSelecao();
    renderizarMatrizNaGrade();
    atualizarUi();
    await delay(260);
    await aplicarGravidade();
    await reabastecer();
    resolverConsequenciasLoop();
    return;
  }

  const analise = analisarTabuleiro(p1, p2);
  const listaDestruir = analise.destruir;
  const listaCriar = analise.criar;

  if (["bolinho", "abara"].includes(p1.id) && !listaDestruir.includes(p1)) listaDestruir.push(p1);
  if (["bolinho", "abara"].includes(p2.id) && !listaDestruir.includes(p2)) listaDestruir.push(p2);

  if (listaDestruir.length > 0 || listaCriar.length > 0) {
    jogadasRestantes -= 1;
    limparSelecao();
    atualizarUi();
    resolverConsequenciasComDados(listaDestruir, listaCriar);
  } else {
    await delay(200);
    trocarPecasMatriz(p1.x, p1.y, p2.x, p2.y);
    limparSelecao();
    renderizarMatrizNaGrade();
    estadoJogo = "AGUARDANDO_INPUT";
  }
}

// --- RESOLUÇÃO E CASCATA ---
async function resolverConsequenciasComDados(destruir, criar) {
  estadoJogo = "PROCESSANDO_ANIMACAO";
  aplicarDanoEmVolta(destruir, false);
  destruirLista(destruir, false);

  criar.forEach((item) => {
    const velha = pegarPeca(item.pos.x, item.pos.y);
    if (velha) {
      velha.morrendo = true;
      limparPosicao(item.pos.x, item.pos.y);
    }
    const nova = criarPecaObj(item.pos.x, item.pos.y, item.id, item.dir, item.cor);
    definirPeca(item.pos.x, item.pos.y, nova);
  });

  renderizarMatrizNaGrade();
  await delay(220);
  await aplicarGravidade();
  await reabastecer();
  resolverConsequenciasLoop();
}

async function resolverConsequenciasLoop() {
  const analise = analisarTabuleiro();
  if (analise.destruir.length > 0) {
    resolverConsequenciasComDados(analise.destruir, analise.criar);
    return;
  }

  if (!turnoMatouAzeite && processarExpansaoAzeite()) {
    renderizarMatrizNaGrade();
    await delay(280);
  }

  atualizarUi();

  if (verificarCondicaoVitoria()) return;

  if (!existemJogadasPossiveis()) {
    if (tentativasEmbaralhar >= 10) {
      gameOver(false);
      return;
    }
    tentativasEmbaralhar += 1;
    await delay(900);
    await embaralharTabuleiro();
  } else {
    tentativasEmbaralhar = 0;
    estadoJogo = "AGUARDANDO_INPUT";
  }
}

function tomarDanoPeca(peca, ehEspecial = false) {
  if (peca.soEspecial && !ehEspecial) return false;
  peca.vida -= 1;
  if (peca.el) {
    peca.el.classList.add("hit-flash");
    setTimeout(() => peca.el?.classList.remove("hit-flash"), 140);
  }
  sincronizarVisualPeca(peca);
  return peca.vida <= 0;
}

function destruirLista(listaPecas, ehEspecial = false) {
  listaPecas.forEach((p) => {
    if (!p || p.morrendo) return;
    if (p.id === "azeite") turnoMatouAzeite = true;

    const morreu = tomarDanoPeca(p, ehEspecial);
    if (morreu) {
      p.morrendo = true;
      if (pegarPeca(p.x, p.y) === p) limparPosicao(p.x, p.y);
      if (Object.prototype.hasOwnProperty.call(progressoMissao, p.id)) {
        progressoMissao[p.id] += 1;
      }
      spawnParticulas(p.x, p.y, p.corFx);
      if (p.el) {
        p.el.classList.add("dying");
        const refEl = p.el;
        setTimeout(() => refEl.remove(), 220);
      }
      pontuacao += 10;

      if (p.id === "bolinho") ativarBolinho(p);
      else if (p.id === "acaraje") ativarAcaraje(p);
      else if (p.id === "abara") ativarAbara(p);
    }
  });

  progressoMissao.pontos = pontuacao;
  atualizarUi();
}

// --- PODERES E COMBOS ---
function ativarBolinho(p) {
  const alvos = [];
  if (p.dir && p.dir.y !== 0) {
    for (let y = 0; y < height; y++) {
      const alvo = pegarPeca(p.x, y);
      if (alvo && !alvo.morrendo) alvos.push(alvo);
    }
  } else {
    for (let x = 0; x < width; x++) {
      const alvo = pegarPeca(x, p.y);
      if (alvo && !alvo.morrendo) alvos.push(alvo);
    }
  }
  if (alvos.length > 0) destruirLista(alvos, true);
}

function ativarAbara(p) {
  const alvos = [];
  for (let x = p.x - 1; x <= p.x + 1; x++) {
    for (let y = p.y - 1; y <= p.y + 1; y++) {
      const alvo = pegarPeca(x, y);
      if (alvo && alvo !== p && !alvo.morrendo) alvos.push(alvo);
    }
  }
  if (alvos.length > 0) destruirLista(alvos, true);
}

function ativarAcaraje(origem, corAlvo = null) {
  let alvoCor = corAlvo;
  if (!alvoCor) {
    const coresPresentes = [];
    pegarTodasPecas().forEach((peca) => {
      if (peca.tipo === "comum" && !coresPresentes.includes(peca.corMatch)) {
        coresPresentes.push(peca.corMatch);
      }
    });
    if (coresPresentes.length === 0) return;
    alvoCor = coresPresentes[Math.floor(Math.random() * coresPresentes.length)];
  }
  const alvos = pegarTodasPecas().filter(
    (peca) => peca !== origem && !peca.morrendo && peca.tipo === "comum" && peca.corMatch === alvoCor
  );
  if (alvos.length > 0) destruirLista(alvos, true);
}

function marcarCombo(p1, p2) {
  if (p1) p1.morrendo = true;
  if (p2) p2.morrendo = true;
}

function removerPecasCombo(p1, p2 = null) {
  [p1, p2].forEach((p) => {
    if (!p) return;
    p.morrendo = true;
    if (pegarPeca(p.x, p.y) === p) limparPosicao(p.x, p.y);
    if (p.el) p.el.remove();
  });
}

async function ativarBigBang() {
  const todos = pegarTodasPecas().filter((p) => !p.morrendo);
  destruirLista(todos, true);
}

async function ativarAcarajeTransformador(p1, p2, idModelo, corModelo) {
  let corAlvo = corModelo;
  if (!corAlvo || corAlvo === "neutro" || corAlvo === "curinga") {
    const cores = ["cocada", "amendoim", "coentro", "camarao"];
    corAlvo = cores[Math.floor(Math.random() * cores.length)];
  }
  removerPecasCombo(p1, p2);

  const alvos = pegarTodasPecas().filter((p) => !p.morrendo && p.tipo === "comum" && p.corMatch === corAlvo);
  const listaFinal = [];

  alvos.forEach((p) => {
    const dir = idModelo === "bolinho"
      ? (Math.random() > 0.5 ? { x: 1, y: 0 } : { x: 0, y: 1 })
      : { x: 0, y: 0 };
    const transformada = criarPecaObj(p.x, p.y, idModelo, dir, p.corMatch);
    definirPeca(p.x, p.y, transformada);
    listaFinal.push(transformada);
  });

  renderizarMatrizNaGrade();
  await delay(650);
  destruirLista(listaFinal, true);
}

function ativarAreaGigante(pos) {
  const alvos = [];
  for (let x = pos.x - 2; x <= pos.x + 2; x++) {
    for (let y = pos.y - 2; y <= pos.y + 2; y++) {
      const p = pegarPeca(x, y);
      if (p && !p.morrendo) alvos.push(p);
    }
  }
  destruirLista(alvos, true);
}

function ativarCruz(pos) {
  const alvos = [];
  for (let x = 0; x < width; x++) {
    const p = pegarPeca(x, pos.y);
    if (p && !p.morrendo) alvos.push(p);
  }
  for (let y = 0; y < height; y++) {
    const p = pegarPeca(pos.x, y);
    if (p && !p.morrendo && !alvos.includes(p)) alvos.push(p);
  }
  destruirLista(alvos, true);
}

function ativarSuperCruz(pos) {
  const alvos = [];
  for (let x = pos.x - 1; x <= pos.x + 1; x++) {
    if (x >= 0 && x < width) {
      for (let y = 0; y < height; y++) {
        const p = pegarPeca(x, y);
        if (p && !p.morrendo && !alvos.includes(p)) alvos.push(p);
      }
    }
  }
  for (let y = pos.y - 1; y <= pos.y + 1; y++) {
    if (y >= 0 && y < height) {
      for (let x = 0; x < width; x++) {
        const p = pegarPeca(x, y);
        if (p && !p.morrendo && !alvos.includes(p)) alvos.push(p);
      }
    }
  }
  destruirLista(alvos, true);
}

async function ativarEspecialManual(peca) {
  estadoJogo = "PROCESSANDO_ANIMACAO";
  limparSelecao();
  jogadasRestantes -= 1;
  destruirLista([peca], true);
  atualizarUi();
  await delay(240);
  await aplicarGravidade();
  await reabastecer();
  resolverConsequenciasLoop();
}

// --- GRAVIDADE, REABASTECIMENTO, OBSTÁCULOS E EMBARALHAR ---
async function aplicarGravidade() {
  for (let x = 0; x < width; x++) {
    for (let y = height - 1; y >= 0; y--) {
      if (!pegarPeca(x, y)) {
        for (let k = y - 1; k >= 0; k--) {
          const pecaAcima = pegarPeca(x, k);
          if (pecaAcima && !pecaAcima.morrendo) {
            limparPosicao(x, k);
            definirPeca(x, y, pecaAcima);
            break;
          }
        }
      }
    }
  }
  renderizarMatrizNaGrade();
  await delay(160);
}

async function reabastecer() {
  const comuns = getPecasComunsFase(faseAtual);
  for (let x = 0; x < width; x++) {
    for (let y = 0; y < height; y++) {
      if (!pegarPeca(x, y)) {
        const id = comuns[Math.floor(Math.random() * comuns.length)];
        definirPeca(x, y, criarPecaObj(x, y, id));
      }
    }
  }
  renderizarMatrizNaGrade();
  await delay(160);
}

function aplicarDanoEmVolta(listaDestruidas, ehPoderEspecial = false) {
  const mortos = [];
  const dirs = [
    { x: 0, y: 1 },
    { x: 0, y: -1 },
    { x: 1, y: 0 },
    { x: -1, y: 0 }
  ];

  listaDestruidas.forEach((peca) => {
    if (!peca) return;
    dirs.forEach((d) => {
      const nx = peca.x + d.x;
      const ny = peca.y + d.y;
      const vizinho = pegarPeca(nx, ny);
      if (vizinho && !vizinho.morrendo && vizinho.tipo === "obstaculo") {
        const morreu = tomarDanoPeca(vizinho, ehPoderEspecial);
        if (vizinho.id === "azeite") turnoMatouAzeite = true;
        if (morreu && !mortos.includes(vizinho)) mortos.push(vizinho);
      }
    });
  });

  if (mortos.length > 0) {
    destruirLista(mortos, true);
    return true;
  }
  return false;
}

function processarExpansaoAzeite() {
  const azeites = pegarTodasPecas().filter((p) => !p.morrendo && p.id === "azeite");
  if (azeites.length === 0) return false;

  const dirs = [
    { x: 0, y: 1 },
    { x: 0, y: -1 },
    { x: 1, y: 0 },
    { x: -1, y: 0 }
  ];

  for (const azeite of azeites) {
    const embaralhados = [...dirs].sort(() => Math.random() - 0.5);
    for (const d of embaralhados) {
      const nx = azeite.x + d.x;
      const ny = azeite.y + d.y;
      const vitima = pegarPeca(nx, ny);
      if (vitima && !vitima.morrendo && vitima.tipo === "comum") {
        vitima.morrendo = true;
        definirPeca(nx, ny, criarPecaObj(nx, ny, "azeite"));
        return true;
      }
    }
  }
  return false;
}

function verificarMatchCompleto(x, y, id) {
  if (IGNORAR_NA_BUSCA.includes(id)) return false;
  const getId = (cx, cy) => matriz[cx]?.[cy]?.id || "";

  if (x >= 2 && getId(x - 1, y) === id && getId(x - 2, y) === id) return true;
  if (x <= width - 3 && getId(x + 1, y) === id && getId(x + 2, y) === id) return true;
  if (x >= 1 && x <= width - 2 && getId(x - 1, y) === id && getId(x + 1, y) === id) return true;

  if (y >= 2 && getId(x, y - 1) === id && getId(x, y - 2) === id) return true;
  if (y <= height - 3 && getId(x, y + 1) === id && getId(x, y + 2) === id) return true;
  if (y >= 1 && y <= height - 2 && getId(x, y - 1) === id && getId(x, y + 1) === id) return true;

  return false;
}

function simularTroca(x1, y1, x2, y2) {
  const p1 = pegarPeca(x1, y1);
  const p2 = pegarPeca(x2, y2);
  if (!p1 || !p2 || !p1.podeMover || !p2.podeMover) return false;
  if (p1.tipo === "especial" && p2.tipo === "especial") return true;
  if ((p1.id === "acaraje" && p2.tipo === "comum") || (p2.id === "acaraje" && p1.tipo === "comum")) return true;
  if (["bolinho", "abara"].includes(p1.id) || ["bolinho", "abara"].includes(p2.id)) return true;

  trocarPecasMatriz(x1, y1, x2, y2);
  const m1 = verificarMatchCompleto(x2, y2, p1.id);
  const m2 = verificarMatchCompleto(x1, y1, p2.id);
  trocarPecasMatriz(x1, y1, x2, y2);
  return m1 || m2;
}

function existemJogadasPossiveis() {
  for (let x = 0; x < width - 1; x++) {
    for (let y = 0; y < height; y++) {
      if (simularTroca(x, y, x + 1, y)) return true;
    }
  }
  for (let x = 0; x < width; x++) {
    for (let y = 0; y < height - 1; y++) {
      if (simularTroca(x, y, x, y + 1)) return true;
    }
  }
  return false;
}

async function embaralharTabuleiro() {
  estadoJogo = "PROCESSANDO_ANIMACAO";
  const comuns = [];
  const coords = [];

  for (let x = 0; x < width; x++) {
    for (let y = 0; y < height; y++) {
      const p = pegarPeca(x, y);
      if (p && !p.morrendo && p.podeMover && p.tipo === "comum") {
        comuns.push(p);
        coords.push({ x, y });
      }
    }
  }

  if (comuns.length < 3) {
    gameOver(false);
    return;
  }

  comuns.sort(() => Math.random() - 0.5);
  comuns.forEach((peca, idx) => {
    definirPeca(coords[idx].x, coords[idx].y, peca);
  });

  renderizarMatrizNaGrade();
  await delay(350);
  resolverConsequenciasLoop();
}

// --- HUD E VITÓRIA / DERROTA ---
function atualizarUi() {
  const elFase = document.getElementById("labelFase");
  const elJogadas = document.getElementById("labelJogadas");
  const elObj = document.getElementById("labelObjetivo");

  if (elFase) elFase.textContent = `FASE: ${String(faseAtual).padStart(2, "0")}`;
  if (elJogadas) elJogadas.textContent = `JOGADAS: ${jogadasRestantes}`;

  let textoMissao = "";
  objetivosFase.forEach((obj) => {
    if (obj.tipo === "pontos") {
      textoMissao += `Pontos: ${progressoMissao.pontos || 0}/${obj.qtd}\n`;
    } else if (obj.tipo === "coleta" || obj.tipo === "destruir") {
      const nome = obj.id.charAt(0).toUpperCase() + obj.id.slice(1);
      const atual = progressoMissao[obj.id] || 0;
      const check = atual >= obj.qtd ? " (OK)" : "";
      textoMissao += `${nome}: ${atual}/${obj.qtd}${check}\n`;
    }
  });

  if (elObj) elObj.textContent = textoMissao.trim() || "Objetivo: 500";

  const painelFim = document.getElementById("painelFimJogo");
  const msgFim = document.getElementById("labelFimMensagem");
  if (painelFim && !painelFim.classList.contains("hidden") && msgFim) {
    msgFim.textContent = textoMissao.trim();
  }
}

function verificarCondicaoVitoria() {
  let vitoria = true;
  for (const obj of objetivosFase) {
    if (obj.tipo === "pontos") {
      if ((progressoMissao.pontos || 0) < obj.qtd) vitoria = false;
    } else if (obj.tipo === "coleta" || obj.tipo === "destruir") {
      if ((progressoMissao[obj.id] || 0) < obj.qtd) vitoria = false;
    }
  }

  if (vitoria) {
    gameOver(true);
    return true;
  }
  if (jogadasRestantes <= 0) {
    gameOver(false);
    return true;
  }
  return false;
}

function gameOver(vitoria) {
  estadoJogo = "FIM_DE_JOGO";
  ultimaFoiVitoria = vitoria;

  const painel = document.getElementById("painelFimJogo");
  const titulo = document.getElementById("labelFimTitulo");
  const msg = document.getElementById("labelFimMensagem");
  const btnAcao = document.getElementById("btnFimAcao");

  if (!painel) return;
  painel.classList.remove("hidden");

  if (vitoria) {
    titulo.textContent = "Oxe, vc ganhou!\nTá ligado não?";
    titulo.className = "end-title win";
    msg.textContent = `Pontuação: ${pontuacao}`;
    btnAcao.textContent = "Próxima Fase";
    desbloquearProximaFase(faseAtual);
  } else {
    titulo.textContent = "BARRIL...\nPERDEU, PAI!";
    titulo.className = "end-title lose";
    msg.textContent = "Foi quase, cabeça!";
    btnAcao.textContent = "Tentar Novamente";
  }
}

// --- EVENTOS ---
function bindEvents() {
  document.getElementById("btnJogar")?.addEventListener("click", () => {
    globalState.faseParaCarregar = getFaseMaximaAtual();
    trocarCena("main");
  });

  document.getElementById("btnFases")?.addEventListener("click", () => {
    trocarCena("fases");
  });

  document.getElementById("btnDificuldade")?.addEventListener("click", () => {
    globalState.dificuldadeSelecionada = (globalState.dificuldadeSelecionada + 1) % DIFICULDADES.length;
    salvarSave();
    atualizarBotaoDificuldade();
  });

  document.getElementById("btnSair")?.addEventListener("click", () => {
    window.location.href = "../index.html";
  });

  document.getElementById("btnSom")?.addEventListener("click", alternarSom);
  document.getElementById("btnHudSom")?.addEventListener("click", alternarSom);

  document.getElementById("btnVoltarMenu")?.addEventListener("click", () => trocarCena("menu"));
  document.getElementById("btnHudMenu")?.addEventListener("click", () => trocarCena("menu"));
  document.getElementById("btnFimMenu")?.addEventListener("click", () => trocarCena("menu"));

  document.getElementById("btnAnterior")?.addEventListener("click", () => {
    if (paginaFases > 0) {
      paginaFases -= 1;
      renderizarGridFases();
    }
  });

  document.getElementById("btnProximo")?.addEventListener("click", () => {
    paginaFases += 1;
    renderizarGridFases();
  });

  document.getElementById("btnFimAcao")?.addEventListener("click", () => {
    if (ultimaFoiVitoria) {
      globalState.faseParaCarregar = faseAtual + 1;
      desbloquearProximaFase(faseAtual);
    } else {
      globalState.faseParaCarregar = faseAtual;
    }
    iniciarJogoFase(globalState.faseParaCarregar);
  });

  window.addEventListener("resize", () => {
    if (scenes.main?.classList.contains("active")) {
      construirEstruturaGridVisual();
      renderizarMatrizNaGrade();
    }
  });
}

(async function bootstrap() {
  carregarSave();
  await carregarFasesJson();
  bindEvents();
  atualizarBotaoDificuldade();
  atualizarVisualSom();
})();
