(() => {
  // src/versao.js
  var VERSAO = "2.7.0";
  var DATA_VERSAO = "2026-12-30";
  var COPYRIGHT = `\xA9 ${DATA_VERSAO.slice(0, 4)} Lu\xEDs Santos Pinheiro \xB7 vers\xE3o ${VERSAO} \xB7 desenvolvido com Claude Code`;

  // src/datas.js
  var MESES = ["janeiro", "fevereiro", "mar\xE7o", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  var DIAS_SEMANA = ["domingo", "segunda-feira", "ter\xE7a-feira", "quarta-feira", "quinta-feira", "sexta-feira", "s\xE1bado"];
  var DIAS_ABREV = ["dom.", "seg.", "ter.", "qua.", "qui.", "sex.", "s\xE1b."];
  var INICIAIS = ["S", "T", "Q", "Q", "S", "S", "D"];
  var MAX_DIAS_PERIODO = 5 * 366;
  var pad = (n) => String(n).padStart(2, "0");
  var iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  var deIso = (s) => {
    const [y, m, d] = s.split("-").map(Number);
    return new Date(y, m - 1, d);
  };
  var hojeIso = () => iso(/* @__PURE__ */ new Date());
  var somaDias = (s, n) => {
    const d = deIso(s);
    d.setDate(d.getDate() + n);
    return iso(d);
  };
  var fmtCurta = (s) => {
    const [y, m, d] = s.split("-");
    return `${d}/${m}/${y}`;
  };
  var fmtLonga = (s) => {
    const d = deIso(s);
    return `${DIAS_SEMANA[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]} de ${d.getFullYear()}`;
  };
  var diaSemana = (s) => DIAS_SEMANA[deIso(s).getDay()];
  var diaAbrev = (s) => DIAS_ABREV[deIso(s).getDay()];
  var nomeMes = (ano, mes) => `${MESES[mes]} de ${ano}`;
  var ultimoDiaMes = (ano, mes) => new Date(ano, mes + 1, 0).getDate();
  var maiusc = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  var utcMs = (s) => {
    const [y, m, d] = s.split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  };
  var periodoValido = (f) => (utcMs(f.ate) - utcMs(f.de)) / 864e5 < MAX_DIAS_PERIODO;
  var inicioSemana = (s) => somaDias(s, -((deIso(s).getDay() + 6) % 7));
  function semanaIso(s) {
    const qui = deIso(somaDias(inicioSemana(s), 3));
    const ano = qui.getFullYear();
    const n = Math.round((qui - new Date(ano, 0, 1)) / 864e5) / 7;
    return { ano, n: Math.floor(n) + 1 };
  }
  function rotuloSemana(s) {
    const de = inicioSemana(s), ate = somaDias(de, 6);
    const d1 = deIso(de), d2 = deIso(ate);
    const intervalo = d1.getMonth() === d2.getMonth() ? `${d1.getDate()} a ${d2.getDate()} de ${MESES[d2.getMonth()]} de ${d2.getFullYear()}` : d1.getFullYear() === d2.getFullYear() ? `${d1.getDate()} de ${MESES[d1.getMonth()]} a ${d2.getDate()} de ${MESES[d2.getMonth()]} de ${d2.getFullYear()}` : `${d1.getDate()} de ${MESES[d1.getMonth()]} de ${d1.getFullYear()} a ${d2.getDate()} de ${MESES[d2.getMonth()]} de ${d2.getFullYear()}`;
    const w = semanaIso(s);
    return { de, ate, titulo: `Semana ${w.n} de ${w.ano}`, intervalo };
  }
  function lerDataTexto(t) {
    t = (t || "").trim();
    let y, m, d;
    let r = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (r) {
      [y, m, d] = [+r[1], +r[2], +r[3]];
    } else {
      r = t.match(/^(\d{1,2})[\/\-. ](\d{1,2})(?:[\/\-. ](\d{2}|\d{4}))?$/);
      if (r) {
        d = +r[1];
        m = +r[2];
        y = r[3] ? +r[3] : (/* @__PURE__ */ new Date()).getFullYear();
        if (y < 100) y += 2e3;
      } else {
        r = t.match(/^(\d{2})(\d{2})(\d{4})$/);
        if (!r) return null;
        d = +r[1];
        m = +r[2];
        y = +r[3];
      }
    }
    if (y < 2e3 || y > 2099) return null;
    const dt = new Date(y, m - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
    return iso(dt);
  }
  function pascoa(ano) {
    const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100;
    const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
    const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - c % 4) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const n = h + l - 7 * m + 114;
    return `${ano}-${pad(Math.floor(n / 31))}-${pad(n % 31 + 1)}`;
  }
  var FERIADOS_FIXOS = {
    "01-01": "Ano Novo",
    "04-25": "Dia da Liberdade",
    "05-01": "Dia do Trabalhador",
    "06-10": "Dia de Portugal",
    "06-13": "Santo Ant\xF3nio (feriado municipal de Lisboa)",
    "08-15": "Assun\xE7\xE3o de Nossa Senhora",
    "10-05": "Implanta\xE7\xE3o da Rep\xFAblica",
    "11-01": "Todos os Santos",
    "12-01": "Restaura\xE7\xE3o da Independ\xEAncia",
    "12-08": "Imaculada Concei\xE7\xE3o",
    "12-25": "Natal"
  };
  var cacheFeriados = /* @__PURE__ */ new Map();
  function feriado(s) {
    const ano = Number(s.slice(0, 4));
    if (!cacheFeriados.has(ano)) {
      const p = pascoa(ano);
      cacheFeriados.set(ano, { [somaDias(p, -2)]: "Sexta-feira Santa", [p]: "P\xE1scoa", [somaDias(p, 60)]: "Corpo de Deus" });
    }
    return FERIADOS_FIXOS[s.slice(5)] || cacheFeriados.get(ano)[s] || null;
  }
  var ehFimSemana = (s) => [0, 6].includes(deIso(s).getDay());
  function rotuloRelativo(s) {
    const h = hojeIso();
    if (s === h) return "Hoje";
    if (s === somaDias(h, -1)) return "Ontem";
    if (s === somaDias(h, 1)) return "Amanh\xE3";
    if (s > h) return "Data futura";
    return "";
  }

  // src/estrutura.js
  var INDICADORES = [
    { k: "alt", nome: "Altas", curto: "Altas", enf: "enf", man: "man", def: "N\xFAmero de altas do dia." },
    { k: "ret", nome: "Altas retidas", curto: "Retidas", enf: "ret", man: "mret", def: "Doentes que j\xE1 poderiam estar fora do hospital, por alta ou por transfer\xEAncia para outra tipologia assistencial." },
    { k: "fda", nome: "Fora de \xE1rea", curto: "Fora de \xE1rea", enf: "fda", man: "mfda", def: "Doentes com resid\xEAncia fora da \xE1rea de influ\xEAncia do hospital." }
  ];
  var IND = Object.fromEntries(INDICADORES.map((i) => [i.k, i]));
  var PROPS_ENF = INDICADORES.map((i) => i.enf);
  var PROPS_AREA = INDICADORES.map((i) => i.man);
  var PROPS = [...PROPS_ENF, ...PROPS_AREA];
  var PROPS_REC = [...PROPS, "obs"];
  var MAX_OBS = 200;
  var MAX_NOME = 60;
  var MAX_ENF_TOTAL = 40;
  var MAX_AREAS_TOTAL = 16;
  var MAX_VIGENCIAS = 20;
  var MAX_LOTACAO = 200;
  var CORES_AREA = [
    { cor: "#0e7490", escuro: "#38bdf8", nome: "Azul petr\xF3leo" },
    { cor: "#4f46e5", escuro: "#a5b4fc", nome: "\xCDndigo" },
    { cor: "#c2410c", escuro: "#fb923c", nome: "Laranja" },
    { cor: "#be185d", escuro: "#f472b6", nome: "Rosa" },
    { cor: "#047857", escuro: "#34d399", nome: "Verde esmeralda" },
    { cor: "#7c3aed", escuro: "#c4b5fd", nome: "Violeta" },
    { cor: "#b45309", escuro: "#fbbf24", nome: "\xC2mbar" },
    { cor: "#0369a1", escuro: "#60a5fa", nome: "Azul" }
  ];
  var AREAS_BASE = [
    { id: "A", nome: "\xC1rea A", cor: "#0e7490", ativa: true, ordem: 0 },
    { id: "B", nome: "\xC1rea B", cor: "#4f46e5", ativa: true, ordem: 1 },
    { id: "C", nome: "\xC1rea C", cor: "#c2410c", ativa: true, ordem: 2 },
    { id: "D", nome: "\xC1rea D", cor: "#be185d", ativa: true, ordem: 3 }
  ];
  var ENFERMARIAS_BASE = [
    { id: "3B", nome: "Med. 3-B", area: "A", ativa: true, opcional: false, ordem: 0 },
    { id: "3C", nome: "Med. 3-C", area: "A", ativa: true, opcional: false, ordem: 1 },
    { id: "1A", nome: "Med. 1-A", area: "B", ativa: true, opcional: false, ordem: 2 },
    { id: "1B", nome: "Med. 1-B", area: "B", ativa: true, opcional: false, ordem: 3 },
    { id: "1C", nome: "Med. 1-C", area: "B", ativa: true, opcional: false, ordem: 4 },
    { id: "1D", nome: "Med. 1-D", area: "C", ativa: true, opcional: false, ordem: 5 },
    { id: "2A", nome: "Med. 2-A", area: "C", ativa: true, opcional: false, ordem: 6 },
    { id: "2C", nome: "Med. 2-C", area: "C", ativa: true, opcional: false, ordem: 7 },
    { id: "UCIMI", nome: "UCIMI", area: "C", ativa: true, opcional: true, ordem: 8 },
    { id: "2B", nome: "Med. 2-B", area: "D", ativa: true, opcional: false, ordem: 9 },
    { id: "2D", nome: "Med. 2-D", area: "D", ativa: true, opcional: false, ordem: 10 },
    { id: "2F", nome: "Med. 2-F", area: "D", ativa: true, opcional: false, ordem: 11 }
  ];
  var AREA_BASE_IDS = new Set(AREAS_BASE.map((a) => a.id));
  var ENF_BASE_IDS = new Set(ENFERMARIAS_BASE.map((e) => e.id));
  var AREAS = [];
  var AREA_POR_ID = {};
  var ENF = {};
  var ORDEM_ENF = [];
  var ENF_OPCIONAIS = /* @__PURE__ */ new Set();
  var ENF_LISTA = [];
  var TODOS_CAMPOS = [];
  var estadoEstrutura = { fechadosAte: null, personalizada: false };
  var corEscuraArea = (cor) => {
    const c = String(cor || "").toLowerCase();
    return CORES_AREA.find((x) => x.cor.toLowerCase() === c)?.escuro || "#5cc4cf";
  };
  var estiloCorArea = (a) => `--cor:${a.cor};--cor-txt:${a.cor};--cor-txt-escuro:${a.corEscuro || corEscuraArea(a.cor)}`;
  function sanearId(txt) {
    return String(txt || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);
  }
  var sanearIdEnf = sanearId;
  var sanearIdArea = sanearId;
  function pareceDadosDoente(txt) {
    return typeof txt === "string" && /\b\d{8,9}\b/.test(txt);
  }
  var dataOk = (d) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) && lerDataTexto(d) === d;
  var igual = (a, b) => (a.area ?? null) === (b.area ?? null) && a.ativa === b.ativa && !!a.opcional === !!b.opcional;
  var situacao = (x) => "area" in x ? { area: x.area, ativa: x.ativa !== false, opcional: x.opcional === true } : { ativa: x.ativa !== false };
  function normalizarHist(raw, atual, areaPorId = null) {
    const porAte = /* @__PURE__ */ new Map();
    (Array.isArray(raw) ? raw : []).forEach((h) => {
      if (!h || !dataOk(h.ate)) return;
      porAte.set(h.ate, "area" in atual ? { ate: h.ate, area: !h.area || areaPorId && !areaPorId[h.area] ? atual.area : h.area, ativa: h.ativa !== false, opcional: h.opcional === true } : { ate: h.ate, ativa: h.ativa !== false });
    });
    const lista = [...porAte.values()].sort((a, b) => a.ate.localeCompare(b.ate));
    return lista.filter((h, i) => !igual(h, i + 1 < lista.length ? lista[i + 1] : atual)).slice(-MAX_VIGENCIAS);
  }
  function situacaoEm(item, data) {
    const h = data ? (item.hist || []).find((x) => data <= x.ate) : null;
    return situacao(h || item);
  }
  var comHist = (item, hist) => {
    const { hist: _, ...resto } = item;
    return hist.length ? { ...resto, hist } : resto;
  };
  function aplicarVigencia(item, novo, de = null) {
    const res = { ...item, ...novo };
    if (!de) return comHist(res, []);
    const vespera = somaDias(de, -1);
    const hist = (item.hist || []).filter((h) => h.ate < vespera);
    hist.push({ ate: vespera, ...situacaoEm(item, vespera) });
    return comHist(res, normalizarHist(hist, res));
  }
  var inicioDe = (item) => item.hist?.[0]?.ativa === false ? somaDias(item.hist[0].ate, 1) : null;
  function definirInicio(item, data = null) {
    let hist = (item.hist || []).slice();
    if (inicioDe(item)) hist.shift();
    if (data) {
      const vespera = somaDias(data, -1);
      const primeira = situacaoEm({ ...item, hist }, data);
      hist = [{ ate: vespera, ...primeira, ativa: false }, ...hist.filter((h) => h.ate > vespera)];
    }
    return comHist(item, normalizarHist(hist, item));
  }
  var areasDaEnf = (e) => /* @__PURE__ */ new Set([e.area, ...(e.hist || []).map((h) => h.area)]);
  function normalizarAreas(lista) {
    const porId = /* @__PURE__ */ new Map();
    if (Array.isArray(lista)) {
      lista.forEach((raw, idx) => {
        if (!raw || typeof raw !== "object") return;
        const id = sanearIdArea(raw.id);
        const nome = typeof raw.nome === "string" ? raw.nome.replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, 32) : "";
        if (!id || !nome) return;
        const cor = typeof raw.cor === "string" && /^#[0-9a-fA-F]{6}$/.test(raw.cor) ? raw.cor.toLowerCase() : CORES_AREA[idx % CORES_AREA.length].cor;
        const area = { id, nome, cor, ativa: raw.ativa !== false, ordem: Number.isFinite(raw.ordem) ? raw.ordem : idx };
        porId.set(id, comHist(area, normalizarHist(raw.hist, area)));
      });
    }
    AREAS_BASE.forEach((base, idx) => {
      if (!porId.has(base.id)) porId.set(base.id, { ...base, ordem: porId.size ? porId.size + idx : base.ordem });
    });
    const res = [...porId.values()].sort((a, b) => a.ordem - b.ordem).slice(0, MAX_AREAS_TOTAL).map((a, i) => ({ ...a, ordem: i }));
    if (res.length && !res.some((a) => a.ativa)) res[0].ativa = true;
    return res;
  }
  function normalizarEnfermarias(lista, areaPorId) {
    const porId = /* @__PURE__ */ new Map();
    const areaPadrao = Object.values(areaPorId).find((a) => a.ativa !== false)?.id || Object.keys(areaPorId)[0] || "A";
    if (Array.isArray(lista)) {
      lista.forEach((raw, idx) => {
        if (!raw || typeof raw !== "object") return;
        const id = sanearIdEnf(raw.id);
        const area = areaPorId[raw.area] ? raw.area : areaPadrao;
        const nome = typeof raw.nome === "string" ? raw.nome.replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, 32) : "";
        if (!id || !area || !nome) return;
        const enf = { id, nome, area, ativa: raw.ativa !== false, opcional: raw.opcional === true, ordem: Number.isFinite(raw.ordem) ? raw.ordem : idx };
        if (Number.isInteger(raw.lotacao) && raw.lotacao > 0 && raw.lotacao <= MAX_LOTACAO) enf.lotacao = raw.lotacao;
        porId.set(id, comHist(enf, normalizarHist(raw.hist, enf, areaPorId)));
      });
    }
    ENFERMARIAS_BASE.forEach((base, idx) => {
      if (!porId.has(base.id)) {
        porId.set(base.id, {
          ...base,
          area: areaPorId[base.area] ? base.area : areaPadrao,
          ordem: porId.size ? porId.size + idx : base.ordem
        });
      }
    });
    return [...porId.values()].sort((a, b) => a.ordem - b.ordem).slice(0, MAX_ENF_TOTAL).map((e, i) => ({ ...e, ordem: i }));
  }
  var limitesVigencia = null;
  var cacheVigencia = /* @__PURE__ */ new Map();
  function areasEm(data) {
    limitesVigencia || (limitesVigencia = [...new Set([...AREAS, ...ENF_LISTA].flatMap((x) => (x.hist || []).map((h) => h.ate)))].sort());
    if (!data || !limitesVigencia.length) return AREAS;
    const n = limitesVigencia.filter((l) => l < data).length;
    if (n === limitesVigencia.length) return AREAS;
    if (!cacheVigencia.has(n)) {
      const lista = AREAS.map((a) => ({ ...a, ...situacaoEm({ ativa: a.ativa, hist: a.hist }, data), enf: [], todasEnf: [] }));
      const porId = Object.fromEntries(lista.map((a) => [a.id, a]));
      ENF_LISTA.forEach((e) => {
        const x = { ...e, ...situacaoEm(e, data) };
        const a = porId[x.area];
        if (!a) return;
        a.todasEnf.push(x);
        if (x.ativa) a.enf.push([x.id, x.nome]);
      });
      cacheVigencia.set(n, { lista, porId });
    }
    return cacheVigencia.get(n).lista;
  }
  var areaEm = (area, data) => {
    const lista = areasEm(data);
    return lista === AREAS ? area : lista.find((a) => a.id === area.id) || area;
  };
  function aplicarEstrutura(cfg = null, persistir = false) {
    const temCfg = !!(cfg && typeof cfg === "object");
    const listaAreas = temCfg && Array.isArray(cfg.areas) && cfg.areas.length ? normalizarAreas(cfg.areas) : AREAS_BASE.map((a) => ({ ...a }));
    AREAS.length = 0;
    Object.keys(AREA_POR_ID).forEach((k) => {
      delete AREA_POR_ID[k];
    });
    for (const a of listaAreas) {
      const obj = { ...a, corEscuro: corEscuraArea(a.cor), enf: [], todasEnf: [] };
      AREAS.push(obj);
      AREA_POR_ID[obj.id] = obj;
    }
    const listaEnf = temCfg && Array.isArray(cfg.enfermarias) && cfg.enfermarias.length ? normalizarEnfermarias(cfg.enfermarias, AREA_POR_ID) : ENFERMARIAS_BASE.map((e) => ({ ...e }));
    const fechadosAte = temCfg && typeof cfg.fechadosAte === "string" && /^\d{4}-\d{2}-\d{2}$/.test(cfg.fechadosAte) ? cfg.fechadosAte : null;
    estadoEstrutura.fechadosAte = fechadosAte;
    estadoEstrutura.personalizada = !!(temCfg && (Array.isArray(cfg.enfermarias) && cfg.enfermarias.length || Array.isArray(cfg.areas) && cfg.areas.length));
    Object.keys(ENF).forEach((k) => {
      delete ENF[k];
    });
    ORDEM_ENF.length = 0;
    limitesVigencia = null;
    cacheVigencia.clear();
    ENF_OPCIONAIS.clear();
    ENF_LISTA.length = 0;
    TODOS_CAMPOS.length = 0;
    for (const e of listaEnf) {
      const areaObj = AREA_POR_ID[e.area];
      if (!areaObj) continue;
      ENF_LISTA.push(e);
      ENF[e.id] = { id: e.id, nome: e.nome, area: areaObj, ativa: e.ativa, opcional: e.opcional, ordem: e.ordem };
      areaObj.todasEnf.push(e);
      if (e.ativa) areaObj.enf.push([e.id, e.nome]);
      if (e.opcional) ENF_OPCIONAIS.add(e.id);
      ORDEM_ENF.push(e.id);
    }
    TODOS_CAMPOS.push(
      ...PROPS_ENF.flatMap((p) => ORDEM_ENF.map((id) => `${p}_${id}`)),
      ...PROPS_AREA.flatMap((p) => AREAS.map((a) => `${p}_${a.id}`)),
      ...AREAS.map((a) => `obs_${a.id}`)
    );
    if (persistir) {
      try {
        localStorage.setItem("estruturaLocal", JSON.stringify({
          areas: AREAS.map(({ id, nome, cor, ativa, ordem, hist }) => ({ id, nome, cor, ativa, ordem, ...hist ? { hist } : {} })),
          enfermarias: ENF_LISTA,
          fechadosAte: estadoEstrutura.fechadosAte
        }));
      } catch {
      }
    }
  }
  function carregarEstruturaLocal() {
    try {
      const raw = localStorage.getItem("estruturaLocal");
      if (raw) {
        aplicarEstrutura(JSON.parse(raw), false);
        return;
      }
    } catch {
    }
    aplicarEstrutura(null, false);
  }
  function payloadEstrutura(enfermarias = ENF_LISTA, fechadosAte = estadoEstrutura.fechadosAte, areas = AREAS) {
    const listaAreas = normalizarAreas(areas);
    const mapaAreas = Object.fromEntries(listaAreas.map((a) => [a.id, a]));
    const areaIds = listaAreas.filter((a) => !AREA_BASE_IDS.has(a.id)).map((a) => a.id);
    const listaEnf = normalizarEnfermarias(enfermarias, mapaAreas);
    const enfIds = listaEnf.filter((e) => !ENF_BASE_IDS.has(e.id)).map((e) => e.id);
    return { esquema: 2, areas: listaAreas, areaIds, enfermarias: listaEnf, enfIds, fechadosAte: fechadosAte || null };
  }
  function assinaturaEstrutura(enfermarias, areas) {
    const p = payloadEstrutura(enfermarias || [], null, areas || []);
    return JSON.stringify([
      p.areas.map((a) => [a.id, a.nome, a.cor, a.ativa, a.ordem, (a.hist || []).map((h) => [h.ate, h.ativa])]),
      p.enfermarias.map((e) => [e.id, e.nome, e.area, e.ativa, e.opcional, e.ordem, e.lotacao || 0, (e.hist || []).map((h) => [h.ate, h.area, h.ativa, h.opcional])])
    ]);
  }
  function fundirEstrutura(copia, areas = AREAS, enfermarias = ENF_LISTA) {
    const p = payloadEstrutura(copia?.enfermarias || [], null, copia?.areas || []);
    const novasAreas = p.areas.filter((a) => !areas.some((x) => x.id === a.id));
    const novasEnf = p.enfermarias.filter((e) => !enfermarias.some((x) => x.id === e.id));
    return {
      areas: [...areas.map((a) => ({ ...a })), ...novasAreas.map((a, i) => ({ ...a, ordem: areas.length + i }))],
      enfermarias: [...enfermarias.map((e) => ({ ...e })), ...novasEnf.map((e, i) => ({ ...e, ordem: enfermarias.length + i }))],
      novas: [...novasAreas, ...novasEnf].map((x) => x.nome),
      cabe: areas.length + novasAreas.length <= MAX_AREAS_TOTAL && enfermarias.length + novasEnf.length <= MAX_ENF_TOTAL
    };
  }
  var estadoTxt = (x) => x.ativa ? "ativa" : "arquivada";
  function textoVigencia(item, nomeArea = (id) => id) {
    const ini = inicioDe(item);
    const hist = (item.hist || []).slice(ini ? 1 : 0);
    return [
      ...ini ? [`desde ${fmtCurta(ini)}`] : [],
      ...hist.map((h) => `at\xE9 ${fmtCurta(h.ate)}: ${[..."area" in h ? [nomeArea(h.area)] : [], estadoTxt(h), ...h.opcional ? ["facultativa"] : []].join(", ")}`)
    ].join(" \xB7 ");
  }
  function descreverAlteracoes(antes, depois) {
    const p0 = payloadEstrutura(antes?.enfermarias || [], antes?.fechadosAte || null, antes?.areas || []);
    const p1 = payloadEstrutura(depois.enfermarias || [], depois.fechadosAte || null, depois.areas || []);
    const nomes = Object.fromEntries([...p0.areas, ...p1.areas].map((a) => [a.id, a.nome]));
    const nomeArea = (id) => nomes[id] || id;
    const res = [];
    const comparar = (tipo, l0, l1) => {
      const m0 = new Map(l0.map((x) => [x.id, x])), m1 = new Map(l1.map((x) => [x.id, x]));
      l1.forEach((x) => {
        const v = m0.get(x.id), rot = `${tipo} ${x.nome} (${x.id})`;
        const vig = textoVigencia(x, nomeArea);
        if (!v) {
          res.push(`${rot}: criada${x.area ? ` na ${nomeArea(x.area)}` : ""}${vig ? `, ${vig}` : ""}`);
          return;
        }
        const d = [];
        if (v.nome !== x.nome) d.push(`nome \xAB${v.nome}\xBB \u2192 \xAB${x.nome}\xBB`);
        if (v.cor !== x.cor) d.push("cor alterada");
        if (v.area !== x.area) d.push(`${nomeArea(v.area)} \u2192 ${nomeArea(x.area)}`);
        if (v.ativa !== x.ativa) d.push(x.ativa ? "reativada" : "arquivada");
        if (v.opcional !== x.opcional) d.push(x.opcional ? "passa a facultativa" : "passa a obrigat\xF3ria");
        if ((v.lotacao || 0) !== (x.lotacao || 0)) d.push(`lota\xE7\xE3o ${v.lotacao || "n\xE3o indicada"} \u2192 ${x.lotacao || "n\xE3o indicada"}`);
        if (JSON.stringify(v.hist || []) !== JSON.stringify(x.hist || [])) d.push(`vig\xEAncia: ${vig || "desde sempre"}`);
        if (d.length) res.push(`${rot}: ${d.join("; ")}`);
      });
      l0.forEach((x) => {
        if (!m1.has(x.id)) res.push(`${tipo} ${x.nome} (${x.id}): removida`);
      });
      const comuns = (l) => l.map((x) => x.id).filter((id) => m0.has(id) && m1.has(id)).join();
      if (comuns(l0) !== comuns(l1)) res.push(`Ordem das ${tipo === "\xC1rea" ? "\xE1reas" : "enfermarias"} alterada`);
    };
    comparar("\xC1rea", p0.areas, p1.areas);
    comparar("Enfermaria", p0.enfermarias, p1.enfermarias);
    if (p0.fechadosAte !== p1.fechadosAte) res.push(p1.fechadosAte ? `Per\xEDodo fechado at\xE9 ${fmtCurta(p1.fechadosAte)}` : "Per\xEDodo reaberto");
    return res;
  }
  function temValorEnf(rec, id) {
    return !!rec && PROPS_ENF.some((p) => Number.isInteger(rec[p]?.[id]) && rec[p][id] >= 0);
  }
  function temValorArea(rec, area) {
    return !!rec && !!area && (PROPS_AREA.some((p) => Number.isInteger(rec[p]?.[area.id]) && rec[p][area.id] >= 0) || typeof rec.obs?.[area.id] === "string" && !!rec.obs[area.id].trim() || (areaEm(area, rec.data).todasEnf || []).some((e) => temValorEnf(rec, e.id)));
  }
  var areasAtivas = () => AREAS.filter((a) => a.ativa !== false);
  var areasDoDia = (rec, data = rec?.data) => areasEm(data).filter((a) => a.ativa !== false || temValorArea(rec, a));
  var areasDoPeriodo = (datas, dadosMap) => AREAS.filter((a) => datas.length ? datas.some((d) => areaEm(a, d).ativa !== false || temValorArea(dadosMap.get(d), a)) : a.ativa !== false);
  function enfermariasDoDia(area, rec, data = rec?.data) {
    return areaEm(area, data).todasEnf.filter((e) => e.ativa || temValorEnf(rec, e.id)).map((e) => [e.id, e.nome, e]);
  }
  function enfermariasDoPeriodo(area, datas, dadosMap) {
    if (!datas.length) return area.todasEnf.filter((e) => e.ativa).map((e) => [e.id, e.nome, e]);
    const visiveis = new Set(datas.flatMap((d) => enfermariasDoDia(area, dadosMap.get(d), d).map(([id]) => id)));
    return ENF_LISTA.filter((e) => visiveis.has(e.id)).map((e) => [e.id, e.nome, e]);
  }
  var enfermariasEmVigor = (rec, data = rec?.data) => areasDoDia(rec, data).flatMap((a) => enfermariasDoDia(a, rec, data).filter(([id]) => a.ativa !== false || temValorEnf(rec, id)));
  aplicarEstrutura(null, false);

  // src/calculos.js
  var esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  var fmtNum = (v) => v === null || v === void 0 ? "\u2014" : String(v);
  var fmtMedia = (v) => v === null || v === void 0 ? "\u2014" : v.toLocaleString("pt-PT", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  var semAcentos = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  var fmtRacio = (v) => v === null || v === void 0 ? "\u2014" : v.toLocaleString("pt-PT", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  var ehInteiro = (v) => Number.isInteger(v) && v >= 0;
  var pl = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
  var CAMPO_RE = /^(enf|ret|fda|man|mret|mfda|obs)_([A-Z0-9]+)$/;
  var ehObs = (c) => c.startsWith("obs_");
  var campoValido = (c) => {
    const m = CAMPO_RE.exec(c);
    return !!m && (PROPS_ENF.includes(m[1]) ? !!ENF[m[2]] : !!AREA_POR_ID[m[2]]);
  };
  var valorValido = (c, v) => ehObs(c) ? limparObs(v) : Number.isInteger(v) && v >= 0 && v <= 999 ? v : null;
  function rotuloCampo(c) {
    const m = CAMPO_RE.exec(c);
    if (!m) return c;
    const [, tipo, id] = m;
    if (tipo === "obs") return `Obs. ${AREA_POR_ID[id]?.nome || id}`;
    const ind = INDICADORES.find((i) => i.enf === tipo || i.man === tipo);
    const onde = PROPS_ENF.includes(tipo) ? ENF[id]?.nome || id : `Total ${AREA_POR_ID[id]?.nome || id}`;
    return `${onde} (${ind?.nome || tipo})`;
  }
  function novoRec(data, base) {
    const r = { data };
    PROPS_REC.forEach((p) => {
      r[p] = { ...base?.[p] || {} };
    });
    if (base?.atualizado) r.atualizado = base.atualizado;
    return r;
  }
  function registoVazio(rec) {
    return !rec || PROPS_REC.every((p) => !Object.keys(rec[p] || {}).length);
  }
  function semContagens(rec) {
    return !rec || PROPS.every((p) => !Object.keys(rec[p] || {}).length);
  }
  function limparObs(t, aparar = true) {
    if (typeof t !== "string") return null;
    let v = t.replace(/[\u0000-\u001f\u007f]+/g, " ");
    if (aparar) v = v.trim();
    v = v.slice(0, MAX_OBS);
    return v.trim() ? v : null;
  }
  function obsArea(rec, area) {
    const v = rec?.obs?.[area.id];
    return typeof v === "string" && v.trim() ? v : null;
  }
  function limparNome(t) {
    if (typeof t !== "string") return null;
    const v = t.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, MAX_NOME).trim();
    return v || null;
  }
  function valorCampo(rec, c) {
    const m = CAMPO_RE.exec(c);
    if (!m) return null;
    const [, tipo, id] = m;
    const v = rec?.[tipo]?.[id];
    if (tipo === "obs") return typeof v === "string" && v.trim() ? v : null;
    return ehInteiro(v) ? v : null;
  }
  function definirValorCampo(rec, c, v) {
    const m = CAMPO_RE.exec(c);
    if (!m) return;
    const [, tipo, id] = m;
    rec[tipo] || (rec[tipo] = {});
    if (v === null) delete rec[tipo][id];
    else rec[tipo][id] = v;
  }
  function sanear(r) {
    if (!r || typeof r.data !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(r.data) || lerDataTexto(r.data) !== r.data) return null;
    const out = novoRec(r.data);
    out.atualizado = typeof r.atualizado === "string" ? r.atualizado : (/* @__PURE__ */ new Date()).toISOString();
    const ok = (v) => Number.isInteger(v) && v >= 0 && v <= 999;
    for (const p of PROPS_ENF) for (const id of ORDEM_ENF) {
      const v = r[p]?.[id];
      if (ok(v)) out[p][id] = v;
    }
    for (const p of PROPS_AREA) for (const a of AREAS) {
      const v = r[p]?.[a.id];
      if (ok(v)) out[p][a.id] = v;
    }
    for (const a of AREAS) {
      const v = limparObs(r.obs?.[a.id]);
      if (v !== null) out.obs[a.id] = v;
    }
    return registoVazio(out) ? null : out;
  }
  function somaArea(rec, area, ind = "alt") {
    if (!rec) return null;
    const p = IND[ind].enf;
    let s = 0, n = 0;
    for (const e of areaEm(area, rec.data).todasEnf) {
      const v = rec[p]?.[e.id];
      if (ehInteiro(v)) {
        s += v;
        n++;
      }
    }
    return n ? s : null;
  }
  function manualArea(rec, area, ind = "alt") {
    const v = rec?.[IND[ind].man]?.[area.id];
    return ehInteiro(v) ? v : null;
  }
  function totalArea(rec, area, ind = "alt") {
    const m = manualArea(rec, area, ind);
    return m !== null ? m : somaArea(rec, area, ind);
  }
  function divergeArea(rec, area, ind = "alt") {
    const m = manualArea(rec, area, ind), s = somaArea(rec, area, ind);
    return m !== null && s !== null && m !== s;
  }
  function temManual(rec, area) {
    return INDICADORES.some((i) => manualArea(rec, area, i.k) !== null);
  }
  function totalServico(rec, areas = AREAS, ind = "alt") {
    let s = 0, n = 0;
    for (const a of areas) {
      const t = totalArea(rec, a, ind);
      if (t !== null) {
        s += t;
        n++;
      }
    }
    return n ? s : null;
  }
  function valorEnf(rec, id, ind = "alt") {
    const v = rec?.[IND[ind].enf]?.[id];
    return ehInteiro(v) ? v : null;
  }
  function enfRegistadas(rec) {
    return rec ? ORDEM_ENF.filter((id) => ehInteiro(rec.enf?.[id])).length : 0;
  }
  function valorEnfNaArea(rec, id, area, ind = "alt") {
    return rec && areaEm(area, rec.data).todasEnf.some((e) => e.id === id) ? valorEnf(rec, id, ind) : null;
  }
  function enfComValor(rec, area, ind = "alt") {
    return areaEm(area, rec?.data).todasEnf.filter((e) => valorEnf(rec, e.id, ind) !== null).length;
  }
  function enfAtivasComValor(rec, area, ind = "alt") {
    return areaEm(area, rec?.data).enf.filter(([id]) => valorEnf(rec, id, ind) !== null).length;
  }
  function origemArea(rec, area, ind = "alt") {
    const n = enfAtivasComValor(rec, area, ind), N = areaEm(area, rec?.data).enf.length;
    const nTotal = enfComValor(rec, area, ind);
    if (manualArea(rec, area, ind) !== null) {
      if (!divergeArea(rec, area, ind)) return "total manual";
      return n === N ? "total manual \xB7 diverge da soma" : `total manual \xB7 soma incompleta (${n}/${N})`;
    }
    if (nTotal) return n === N ? "soma das enfermarias" : `soma parcial (${n}/${N})`;
    return "sem registo";
  }
  function divergeReal(rec, area, ind = "alt") {
    return divergeArea(rec, area, ind) && enfAtivasComValor(rec, area, ind) === areaEm(area, rec?.data).enf.length;
  }
  function areaCompleta(rec, area) {
    const a = areaEm(area, rec?.data);
    if (a.ativa === false) return true;
    if (manualArea(rec, a) !== null) return true;
    const emVigor = a.todasEnf.filter((e) => e.ativa !== false);
    if (!emVigor.length) return false;
    return emVigor.filter((e) => !e.opcional).every((e) => valorEnf(rec, e.id) !== null);
  }
  function estadoRegisto(rec) {
    if (semContagens(rec)) return { cls: "vazio", completo: false, n: 0, N: 0, txt: "Sem registo" };
    const ativas = areasEm(rec.data).filter((a) => a.ativa !== false);
    const n = ativas.filter((a) => areaCompleta(rec, a)).length;
    return n === ativas.length ? { cls: "completo", completo: true, n, N: ativas.length, txt: "Completo" } : { cls: "parcial", completo: false, n, N: ativas.length, txt: `Incompleto (${n}/${ativas.length} \xE1reas)` };
  }
  function textoArFa(rec) {
    const ar = totalServico(rec, AREAS, "ret"), fa = totalServico(rec, AREAS, "fda");
    return ar === null && fa === null ? "" : `${fmtNum(ar)}/${fmtNum(fa)}`;
  }
  function ariaArFa(rec) {
    return `altas retidas: ${fmtNum(totalServico(rec, AREAS, "ret"))}, fora de \xE1rea: ${fmtNum(totalServico(rec, AREAS, "fda"))}`;
  }
  function estatisticasPeriodo(dias, dadosMap) {
    let totalAlt = 0, nAlt = 0, totalRet = 0, nRet = 0, totalFda = 0, nFda = 0;
    for (const s of dias) {
      const rec = dadosMap.get(s);
      if (semContagens(rec)) continue;
      const alt = totalServico(rec, AREAS, "alt");
      const ret = totalServico(rec, AREAS, "ret");
      const fda = totalServico(rec, AREAS, "fda");
      if (alt !== null) {
        totalAlt += alt;
        nAlt++;
      }
      if (ret !== null) {
        totalRet += ret;
        nRet++;
      }
      if (fda !== null) {
        totalFda += fda;
        nFda++;
      }
    }
    return { totalAlt, nAlt, totalRet, nRet, totalFda, nFda };
  }
  function comparacaoPeriodo(atual, anterior) {
    if (!anterior || !anterior.nAlt) return null;
    if (!atual.nAlt) return null;
    const media = atual.totalAlt / atual.nAlt;
    const mediaAnterior = anterior.totalAlt / anterior.nAlt;
    const delta = media - mediaAnterior;
    const pct = mediaAnterior > 0 ? Math.round(delta / mediaAnterior * 100) : null;
    return { media, mediaAnterior, delta, pct };
  }
  function diasComparaveis(dias, diasAnterior, hoje, dadosMap) {
    if (!dias.length || dias[dias.length - 1] < hoje) return { atual: dias, anterior: diasAnterior, parcial: false };
    const atual = dias.filter((d) => d < hoje || d === hoje && estadoRegisto(dadosMap.get(d)).completo);
    return { atual, anterior: diasAnterior.slice(0, atual.length), parcial: atual.length < dias.length };
  }
  function diasHomologos(dias) {
    if (!dias.length) return [];
    const passar = (s, fim) => {
      const [a, m, d] = s.split("-").map(Number);
      const ult = ultimoDiaMes(a - 1, m - 1);
      const dia = fim && d === ultimoDiaMes(a, m - 1) ? ult : Math.min(d, ult);
      return `${a - 1}-${pad(m)}-${pad(dia)}`;
    };
    const ate = passar(dias[dias.length - 1], true);
    const res = [];
    for (let d = passar(dias[0], false); d <= ate; d = somaDias(d, 1)) res.push(d);
    return res;
  }
  var diasParaMedia = (dias, dadosMap, soCompletos) => soCompletos ? dias.filter((d) => estadoRegisto(dadosMap.get(d)).completo) : dias;
  var lotacaoEnf = (id) => ENF_LISTA.find((e) => e.id === id)?.lotacao || null;
  function altasPorCama(dias, dadosMap, ids) {
    return ids.map((id) => {
      const camas = lotacaoEnf(id);
      let altas = 0, n = 0;
      for (const s of dias) {
        const v = valorEnf(dadosMap.get(s), id);
        if (v !== null) {
          altas += v;
          n++;
        }
      }
      return { id, camas, altas, dias: n, racio: camas && n ? altas / camas : null };
    });
  }
  function mediasSemanaFds(dias, dadosMap) {
    let uSoma = 0, uDias = 0, fSoma = 0, fDias = 0;
    for (const s of dias) {
      const rec = dadosMap.get(s);
      if (semContagens(rec)) continue;
      const alt = totalServico(rec, AREAS, "alt");
      if (alt === null) continue;
      if (ehFimSemana(s) || feriado(s)) {
        fSoma += alt;
        fDias++;
      } else {
        uSoma += alt;
        uDias++;
      }
    }
    return {
      uteis: { soma: uSoma, dias: uDias, media: uDias ? uSoma / uDias : null },
      fds: { soma: fSoma, dias: fDias, media: fDias ? fSoma / fDias : null }
    };
  }
  var JANELA_FALTAS = 60;
  function diasEmFalta(dadosMap, hoje, fechadosAte = null) {
    let inicio = null;
    for (const [d, r] of dadosMap) if (!semContagens(r) && (!inicio || d < inicio)) inicio = d;
    if (!inicio) return [];
    let de = somaDias(hoje, -JANELA_FALTAS);
    if (inicio > de) de = inicio;
    if (fechadosAte && fechadosAte >= de) de = somaDias(fechadosAte, 1);
    const res = [];
    for (let d = somaDias(hoje, -1); d >= de; d = somaDias(d, -1)) {
      const er = estadoRegisto(dadosMap.get(d));
      if (!er.completo) res.push({ data: d, cls: er.cls, txt: er.txt });
    }
    return res;
  }
  var MIN_DIAS_HABITUAL = 10;
  function avisosPlausibilidade(rec, area, dadosMap) {
    if (!rec) return [];
    const avisos = [];
    for (const [id, nome, e] of enfermariasDoDia(area, rec)) {
      for (const i of INDICADORES) {
        const v = valorEnf(rec, id, i.k);
        if (v === null || v === 0) continue;
        if (e.lotacao && v > e.lotacao) {
          avisos.push(`${nome}, ${i.nome.toLowerCase()}: ${v} excede a lota\xE7\xE3o (${e.lotacao}).`);
          continue;
        }
        const ant = [];
        for (let k = 1; k <= 60; k++) {
          const x = valorEnf(dadosMap.get(somaDias(rec.data, -k)), id, i.k);
          if (x !== null) ant.push(x);
        }
        if (ant.length < MIN_DIAS_HABITUAL) continue;
        const media = ant.reduce((s, x) => s + x, 0) / ant.length;
        const dp = Math.sqrt(ant.reduce((s, x) => s + (x - media) ** 2, 0) / ant.length);
        const max = Math.max(...ant);
        if (v > max && v > media + 3 * Math.max(dp, 1)) avisos.push(`${nome}, ${i.nome.toLowerCase()}: ${v} est\xE1 muito acima do habitual (m\xE9dia ${fmtMedia(media)}, m\xE1ximo ${max} nos 60 dias anteriores).`);
      }
    }
    return avisos;
  }

  // src/bd.js
  var tsNum = (x) => typeof x === "number" ? x : Date.parse(x) || 0;
  var ultimoTsVisto = 0;
  function relogio() {
    const t = Math.max(Date.now(), ultimoTsVisto + 1);
    ultimoTsVisto = t;
    return t;
  }
  function verTs(t) {
    if (t > ultimoTsVisto && t <= Date.now() + 10 * 6e4) ultimoTsVisto = t;
  }
  var BD = {
    db: null,
    abrir() {
      return new Promise((res, rej) => {
        const r = indexedDB.open("registo-altas-mi", 3);
        r.onupgradeneeded = () => {
          const db = r.result;
          if (!db.objectStoreNames.contains("dias")) db.createObjectStore("dias", { keyPath: "data" });
          if (!db.objectStoreNames.contains("meta")) db.createObjectStore("meta", { keyPath: "data" });
          if (!db.objectStoreNames.contains("pendentes")) db.createObjectStore("pendentes", { keyPath: "chave" });
        };
        r.onsuccess = () => {
          this.db = r.result;
          res();
        };
        r.onerror = () => rej(r.error);
      });
    },
    _tx(modo, fn, loja = "dias") {
      return new Promise((res, rej) => {
        const tx = this.db.transaction(loja, modo);
        const st = tx.objectStore(loja);
        const out = fn(st);
        tx.oncomplete = () => res(out && out.result);
        tx.onerror = () => rej(tx.error);
        tx.onabort = () => rej(tx.error);
      });
    },
    todos(loja = "dias") {
      return this._tx("readonly", (st) => st.getAll(), loja);
    },
    gravar(rec, loja = "dias") {
      return this._tx("readwrite", (st) => st.put(rec), loja);
    },
    apagar(data, loja = "dias") {
      return this._tx("readwrite", (st) => st.delete(data), loja);
    },
    limpar(loja = "dias") {
      return this._tx("readwrite", (st) => st.clear(), loja);
    }
  };
  var dados = /* @__PURE__ */ new Map();
  var meta = /* @__PURE__ */ new Map();
  var pendentesLocais = /* @__PURE__ */ new Map();
  var chavePendente = (data, c) => `${data}|${c}`;
  var onErroGravacao = (e) => {
    console.error(e);
  };
  function setErroGravacaoHandler(fn) {
    onErroGravacao = fn;
  }
  function erroGravacao(e) {
    onErroGravacao(e);
  }
  var canal = "BroadcastChannel" in window ? new BroadcastChannel("registo-altas-mi") : null;
  function marcarPendente(data, c, v, ts, por) {
    const chave = chavePendente(data, c);
    const item = { chave, data, c, v, ts, por };
    pendentesLocais.set(chave, item);
    if (BD.db) BD.gravar(item, "pendentes").catch(erroGravacao);
  }
  function limparPendentes(itens) {
    for (const it of itens) {
      const chave = chavePendente(it.data, it.c);
      const cur = pendentesLocais.get(chave);
      if (!cur || cur.ts !== it.ts) continue;
      pendentesLocais.delete(chave);
      if (BD.db) BD.apagar(chave, "pendentes").catch(erroGravacao);
    }
  }
  function obterMeta(data) {
    const m = meta.get(data);
    return m ? { ts: { ...m.ts }, por: { ...m.por } } : { ts: {}, por: {} };
  }
  function guardarMeta(data, m) {
    meta.set(data, m);
    if (BD.db) BD.gravar({ data, ts: m.ts, por: m.por }, "meta").then(() => canal?.postMessage({ tipo: "dia", data })).catch(erroGravacao);
  }
  function gravarLocal(rec) {
    if (registoVazio(rec)) {
      dados.delete(rec.data);
      if (BD.db) BD.apagar(rec.data).then(() => canal?.postMessage({ tipo: "dia", data: rec.data })).catch(erroGravacao);
    } else {
      dados.set(rec.data, rec);
      if (BD.db) BD.gravar(rec).then(() => canal?.postMessage({ tipo: "dia", data: rec.data })).catch(erroGravacao);
    }
  }
  function migrarMeta() {
    for (const rec of dados.values()) {
      if (meta.has(rec.data)) continue;
      const ts = tsNum(rec.atualizado) || Date.now();
      const m = { ts: {}, por: {} };
      TODOS_CAMPOS.forEach((c) => {
        if (valorCampo(rec, c) !== null) m.ts[c] = ts;
      });
      guardarMeta(rec.data, m);
    }
  }

  // src/estado.js
  var DIAS_AVISO_PASSADO = 14;
  var _hoje = hojeIso();
  function getHoje() {
    return _hoje;
  }
  function setHoje(v) {
    _hoje = v;
  }
  var estado = {
    tab: "registo",
    data: _hoje,
    mesCal: { ano: Number(_hoje.slice(0, 4)), mes: Number(_hoje.slice(5, 7)) - 1 },
    calAberto: true,
    vistaTotais: "dia",
    abaDef: "geral",
    // separador das Definições
    dobrasAbertas: /* @__PURE__ */ new Set(),
    // secções abertas em Conta e Estrutura (recolhidas por defeito)
    manualAberto: /* @__PURE__ */ new Set(),
    areasAbertas: /* @__PURE__ */ new Set(),
    faltasAbertas: false,
    soCompletos: localStorage.getItem("mediasCompletos") === "1",
    // médias dos Totais só com dias completos
    exp: {
      de: `${_hoje.slice(0, 8)}01`,
      ate: _hoje,
      areas: new Set(AREAS.map((a) => a.id)),
      enf: new Set(ORDEM_ENF),
      vazios: false,
      ind: /* @__PURE__ */ new Set(["alt", "ret", "fda"]),
      acao: "descarregar",
      excluirIncompletos: false
    },
    futuroOk: /* @__PURE__ */ new Set(),
    // datas futuras confirmadas
    passadoOk: /* @__PURE__ */ new Set(),
    // datas >14 dias confirmadas
    fechadoOk: /* @__PURE__ */ new Set(),
    // datas fechadas confirmadas por admin
    obsBusca: "",
    obsAreaFiltro: ""
  };
  var diaFechado = (data) => !!(estadoEstrutura.fechadosAte && data <= estadoEstrutura.fechadosAte);
  var obsPendentes = /* @__PURE__ */ new Map();
  var ATRASO_OBS = 2500;
  var temporizadorToast;
  var acaoDesfazerAtual = null;
  function toast(txt, ms = 2200) {
    const t = document.getElementById("toast");
    if (!t) return;
    acaoDesfazerAtual = null;
    t.classList.remove("com-acao");
    t.textContent = txt;
    t.classList.add("mostrar");
    clearTimeout(temporizadorToast);
    temporizadorToast = setTimeout(() => t.classList.remove("mostrar"), ms);
  }
  function toastDesfazer(txt, fnDesfazer, ms = 1e4) {
    const t = document.getElementById("toast");
    if (!t) return;
    acaoDesfazerAtual = fnDesfazer;
    t.classList.add("com-acao");
    t.innerHTML = `<span>${esc(txt)}</span><button type="button" class="toast-btn" data-toast-acao="desfazer">Desfazer</button>`;
    t.classList.add("mostrar");
    clearTimeout(temporizadorToast);
    temporizadorToast = setTimeout(() => {
      t.classList.remove("mostrar", "com-acao");
      acaoDesfazerAtual = null;
    }, ms);
  }
  function executarDesfazer() {
    if (!acaoDesfazerAtual) return;
    const fn = acaoDesfazerAtual;
    acaoDesfazerAtual = null;
    clearTimeout(temporizadorToast);
    const t = document.getElementById("toast");
    if (t) t.classList.remove("mostrar", "com-acao");
    fn();
  }
  var renderPendente = false;
  function setRenderPendente(v) {
    renderPendente = v;
  }
  var onRenderRemoto = () => {
  };
  function setRenderRemotoHandler(fn) {
    onRenderRemoto = fn;
  }
  var modalAtivo = false;
  var filaModal = [];
  function confirmar(opc) {
    return new Promise((resolve) => {
      const executar = () => {
        modalAtivo = true;
        abrirModal(opc).then((r) => {
          modalAtivo = false;
          resolve(r);
          if (filaModal.length) filaModal.shift()();
        });
      };
      if (!modalAtivo) executar();
      else filaModal.push(executar);
    });
  }
  function abrirModal({ titulo, texto = "", html = "", ok = "Confirmar", cancelar = "Cancelar", perigo = false, soFechar = false }) {
    return new Promise((resolve) => {
      const d = document.getElementById("modal");
      const origem = document.activeElement;
      d.innerHTML = `<h2 id="mTit">${esc(titulo)}</h2>${texto ? `<p>${esc(texto)}</p>` : ""}${html}
      <div class="botoes-linha">
        ${soFechar ? "" : `<button class="btn sec" data-r="0">${esc(cancelar)}</button>`}
        <button class="btn ${perigo ? "perigo-cheio" : ""}" data-r="1">${esc(soFechar ? "Fechar" : ok)}</button>
      </div>`;
      let resposta = false;
      const fim = () => {
        d.removeEventListener("close", fim);
        confirmar.campos = {};
        d.querySelectorAll("input[id], select[id]").forEach((i) => {
          confirmar.campos[i.id] = i.type === "checkbox" ? i.checked : i.value;
        });
        d.innerHTML = "";
        if (renderPendente) setTimeout(() => onRenderRemoto(), 0);
        if (origem && origem.isConnected) origem.focus();
        resolve(resposta);
      };
      d.addEventListener("close", fim);
      d.onclick = (e) => {
        const b = e.target.closest("[data-r]");
        if (b) {
          resposta = b.dataset.r === "1" && !soFechar;
          d.close();
        } else if (e.target === d) {
          const r = d.getBoundingClientRect();
          if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close();
        }
      };
      d.showModal();
      const campo = d.querySelector('input:not([type="checkbox"]):not([type="hidden"])');
      if (campo) campo.focus();
      else if (perigo && !soFechar) d.querySelector('[data-r="0"]').focus();
      else d.querySelector('[data-r="1"]').focus();
    });
  }
  var ehDataAntiga = (data) => data < somaDias(_hoje, -DIAS_AVISO_PASSADO);

  // src/notificacoes.js
  var hooks = {
    disponivel: () => false,
    nomeDe: (e) => e,
    plataforma: () => ({ so: "outro", nav: "outro" }),
    instalada: () => false,
    render: () => {
    },
    renderRemoto: () => {
    }
  };
  function configurarNotificacoes(h) {
    hooks = { ...hooks, ...h };
  }
  var Notificacoes = {
    recentes: [],
    // alterações recebidas nesta sessão (mais recentes primeiro)
    get app() {
      return localStorage.getItem("notifApp") !== "0";
    },
    get sistema() {
      return localStorage.getItem("notifSistema") === "1" && "Notification" in window && Notification.permission === "granted";
    },
    suportaSistema() {
      return "Notification" in window && "serviceWorker" in navigator;
    },
    tipo(a) {
      return a.anterior === null || a.anterior === void 0 ? "acrescentou" : a.v === null ? "removeu" : "alterou";
    },
    descrever(a) {
      const t = this.tipo(a);
      return t === "acrescentou" ? `${rotuloCampo(a.c)}: ${fmtNum(a.v)}` : t === "removeu" ? `${rotuloCampo(a.c)}: ${fmtNum(a.anterior)} removido` : `${rotuloCampo(a.c)}: ${fmtNum(a.anterior)} \u2192 ${fmtNum(a.v)}`;
    },
    resumo(lista) {
      const autores = [...new Set(lista.map((a) => a.por))];
      const dias = [...new Set(lista.map((a) => a.data))].sort();
      const quem = autores.length === 1 ? hooks.nomeDe(autores[0]) : `${autores.length} utilizadores`;
      const onde = dias.length === 1 ? `o dia ${fmtCurta(dias[0])}` : `${dias.length} dias`;
      return { titulo: `${quem} atualizou ${onde}`, corpo: lista.slice(0, 4).map((a) => this.descrever(a)).join("\n") + (lista.length > 4 ? `
(e mais ${lista.length - 4})` : ""), dias };
    },
    registar(lista) {
      const momento = Date.now();
      lista.forEach((a) => this.recentes.unshift({ ...a, recebido: momento }));
      this.recentes.length = Math.min(this.recentes.length, 50);
      const r = this.resumo(lista);
      if (document.visibilityState === "visible") {
        if (this.app && !lista.avisoProprio) toast(`${r.titulo}: ${r.corpo.split("\n")[0]}${lista.length > 1 ? ` (+${lista.length - 1})` : ""}`, 5e3);
      } else if (this.sistema) {
        this.mostrarSistema(r);
      }
      if (estado.tab === "definicoes") hooks.renderRemoto();
    },
    async mostrarSistema(r) {
      const opcoes = { body: r.corpo, tag: `altas-${r.dias[0]}`, renotify: true, icon: "icons/icon-192.png", badge: "icons/favicon-32.png", data: { dia: r.dias[0] } };
      try {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) await reg.showNotification(r.titulo, opcoes);
        else new Notification(r.titulo, opcoes);
      } catch (e) {
        console.warn("Notifica\xE7\xE3o n\xE3o mostrada", e);
      }
    },
    async ativarSistema(ligar) {
      if (!ligar) {
        localStorage.setItem("notifSistema", "0");
        hooks.render();
        return;
      }
      if (!this.suportaSistema()) {
        toast("Este navegador n\xE3o permite notifica\xE7\xF5es do sistema");
        hooks.render();
        return;
      }
      let perm = Notification.permission;
      if (perm === "default") perm = await Notification.requestPermission().catch(() => "denied");
      if (perm === "granted") {
        localStorage.setItem("notifSistema", "1");
        toast("Notifica\xE7\xF5es do sistema ativadas");
      } else {
        localStorage.setItem("notifSistema", "0");
        toast("O navegador recusou as notifica\xE7\xF5es. Pode autoriz\xE1-las nas defini\xE7\xF5es do navegador para este endere\xE7o.", 6e3);
      }
      hooks.render();
    }
  };
  function blocoNotificacoes() {
    if (!hooks.disponivel()) return "";
    const n = Notificacoes;
    const plat = hooks.plataforma();
    const negadas = "Notification" in window && Notification.permission === "denied";
    const notaIos = plat.so === "ios" && !hooks.instalada() ? '<p class="info">No iPhone e no iPad, as notifica\xE7\xF5es do sistema s\xF3 est\xE3o dispon\xEDveis com a aplica\xE7\xE3o instalada no ecr\xE3 principal (iOS 16.4 ou posterior).</p>' : "";
    const lista = n.recentes.slice(0, 15).map((a) => `<li><span class="notif-quando">${new Date(a.recebido).toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" })}</span> <b>${esc(hooks.nomeDe(a.por))}</b> ${n.tipo(a)} ${esc(fmtCurta(a.data))} \xB7 ${esc(n.descrever(a))}</li>`).join("");
    return `<h2 class="tit-seccao">Notifica\xE7\xF5es</h2>
    <section class="cartao">
      <label class="interruptor"><input type="checkbox" data-notif="app" ${n.app ? "checked" : ""}><span class="pista"></span><span>Avisar na aplica\xE7\xE3o quando outro utilizador acrescenta, altera ou remove valores</span></label>
      ${n.suportaSistema() ? `<label class="interruptor" style="margin-top:10px"><input type="checkbox" data-notif="sistema" ${n.sistema ? "checked" : ""}><span class="pista"></span><span>Notifica\xE7\xF5es do sistema com a aplica\xE7\xE3o em segundo plano</span></label>` : ""}
      <p class="info">Os avisos surgem enquanto a aplica\xE7\xE3o estiver aberta (incluindo noutra janela ou separador, com as notifica\xE7\xF5es do sistema ativas). Com a aplica\xE7\xE3o fechada n\xE3o h\xE1 avisos; as altera\xE7\xF5es aparecem ao reabri-la.${negadas ? " <b>O navegador bloqueou as notifica\xE7\xF5es deste endere\xE7o</b>: autorize-as nas defini\xE7\xF5es do navegador." : ""}</p>
      ${notaIos}
      <details class="notif-lista"><summary>Altera\xE7\xF5es recebidas nesta sess\xE3o (${n.recentes.length})</summary>
        ${lista ? `<ul>${lista}</ul>` : '<p class="info">Ainda n\xE3o chegaram altera\xE7\xF5es de outros utilizadores desde que abriu a aplica\xE7\xE3o.</p>'}
      </details>
    </section>`;
  }

  // src/sync.js
  var SERVICO = "mi";
  var JANELA_DIAS = 60;
  var ATRASO_ENVIO = 800;
  var MAX_CAMPOS_ENVIO = 6;
  var carregamentos = {};
  function carregarScript(src) {
    return carregamentos[src] || (carregamentos[src] = new Promise((res, rej) => {
      const s = document.createElement("script");
      s.src = src;
      s.onload = res;
      s.onerror = () => {
        delete carregamentos[src];
        rej(new Error(`N\xE3o foi poss\xEDvel carregar ${src}`));
      };
      document.head.appendChild(s);
    }));
  }
  var hooks2 = {
    render: () => {
    },
    renderRemoto: () => {
    },
    atualizarIndicadorNuvem: () => {
    },
    atualizarResumo: () => {
    },
    descarregarObsPendentes: () => {
    },
    aposSincronizar: () => {
    },
    aoLimpar: async () => {
    },
    plataforma: () => ({ so: "outro", nav: "outro" }),
    instalada: () => false
  };
  function configurarSync(h) {
    hooks2 = { ...hooks2, ...h };
  }
  var nomeDe = (email) => {
    const e = String(email || "").toLowerCase();
    return limparNome(Sync.nomes[e]) || e;
  };
  var Sync = {
    disponivel: false,
    pronto: false,
    fb: null,
    auth: null,
    db: null,
    user: null,
    acesso: "desconhecido",
    config: null,
    avisoRecusa: "",
    appCheck: "",
    // '' (por configurar), 'a-verificar', 'ok' ou 'erro'
    estado: "desligado",
    erro: "",
    cancelarDias: null,
    cancelarConfig: null,
    cancelarEstrutura: null,
    primeiraSincronizacao: true,
    ultimaSinc: null,
    remoto: /* @__PURE__ */ new Map(),
    buscados: /* @__PURE__ */ new Map(),
    filaEnvio: /* @__PURE__ */ new Map(),
    temporizadorEnvio: null,
    tentativas: /* @__PURE__ */ new Map(),
    falhasDia: /* @__PURE__ */ new Set(),
    enviosEmCurso: 0,
    _envioAtual: null,
    _reenviar: false,
    _geracao: 0,
    // muda em cada troca de sessão: invalida os envios da sessão anterior
    chaveSincTotal() {
      return `sincTotal:${this.email}`;
    },
    get email() {
      return (this.user?.email || "").toLowerCase();
    },
    get nomes() {
      const n = this.config?.nomes;
      return n && typeof n === "object" ? n : {};
    },
    get nomeProprio() {
      return limparNome(this.nomes[this.email]) || limparNome(this.user?.displayName || "") || this.email;
    },
    get admin() {
      return this.acesso === "autorizado" && !!this.config?.admins?.includes(this.email);
    },
    // Conta só de consulta: vê e exporta, mas não altera o registo.
    get leitor() {
      return this.acesso === "autorizado" && this.temPapel("leitores") && !this.temPapel("admins") && !this.temPapel("emails");
    },
    temPapel(lista, email = this.email) {
      return (this.config?.[lista] || []).some((x) => String(x).toLowerCase() === email);
    },
    get ativo() {
      return !!this.user && this.acesso === "autorizado";
    },
    get corte() {
      return somaDias(hojeIso(), -JANELA_DIAS);
    },
    // Alterações por enviar da conta atual (as de outras contas esperam que estas voltem a iniciar sessão).
    pendentesProprios() {
      return [...pendentesLocais.values()].filter((p) => !p.por || p.por === this.email);
    },
    porEnviar() {
      return this.leitor ? 0 : this.pendentesProprios().length;
    },
    async iniciar() {
      if (!window.FIREBASE_CONFIG) return;
      this.disponivel = true;
      hooks2.atualizarIndicadorNuvem();
      try {
        await carregarScript("lib/firebase-bundle.js");
        const F = this.fb = window.FB;
        const appFb = F.initializeApp(window.FIREBASE_CONFIG);
        if (window.FIREBASE_APPCHECK_SITE_KEY) {
          this.appCheck = "a-verificar";
          const ac = F.initializeAppCheck(appFb, { provider: new F.ReCaptchaEnterpriseProvider(window.FIREBASE_APPCHECK_SITE_KEY), isTokenAutoRefreshEnabled: true });
          F.getAppCheckToken(ac).then(() => {
            this.appCheck = "ok";
          }, (e) => {
            console.warn("App Check", e);
            this.appCheck = "erro";
          }).then(() => this.atualizarUI());
        }
        this.auth = F.getAuth(appFb);
        this.auth.languageCode = "pt-PT";
        this.db = F.initializeFirestore(appFb, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) });
        const q = new URLSearchParams(location.search);
        if (location.hostname === "localhost" && q.has("emulador")) {
          F.connectAuthEmulator(this.auth, "http://localhost:9099", { disableWarnings: true });
          F.connectFirestoreEmulator(this.db, "localhost", 8080);
          window.__entrarTeste = (email) => F.signInWithCredential(
            this.auth,
            F.GoogleAuthProvider.credential(JSON.stringify({ sub: email, email, email_verified: true, name: email }))
          );
        }
        F.onAuthStateChanged(this.auth, (u) => {
          this.user = u;
          this.desligar();
          if (u) this.verificarAcesso();
          this.pronto = true;
          this.atualizarUI();
        });
      } catch (e) {
        this.falha(e);
      }
    },
    refConfig() {
      return this.fb.doc(this.db, "servicos", SERVICO, "config", "acesso");
    },
    refEstrutura() {
      return this.fb.doc(this.db, "servicos", SERVICO, "config", "estrutura");
    },
    refDia(data) {
      return this.fb.doc(this.db, "servicos", SERVICO, "dias", data);
    },
    colAuditoria() {
      return this.fb.collection(this.db, "servicos", SERVICO, "auditoria");
    },
    colDias() {
      return this.fb.collection(this.db, "servicos", SERVICO, "dias");
    },
    verificarAcesso() {
      this.acesso = "desconhecido";
      this.estado = "a-ligar";
      this.cancelarConfig = this.fb.onSnapshot(this.refConfig(), { includeMetadataChanges: true }, (snap) => {
        if (snap.metadata.hasPendingWrites) return;
        if (!snap.exists()) {
          if (snap.metadata.fromCache) return;
          this.config = null;
          this.acesso = "sem-config";
          this.pararDias();
          this.desligarEstrutura();
        } else {
          const eraLeitor = this.acesso === "autorizado" ? this.leitor : null;
          this.config = snap.data();
          const lista = [...this.config.admins || [], ...this.config.emails || [], ...this.config.leitores || []].map((x) => String(x).toLowerCase());
          if (lista.includes(this.email)) {
            if (this.acesso !== "autorizado") {
              this.acesso = "autorizado";
              this.ligarEstrutura();
              this.ligarDias();
            } else if (eraLeitor !== this.leitor) this.mudouPapel();
          } else {
            this.acesso = "sem-acesso";
            this.pararDias();
            this.desligarEstrutura();
          }
        }
        this.erro = this.avisoRecusa || "";
        this.atualizarUI();
      }, (e) => {
        if (e.code === "permission-denied") {
          this.acesso = "sem-acesso";
          this.config = null;
          this.pararDias();
          this.desligarEstrutura();
          this.erro = "";
          this.estado = "desligado";
          this.atualizarUI();
        } else this.falha(e);
      });
    },
    // O administrador mudou o papel desta conta com a app aberta.
    mudouPapel() {
      if (this.leitor) {
        clearTimeout(this.temporizadorEnvio);
        this.filaEnvio.clear();
      } else if (!this.primeiraSincronizacao) this.reconciliarTudo();
      toast(this.leitor ? "A sua conta passou a ser s\xF3 de consulta." : "A sua conta j\xE1 pode registar valores.", 6e3);
      hooks2.render();
    },
    ligarEstrutura() {
      this.desligarEstrutura();
      let pronta;
      this._estruturaPronta = Promise.race([new Promise((r) => {
        pronta = r;
      }), new Promise((r) => setTimeout(r, 5e3))]);
      this.cancelarEstrutura = this.fb.onSnapshot(this.refEstrutura(), { includeMetadataChanges: true }, (snap) => {
        if (snap.metadata.hasPendingWrites) return;
        if (snap.exists()) {
          const antesAreas = new Set(AREAS.map((a) => a.id));
          const antes = new Set(ORDEM_ENF);
          aplicarEstrutura(snap.data(), true);
          AREAS.forEach((a) => {
            if (!antesAreas.has(a.id)) estado.exp.areas.add(a.id);
          });
          ORDEM_ENF.forEach((id) => {
            if (!antes.has(id)) estado.exp.enf.add(id);
          });
        } else if (!snap.metadata.fromCache) {
          aplicarEstrutura(null, false);
          try {
            localStorage.removeItem("estruturaLocal");
          } catch {
          }
        }
        if (!snap.metadata.fromCache || !navigator.onLine) pronta();
        hooks2.renderRemoto();
      }, (e) => {
        pronta();
        if (e.code !== "permission-denied") console.warn("Estrutura n\xE3o obtida", e);
      });
    },
    desligarEstrutura() {
      if (this.cancelarEstrutura) {
        this.cancelarEstrutura();
        this.cancelarEstrutura = null;
      }
    },
    // Lê e grava a estrutura numa transação: exige rede (não fica em fila) e nunca parte de uma cópia desatualizada.
    async _transacaoEstrutura(construir, aviso) {
      if (!this.admin) {
        toast("S\xF3 os administradores podem alterar a estrutura do Servi\xE7o");
        return false;
      }
      if (!navigator.onLine) {
        toast("\xC9 necess\xE1ria liga\xE7\xE3o \xE0 rede para alterar a estrutura ou o fecho de per\xEDodo. Nada foi alterado.", 6e3);
        return false;
      }
      const antesAreas = new Set(AREAS.map((a) => a.id));
      const antes = new Set(ORDEM_ENF);
      let conflito = false, payload;
      const F = this.fb;
      try {
        await this.fb.runTransaction(this.db, async (tx) => {
          const snap = await tx.get(this.refEstrutura());
          const servidor = snap.exists() ? snap.data() : {};
          payload = construir(servidor);
          conflito = !payload;
          if (conflito) {
            payload = servidor;
            return;
          }
          const txt = descreverAlteracoes(servidor, payload);
          if (!txt.length) return;
          const ref = F.doc(this.colAuditoria());
          payload.aud = ref.id;
          tx.set(this.refEstrutura(), payload);
          tx.set(ref, this.entradaAuditoria("estrutura", txt.join("\n")));
        });
      } catch (e) {
        this.falha(e);
        return false;
      }
      aplicarEstrutura(payload, true);
      AREAS.forEach((a) => {
        if (!antesAreas.has(a.id)) estado.exp.areas.add(a.id);
      });
      ORDEM_ENF.forEach((id) => {
        if (!antes.has(id)) estado.exp.enf.add(id);
      });
      toast(conflito ? "Outro administrador alterou entretanto a estrutura. J\xE1 v\xEA a vers\xE3o atual: confirme-a e repita a altera\xE7\xE3o." : aviso, conflito ? 8e3 : void 0);
      hooks2.render();
      return !conflito;
    },
    // Áreas e enfermarias. A data de fecho é sempre a do servidor.
    guardarEstrutura(enfermarias = ENF_LISTA, areas = AREAS) {
      const base = assinaturaEstrutura(ENF_LISTA, AREAS);
      return this._transacaoEstrutura((srv) => assinaturaEstrutura(srv.enfermarias, srv.areas) === base ? payloadEstrutura(enfermarias, srv.fechadosAte || null, areas) : null, "Estrutura do Servi\xE7o guardada");
    },
    // Fecho de período. As áreas e as enfermarias são sempre as do servidor.
    definirFechoPeriodo(data) {
      return this._transacaoEstrutura(
        (srv) => payloadEstrutura(srv.enfermarias || [], data || null, srv.areas || []),
        data ? `Per\xEDodo fechado at\xE9 ${fmtCurta(data)}` : "Per\xEDodo reaberto"
      );
    },
    /* ---------- Histórico da administração ---------- */
    entradaAuditoria(tipo, txt) {
      return { quando: this.fb.serverTimestamp(), por: this.email, tipo, txt: txt.length > 1500 ? `${txt.slice(0, 1499)}\u2026` : txt };
    },
    async gravarAcesso(corpo, tipo, txt) {
      const lote = this.fb.writeBatch(this.db);
      lote.set(this.refConfig(), corpo, { merge: true });
      lote.set(this.fb.doc(this.colAuditoria()), this.entradaAuditoria(tipo, txt));
      await lote.commit();
    },
    async auditoria(max = 200) {
      const F = this.fb;
      const snap = await F.getDocs(F.query(this.colAuditoria(), F.orderBy("quando", "desc"), F.limit(max)));
      if (snap.metadata.fromCache && !navigator.onLine) throw new Error("sem rede");
      return snap.docs.map((d) => {
        const x = d.data();
        return { ts: x.quando?.toMillis?.() || 0, por: x.por, tipo: x.tipo, txt: x.txt };
      });
    },
    // Há algum valor nestes campos, em qualquer data do registo partilhado? (null = não foi possível saber)
    async temValoresRemotos(campos) {
      if (!navigator.onLine) return null;
      try {
        const snap = await this.fb.getDocs(this.colDias());
        if (snap.metadata.fromCache) return null;
        return snap.docs.some((d) => campos.some((c) => {
          const v = d.data().campos?.[c]?.v;
          return v !== null && v !== void 0;
        }));
      } catch (e) {
        console.warn(e);
        return null;
      }
    },
    async tornarAdmin() {
      try {
        await this.fb.setDoc(this.refConfig(), { admins: [this.email], emails: [] });
        toast("Ficou como administrador do acesso");
        this.fb.setDoc(this.fb.doc(this.colAuditoria()), this.entradaAuditoria("acesso", `Acesso configurado; administrador: ${this.email}`)).catch((e) => console.warn(e));
      } catch (e) {
        this.falha(e);
      }
    },
    async alterarLista(lista, email, adicionar, nome = null) {
      email = email.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        toast("E-mail inv\xE1lido");
        return;
      }
      const atual = (this.config?.[lista] || []).map((x) => String(x).toLowerCase());
      if (adicionar && atual.includes(email)) {
        toast("Esse e-mail j\xE1 consta da lista");
        return;
      }
      if (adicionar && lista === "leitores" && this.temPapel("admins", email)) {
        toast("Essa conta \xE9 de administrador: retire-a primeiro dessa lista", 5e3);
        return;
      }
      if (!adicionar && lista === "admins" && atual.filter((x) => x !== email).length === 0) {
        toast("Tem de existir pelo menos um administrador");
        return;
      }
      const F = this.fb;
      const corpo = { [lista]: adicionar ? F.arrayUnion(email) : F.arrayRemove(email) };
      nome = limparNome(nome);
      if (adicionar && nome) corpo.nomes = { [email]: nome };
      const trocas = !adicionar ? [] : (lista === "leitores" ? ["emails"] : ["leitores"]).filter((l) => this.temPapel(l, email));
      trocas.forEach((l) => {
        corpo[l] = F.arrayRemove(email);
      });
      if (!adicionar && !["admins", "emails", "leitores"].some((l) => l !== lista && this.temPapel(l, email)) && this.nomes[email]) corpo.nomes = { [email]: F.deleteField() };
      try {
        const papel = { admins: "administrador", emails: "utilizador", leitores: "consulta" }[lista];
        await this.gravarAcesso(corpo, "acesso", adicionar ? `Acesso de ${papel} concedido a ${email}${nome ? ` (${nome})` : ""}` : `Acesso de ${papel} retirado a ${email}`);
        toast(adicionar ? "Acesso concedido" : "Acesso retirado");
      } catch (e) {
        this.falha(e);
      }
    },
    async definirNome(email, nome) {
      const F = this.fb;
      nome = limparNome(nome);
      try {
        const antes = limparNome(this.nomes[email]);
        await this.gravarAcesso({ nomes: { [email]: nome ?? F.deleteField() } }, "nome", `Nome de ${email}: ${antes ? `\xAB${antes}\xBB` : "sem nome"} \u2192 ${nome ? `\xAB${nome}\xBB` : "sem nome"}`);
        toast(nome ? "Nome guardado" : "Nome removido");
      } catch (e) {
        this.falha(e);
      }
    },
    async ligarDias() {
      const F = this.fb;
      this.pararDias();
      this.estado = "a-ligar";
      this.primeiraSincronizacao = true;
      const geracao = this._geracao;
      await this._estruturaPronta;
      if (this._geracao !== geracao || !this.ativo) return;
      const chaveTotal = this.chaveSincTotal();
      if (localStorage.getItem("sincTotal") === "1" && !localStorage.getItem(chaveTotal)) {
        localStorage.setItem(chaveTotal, "1");
      }
      if (localStorage.getItem(chaveTotal) !== "1") {
        try {
          const snap = await F.getDocs(this.colDias());
          if (!snap.metadata.fromCache) {
            let mudou = false;
            snap.forEach((d) => {
              if (this.aplicarRemoto(d.data(), d.id, null, true)) mudou = true;
            });
            localStorage.setItem(chaveTotal, "1");
            if (mudou) hooks2.renderRemoto();
          }
        } catch (e) {
          console.warn("Hist\xF3rico completo n\xE3o obtido", e);
        }
      }
      const q = F.query(this.colDias(), F.where("data", ">=", this.corte));
      this.cancelarDias = F.onSnapshot(q, { includeMetadataChanges: true }, (snap) => {
        let mudou = false;
        const alteracoes = !this.primeiraSincronizacao && !snap.metadata.fromCache ? [] : null;
        const confirmado = !snap.metadata.hasPendingWrites && !snap.metadata.fromCache;
        snap.docChanges().forEach((ch) => {
          if (ch.type === "removed") return;
          if (this.aplicarRemoto(ch.doc.data(), ch.doc.id, alteracoes, confirmado)) mudou = true;
        });
        if (alteracoes && alteracoes.length) Notificacoes.registar(alteracoes);
        if (this.primeiraSincronizacao && !snap.metadata.fromCache) {
          this.primeiraSincronizacao = false;
          this.reconciliarTudo();
          setTimeout(() => hooks2.aposSincronizar(), 1500);
        }
        this.estado = !navigator.onLine ? "sem-rede" : snap.metadata.hasPendingWrites || this.filaEnvio.size || this.enviosEmCurso > 0 || this.porEnviar() > 0 ? "pendente" : snap.metadata.fromCache ? "sem-rede" : "sincronizado";
        if (this.estado === "sincronizado") this.ultimaSinc = /* @__PURE__ */ new Date();
        if (this.avisoRecusa) {
          this.estado = "erro";
          this.erro = this.avisoRecusa;
        } else if (this.estado !== "erro") this.erro = "";
        if (mudou) hooks2.renderRemoto();
        else hooks2.atualizarIndicadorNuvem();
      }, (e) => {
        this.cancelarDias = null;
        if (e.code === "permission-denied" && this.acesso === "autorizado") setTimeout(() => {
          if (this.acesso === "autorizado" && !this.cancelarDias) this.ligarDias();
        }, 3e3);
        this.falha(e);
      });
    },
    // Meses do período, anteriores à janela em escuta, ainda não confirmados com o servidor.
    mesesPorObter(de, ate) {
      const corte = this.corte;
      if (de >= corte) return [];
      const fim = ate < corte ? ate : somaDias(corte, -1);
      const meses = [];
      const agora = Date.now();
      const TTL_MES = 5 * 6e4;
      for (let d = `${de.slice(0, 7)}-01`; d <= fim; ) {
        const m = d.slice(0, 7);
        const tBuscado = this.buscados.get(m) || 0;
        if (agora - tBuscado > TTL_MES) meses.push(m);
        const [y, mm] = m.split("-").map(Number);
        d = iso(new Date(y, mm, 1));
      }
      return meses;
    },
    // Com sessão iniciada: os dados do período podem estar incompletos ou desatualizados neste dispositivo?
    periodoPorConfirmar(de, ate) {
      if (!this.user || this.acesso === "sem-acesso" || this.acesso === "sem-config") return false;
      if (!this.ativo || !navigator.onLine || this.estado === "sem-rede") return true;
      return ate >= this.corte && this.primeiraSincronizacao || this.mesesPorObter(de, ate).length > 0;
    },
    async garantirPeriodo(de, ate) {
      if (!this.ativo) return false;
      const meses = this.mesesPorObter(de, ate);
      if (!meses.length) return false;
      const F = this.fb;
      try {
        const snap = await F.getDocs(F.query(this.colDias(), F.where("data", ">=", `${meses[0]}-01`), F.where("data", "<=", `${meses[meses.length - 1]}-31`)));
        let mudou = false;
        const confirmado = !snap.metadata.fromCache;
        snap.forEach((d) => {
          if (this.aplicarRemoto(d.data(), d.id, null, confirmado)) mudou = true;
        });
        if (confirmado) {
          const tsBusca = Date.now();
          meses.forEach((m) => this.buscados.set(m, tsBusca));
        }
        return mudou;
      } catch (e) {
        console.warn("Per\xEDodo antigo n\xE3o obtido", e);
        return false;
      }
    },
    pararDias() {
      if (this.cancelarDias) {
        this.cancelarDias();
        this.cancelarDias = null;
      }
      this.estado = this.user ? this.estado : "desligado";
    },
    desligarConfig() {
      if (this.cancelarConfig) {
        this.cancelarConfig();
        this.cancelarConfig = null;
      }
    },
    desligar() {
      this.pararDias();
      this.desligarConfig();
      this.desligarEstrutura();
      this._geracao++;
      clearTimeout(this.temporizadorEnvio);
      this.filaEnvio.clear();
      this._envioAtual = null;
      this._reenviar = false;
      this.enviosEmCurso = 0;
      this.acesso = "desconhecido";
      this.config = null;
      this.estado = "desligado";
      this.erro = "";
      this.avisoRecusa = "";
      this.remoto.clear();
      this.buscados.clear();
      this.tentativas.clear();
      this.falhasDia.clear();
    },
    aplicarRemoto(d, id, alteracoes = null, confirmado = true) {
      if (!d || typeof d.data !== "string" || lerDataTexto(d.data) !== d.data || id && id !== d.data || !d.campos) return false;
      const conhecidos = confirmado ? { ...this.remoto.get(d.data) || {} } : null;
      const m = obterMeta(d.data);
      const atual = dados.get(d.data);
      const rec = novoRec(d.data, atual);
      let mudou = false;
      const avisos = [];
      for (const [c, info] of Object.entries(d.campos)) {
        if (!campoValido(c) || !info) continue;
        const ts = tsNum(info.ts);
        const v = valorValido(c, info.v);
        const por = typeof info.por === "string" ? info.por : "";
        if (confirmado) {
          conhecidos[c] = { v, ts, por };
          const pend = pendentesLocais.get(chavePendente(d.data, c));
          if (pend && ts >= pend.ts) limparPendentes([pend]);
        }
        verTs(ts);
        if (ts > tsNum(m.ts[c])) {
          const anterior = valorCampo(atual, c);
          if (anterior !== v && this.email && m.por[c] === this.email && por && por !== this.email) avisos.push(`${rotuloCampo(c)}: ${fmtNum(anterior)} \u2192 ${fmtNum(v)}, por ${nomeDe(por)}`);
          if (alteracoes && anterior !== v && por && por !== this.email) alteracoes.push({ data: d.data, c, anterior, v, por, ts });
          definirValorCampo(rec, c, v);
          m.ts[c] = ts;
          m.por[c] = por;
          mudou = true;
        }
      }
      if (confirmado) this.remoto.set(d.data, conhecidos);
      if (mudou) {
        rec.atualizado = new Date(Math.max(...Object.values(m.ts).map(tsNum))).toISOString();
        guardarMeta(d.data, m);
        gravarLocal(rec);
        if (avisos.length && alteracoes) alteracoes.avisoProprio = true;
        if (avisos.length) toast(`Valor que registou foi alterado: ${avisos[0]}${avisos.length > 1 ? ` (e mais ${avisos.length - 1})` : ""}`, 6e3);
      }
      return mudou;
    },
    pendentes(datas) {
      const proprios = [], semAutor = [];
      for (const data of datas) {
        const m = meta.get(data);
        if (!m) continue;
        const rc = this.remoto.get(data) || {};
        for (const [c, t] of Object.entries(m.ts)) {
          const ts = tsNum(t);
          if (rc[c] && rc[c].ts >= ts) continue;
          const item = { data, c, ts, v: valorCampo(dados.get(data), c) };
          if (m.por[c] === this.email) proprios.push(item);
          else if (!m.por[c]) semAutor.push(item);
        }
      }
      return { proprios, semAutor };
    },
    async reconciliarTudo() {
      const corte = this.corte;
      const propriosMap = /* @__PURE__ */ new Map();
      const jaConfirmados = [];
      for (const p of pendentesLocais.values()) {
        const rc = this.remoto.get(p.data) || {};
        if (rc[p.c] && rc[p.c].ts >= p.ts) {
          jaConfirmados.push(p);
          continue;
        }
        if (!p.por || p.por === this.email) propriosMap.set(p.chave, p);
      }
      if (jaConfirmados.length) limparPendentes(jaConfirmados);
      const datasJanela = [...meta.keys()].filter((d) => d >= corte);
      const { proprios, semAutor } = this.pendentes(datasJanela);
      proprios.forEach((p) => {
        const ch = chavePendente(p.data, p.c);
        if (!propriosMap.has(ch)) {
          propriosMap.set(ch, p);
          marcarPendente(p.data, p.c, p.v, p.ts, this.email);
        }
      });
      const semAutorMap = new Map(semAutor.map((p) => [chavePendente(p.data, p.c), p]));
      for (const p of pendentesLocais.values()) {
        if (!p.por && !semAutorMap.has(p.chave)) semAutorMap.set(p.chave, p);
      }
      const listaSemAutor = [...semAutorMap.values()];
      if (this.leitor) {
        listaSemAutor.forEach((p) => marcarPendente(p.data, p.c, p.v, p.ts, ""));
        if (this.pendentesProprios().length) hooks2.renderRemoto();
        return;
      }
      for (const p of propriosMap.values()) this.agendar(p.data, p.c, p.v, p.ts, true);
      if (listaSemAutor.length) {
        const dias = [...new Set(listaSemAutor.map((p) => p.data))].sort();
        const ok = await confirmar({
          titulo: "Altera\xE7\xF5es feitas sem sess\xE3o",
          texto: `${listaSemAutor.length === 1 ? "Existe" : "Existem"} ${pl(listaSemAutor.length, "altera\xE7\xE3o feita", "altera\xE7\xF5es feitas")} neste dispositivo sem sess\xE3o autorizada (${dias.length > 4 ? `${dias.length} dias, de ${fmtCurta(dias[0])} a ${fmtCurta(dias[dias.length - 1])}` : dias.map(fmtCurta).join(", ")}). Pretende envi\xE1-las para o registo partilhado em seu nome? Se escolher \xABDescartar\xBB, estes valores s\xE3o substitu\xEDdos pelos do registo partilhado.`,
          ok: "Enviar",
          cancelar: "Descartar"
        });
        if (ok) {
          listaSemAutor.forEach((p) => {
            const m = obterMeta(p.data);
            m.por[p.c] = this.email;
            guardarMeta(p.data, m);
            const ts = Math.max(p.ts, 1);
            marcarPendente(p.data, p.c, p.v, ts, this.email);
            this.agendar(p.data, p.c, p.v, ts, true);
          });
        } else {
          const porDia = /* @__PURE__ */ new Map();
          listaSemAutor.forEach((p) => {
            if (!porDia.has(p.data)) porDia.set(p.data, []);
            porDia.get(p.data).push(p.c);
          });
          for (const [data, campos] of porDia) {
            const rc = this.remoto.get(data) || {};
            const m = obterMeta(data);
            const rec = novoRec(data, dados.get(data));
            campos.forEach((c) => {
              definirValorCampo(rec, c, rc[c] ? rc[c].v : null);
              m.ts[c] = rc[c] ? rc[c].ts : 0;
              m.por[c] = rc[c] ? rc[c].por : "";
            });
            guardarMeta(data, m);
            gravarLocal(rec);
          }
          limparPendentes(listaSemAutor);
          hooks2.render();
        }
      }
      this.enviarAgora();
    },
    agendar(data, c, v, ts, imediato = false) {
      if (!this.ativo || this.leitor) return;
      if (!this.filaEnvio.has(data)) this.filaEnvio.set(data, {});
      this.filaEnvio.get(data)[c] = { v, ts, por: this.email };
      clearTimeout(this.temporizadorEnvio);
      if (!imediato) this.temporizadorEnvio = setTimeout(() => this.enviarAgora(), ATRASO_ENVIO);
      this.estado = navigator.onLine ? "pendente" : "sem-rede";
      hooks2.atualizarIndicadorNuvem();
    },
    enviarAgora() {
      clearTimeout(this.temporizadorEnvio);
      if (!this.ativo || this.leitor) return Promise.resolve();
      if (this._envioAtual) {
        if (this.filaEnvio.size) this._reenviar = true;
        return this._envioAtual;
      }
      if (!this.filaEnvio.size) return Promise.resolve();
      const geracao = this._geracao;
      const envio = (async () => {
        const F = this.fb;
        do {
          this._reenviar = false;
          const fila = [...this.filaEnvio.entries()];
          this.filaEnvio.clear();
          for (const [data, todos] of fila) {
            const entradas = Object.entries(todos);
            let diaOk = true;
            for (let i = 0; i < entradas.length; i += MAX_CAMPOS_ENVIO) {
              if (this._geracao !== geracao) return;
              if (!this.ativo || this.leitor) {
                diaOk = false;
                break;
              }
              const parte = entradas.slice(i, i + MAX_CAMPOS_ENVIO);
              const campos = Object.fromEntries(parte);
              const lote = F.writeBatch(this.db);
              lote.set(this.refDia(data), { data, alt: Object.keys(campos), campos }, { merge: true });
              for (const [c, info] of parte) {
                lote.set(F.doc(F.collection(this.db, "servicos", SERVICO, "historico")), { data, campo: c, v: info.v, ts: info.ts, por: info.por });
              }
              this.enviosEmCurso++;
              try {
                await lote.commit();
                limparPendentes(parte.map(([c, info]) => ({ data, c, ts: info.ts })));
              } catch (e) {
                diaOk = false;
                if (this._geracao !== geracao) return;
                this.recusado(data, parte, e);
                break;
              } finally {
                if (this._geracao === geracao) this.enviosEmCurso--;
              }
            }
            if (this._geracao !== geracao) return;
            if (diaOk) {
              this.tentativas.delete(data);
              this.falhasDia.delete(data);
              if (this.avisoRecusa && !this.tentativas.size && !this.falhasDia.size && !this.pendentesProprios().length) {
                this.avisoRecusa = "";
                this.erro = "";
              }
            }
          }
        } while (this._reenviar || this.filaEnvio.size);
        if (this.ativo) {
          if (this.avisoRecusa) {
            this.estado = "erro";
            this.erro = this.avisoRecusa;
          } else if (!navigator.onLine) this.estado = "sem-rede";
          else if (this.porEnviar()) this.estado = "pendente";
          else {
            this.estado = "sincronizado";
            this.ultimaSinc = /* @__PURE__ */ new Date();
          }
          this.atualizarUI();
        }
      })().finally(() => {
        if (this._envioAtual === envio) this._envioAtual = null;
      });
      this._envioAtual = envio;
      return envio;
    },
    recusado(data, parte, e) {
      console.warn("Escrita recusada", data, e);
      const n = (this.tentativas.get(data) || 0) + 1;
      this.tentativas.set(data, n);
      if (e.code !== "permission-denied") {
        this.falha(e);
        return;
      }
      const fechado = diaFechado(data) && !this.admin;
      if (fechado || n > 2) {
        this.falhasDia.add(data);
        this.avisoRecusa = fechado ? `As altera\xE7\xF5es feitas neste dispositivo em ${fmtCurta(data)} n\xE3o foram partilhadas, porque o per\xEDodo at\xE9 ${fmtCurta(estadoEstrutura.fechadosAte)} foi entretanto fechado. Pe\xE7a a um administrador que o reabra e toque em \xABSincronizar agora\xBB, ou reponha os valores do servidor em Defini\xE7\xF5es \u2192 Conta e sincroniza\xE7\xE3o.` : "Algumas altera\xE7\xF5es deste dispositivo foram recusadas pelo servidor e n\xE3o est\xE3o partilhadas. Confirme que a data e a hora do dispositivo est\xE3o certas (acerto autom\xE1tico) e volte a editar os valores ou reponha os valores do servidor em Defini\xE7\xF5es \u2192 Conta e sincroniza\xE7\xE3o.";
        this.erro = this.avisoRecusa;
        this.estado = "erro";
        toast(this.erro, 8e3);
        this.atualizarUI();
        return;
      }
      setTimeout(async () => {
        if (!this.ativo) return;
        try {
          const F = this.fb;
          const snap = await F.getDocs(F.query(this.colDias(), F.where("data", "==", data)));
          const confirmado = !snap.metadata.fromCache;
          snap.forEach((d) => {
            if (this.aplicarRemoto(d.data(), d.id, null, confirmado)) hooks2.renderRemoto();
          });
        } catch (err) {
          console.warn(err);
        }
        const pendsDia = [...pendentesLocais.values()].filter((p) => p.data === data && (!p.por || p.por === this.email));
        if (!pendsDia.length) {
          this.tentativas.delete(data);
          return;
        }
        const m = obterMeta(data);
        pendsDia.forEach((p) => {
          const tsNovo = relogio();
          m.ts[p.c] = tsNovo;
          m.por[p.c] = this.email;
          marcarPendente(data, p.c, p.v, tsNovo, this.email);
          this.agendar(data, p.c, p.v, tsNovo, true);
        });
        guardarMeta(data, m);
        this.enviarAgora();
      }, 1500);
    },
    async reporServidor() {
      if (!this.ativo) return;
      const dias = /* @__PURE__ */ new Set([...this.falhasDia, ...this.pendentesProprios().map((p) => p.data)]);
      if (!dias.size) return;
      const F = this.fb;
      try {
        for (const data of dias) {
          const snap = await F.getDocs(F.query(this.colDias(), F.where("data", "==", data)));
          const rc = {};
          snap.forEach((d) => {
            const obj = d.data();
            if (obj && obj.campos) Object.entries(obj.campos).forEach(([c, info]) => {
              if (campoValido(c) && info) rc[c] = { v: valorValido(c, info.v), ts: tsNum(info.ts), por: typeof info.por === "string" ? info.por : "" };
            });
          });
          this.remoto.set(data, rc);
          const rec = novoRec(data, dados.get(data));
          const m = obterMeta(data);
          for (const p of this.pendentesProprios().filter((x) => x.data === data)) {
            if (rc[p.c]) {
              definirValorCampo(rec, p.c, rc[p.c].v);
              m.ts[p.c] = rc[p.c].ts;
              m.por[p.c] = rc[p.c].por;
            } else {
              definirValorCampo(rec, p.c, null);
              delete m.ts[p.c];
              delete m.por[p.c];
            }
            pendentesLocais.delete(p.chave);
            if (BD.db) BD.apagar(p.chave, "pendentes").catch(erroGravacaoLocal);
          }
          guardarMeta(data, m);
          gravarLocal(rec);
          this.tentativas.delete(data);
          this.falhasDia.delete(data);
        }
        this.avisoRecusa = "";
        this.erro = "";
        this.estado = navigator.onLine ? "sincronizado" : "sem-rede";
        toast("Valores repostos a partir do registo partilhado");
        hooks2.render();
      } catch (e) {
        this.falha(e);
      }
    },
    sincronizarAgora() {
      if (!this.ativo || this.leitor) return;
      for (const p of pendentesLocais.values()) {
        if (!p.por || p.por === this.email) this.agendar(p.data, p.c, p.v, p.ts, true);
      }
      this.enviarAgora();
    },
    async historico(data) {
      const F = this.fb;
      const snap = await F.getDocs(F.query(F.collection(this.db, "servicos", SERVICO, "historico"), F.where("data", "==", data)));
      const itens = [];
      snap.forEach((d) => {
        const h = d.data();
        if (campoValido(h.campo)) itens.push({ ...h, ts: tsNum(h.ts) });
      });
      return itens.sort((a, b) => b.ts - a.ts);
    },
    async entrarGoogle() {
      const F = this.fb;
      const prov = new F.GoogleAuthProvider();
      prov.setCustomParameters({ prompt: "select_account", hl: "pt-PT" });
      const iosInstalada = hooks2.plataforma().so === "ios" && hooks2.instalada();
      try {
        await F.signInWithPopup(this.auth, prov);
      } catch (e) {
        if (iosInstalada && e.code !== "auth/cancelled-popup-request") {
          this.erro = "O in\xEDcio de sess\xE3o n\xE3o foi conclu\xEDdo. Tente de novo; se voltar a falhar no iPhone/iPad, abra o endere\xE7o da app diretamente no Safari e inicie l\xE1 a sess\xE3o.";
          toast(this.erro, 9e3);
          this.atualizarUI();
          return;
        }
        if (e.code === "auth/popup-closed-by-user" || e.code === "auth/cancelled-popup-request") return;
        if (e.code === "auth/popup-blocked" || e.code === "auth/operation-not-supported-in-this-environment") {
          this.erro = "N\xE3o foi poss\xEDvel abrir a janela de in\xEDcio de sess\xE3o. Autorize janelas pop-up para este endere\xE7o e tente de novo.";
          toast(this.erro, 6e3);
          this.atualizarUI();
          return;
        }
        this.falha(e);
      }
    },
    async sair(limpar) {
      const emailAntigo = this.email;
      hooks2.descarregarObsPendentes();
      if (this.ativo) {
        await Promise.race([this.enviarAgora(), new Promise((r) => setTimeout(r, 4e3))]);
      }
      this.desligar();
      await this.fb.signOut(this.auth);
      if (limpar) {
        try {
          await this.fb.terminate(this.db);
          await this.fb.clearIndexedDbPersistence(this.db);
        } catch (e) {
          console.warn(e);
        }
        await BD.limpar();
        await BD.limpar("meta");
        await BD.limpar("pendentes");
        dados.clear();
        meta.clear();
        pendentesLocais.clear();
        await hooks2.aoLimpar();
        localStorage.removeItem("sincTotal");
        if (emailAntigo) localStorage.removeItem(`sincTotal:${emailAntigo}`);
        canal?.postMessage({ tipo: "limpar" });
        toast("Sess\xE3o terminada e dados deste dispositivo apagados");
        setTimeout(() => location.reload(), 800);
      }
    },
    atualizarUI() {
      if (estado.tab === "definicoes") hooks2.renderRemoto();
      else {
        hooks2.atualizarIndicadorNuvem();
        if (estado.tab === "registo") hooks2.atualizarResumo();
      }
    },
    falha(e) {
      console.error(e);
      const msgs = {
        "auth/network-request-failed": "Sem liga\xE7\xE3o \xE0 rede.",
        "auth/unauthorized-domain": "Este endere\xE7o n\xE3o est\xE1 autorizado no projeto Firebase (Authentication \u2192 Defini\xE7\xF5es \u2192 Dom\xEDnios autorizados).",
        "auth/operation-not-allowed": "O in\xEDcio de sess\xE3o com Google n\xE3o est\xE1 ativado no projeto Firebase.",
        "auth/too-many-requests": "Demasiadas tentativas. Tente mais tarde.",
        "unavailable": "Sem liga\xE7\xE3o ao servidor. Tente de novo quando houver rede.",
        "permission-denied": `Acesso recusado pelas regras de seguran\xE7a do Firestore.${this.admin ? " Confirme na consola do Firebase que est\xE3o publicadas as regras da vers\xE3o 2.5." : ""}`
      };
      this.erro = msgs[e && e.code] || `Erro de sincroniza\xE7\xE3o${e && e.code ? ` (${e.code})` : ""}.`;
      if (e && e.code === "permission-denied") this.estado = "erro";
      toast(this.erro);
      this.atualizarUI();
    }
  };
  function erroGravacaoLocal(e) {
    console.error(e);
    toast("Erro ao guardar os dados");
  }

  // src/exportar.js
  var onDescarregarObs = () => {
  };
  var onRender = () => {
  };
  function configurarExportar({ descarregarObsPendentes: descarregarObsPendentes2, render: render2 }) {
    onDescarregarObs = descarregarObsPendentes2;
    onRender = render2;
  }
  var podePartilhar = (() => {
    try {
      return !!(navigator.canShare && navigator.canShare({ files: [new File(["x"], "x.txt", { type: "text/plain" })] }));
    } catch {
      return false;
    }
  })();
  function construirTabela(f, ind = "alt") {
    const datasValidas = [];
    if (f.de <= f.ate && periodoValido(f)) {
      for (let d = f.de; d <= f.ate; d = somaDias(d, 1)) datasValidas.push(d);
    }
    const areasVis = areasDoPeriodo(datasValidas, dados);
    const areas = areasVis.filter((a) => f.areas.has(a.id));
    const grupos = areas.map((a) => ({
      area: a,
      enf: enfermariasDoPeriodo(a, datasValidas, dados).filter(([id]) => f.enf.has(id))
    }));
    const todas = areas.length === areasVis.length;
    const rotTotal = todas ? "Total do Servi\xE7o" : "Total das \xE1reas selecionadas";
    const vezes = /* @__PURE__ */ new Map();
    grupos.forEach((g) => g.enf.forEach(([id]) => vezes.set(id, (vezes.get(id) || 0) + 1)));
    const colunas = [];
    grupos.forEach((g) => {
      g.enf.forEach(([id, nome]) => colunas.push({ rot: vezes.get(id) > 1 ? `${nome} (${g.area.nome})` : nome, tipo: "enf", id, area: g.area }));
      colunas.push({ rot: `Total ${g.area.nome}`, tipo: "area", id: g.area.id, area: g.area });
    });
    colunas.push({ rot: rotTotal, tipo: "total" });
    const nomeInd = IND[ind].nome;
    const linhas = [];
    let nComRegisto = 0, nExcluidos = 0;
    for (const d of datasValidas) {
      const rec0 = dados.get(d);
      const er = estadoRegisto(rec0);
      const obs = areas.filter((a) => obsArea(rec0, a)).map((a) => `${a.nome}: ${obsArea(rec0, a)}`).join("; ");
      const rec = er.cls === "vazio" && !obs ? null : rec0;
      if (er.cls !== "vazio") nComRegisto++;
      if (!rec && !f.vazios) continue;
      if (er.cls === "parcial" && f.excluirIncompletos) {
        nExcluidos++;
        continue;
      }
      const valores = colunas.map((c) => {
        if (!rec || er.cls === "vazio") return null;
        if (c.tipo === "enf") return valorEnfNaArea(rec, c.id, c.area, ind);
        if (c.tipo === "area") return totalArea(rec, c.area, ind);
        return totalServico(rec, areas, ind);
      });
      const manuais = colunas.map((c) => c.tipo === "area" && manualArea(rec, c.area, ind) !== null);
      const notas = areas.filter((a) => manualArea(rec, a, ind) !== null).map((a) => {
        const s = somaArea(rec, a, ind);
        return `${a.nome} (${nomeInd.toLowerCase()}): total introduzido manualmente${s !== null && s !== manualArea(rec, a, ind) ? ` (soma das enfermarias: ${s})` : ""}`;
      }).join("; ");
      linhas.push({ data: d, valores, manuais, notas, obs, estado: er });
    }
    const agrega = (media) => colunas.map((_, i) => {
      let s = 0, n = 0;
      linhas.forEach((l) => {
        const v = l.valores[i];
        if (v !== null) {
          s += v;
          n++;
        }
      });
      return n ? media ? Math.round(s / n * 10) / 10 : s : null;
    });
    const somas = agrega(false), medias = agrega(true);
    const temNotas = linhas.some((l) => l.notas);
    const temIncompletos = linhas.some((l) => l.estado.cls === "parcial");
    const temObs = linhas.some((l) => l.obs);
    return { ind, nomeInd, areas, grupos, colunas, linhas, somas, medias, rotTotal, temNotas, temObs, nComRegisto, nExcluidos, temIncompletos };
  }
  var rotEstado = (l) => l.estado.cls === "vazio" ? "Sem registo" : l.estado.txt;
  function construirTabelas(f) {
    return INDICADORES.filter((i) => f.ind.has(i.k)).map((i) => construirTabela(f, i.k));
  }
  function descricaoFiltros(f, t) {
    const areas = t.areas.map((a) => a.nome).join(", ") || "\u2014";
    const enf = [...new Map(t.grupos.flatMap((g) => g.enf.map((e) => [e[0], e[1]]))).values()];
    const enfTxt = enf.length === ORDEM_ENF.length ? "todas" : enf.join(", ") || "nenhuma (apenas totais de \xE1rea)";
    const ind = INDICADORES.filter((i) => f.ind.has(i.k)).map((i) => i.nome).join(", ");
    return { periodo: `${fmtCurta(f.de)} a ${fmtCurta(f.ate)}`, areas, enf: enfTxt, ind };
  }
  var AVISO_POR_CONFIRMAR = "Ficheiro gerado sem liga\xE7\xE3o ao registo partilhado: podem faltar dias ou altera\xE7\xF5es de outros utilizadores.";
  async function aceitarPorConfirmar() {
    return confirmar({
      titulo: "Dados por confirmar",
      texto: "N\xE3o foi poss\xEDvel confirmar todos os dias deste per\xEDodo com o registo partilhado. O ficheiro ter\xE1 apenas o que existe neste dispositivo e levar\xE1 um aviso: podem faltar dias ou altera\xE7\xF5es de outros utilizadores. Pretende ger\xE1-lo mesmo assim?",
      ok: "Gerar com aviso"
    });
  }
  var nomeFicheiro = (f, ext) => `altas_medicina_interna_${f.de}_a_${f.ate}.${ext}`;
  var resumoComCamas = (ts) => ts.some((t) => t.ind === "alt") && ts[0].colunas.some((c) => c.tipo === "enf" && lotacaoEnf(c.id));
  function linhasResumo(ts) {
    const base = ts[0];
    const tAlt = ts.find((t) => t.ind === "alt");
    const comCamas = resumoComCamas(ts);
    return base.colunas.map((c, i) => ({
      rot: c.tipo === "enf" ? [c.area.nome, c.rot] : c.tipo === "area" ? [c.area.nome, "Total da \xE1rea"] : [base.rotTotal, ""],
      totais: ts.map((t) => t.somas[i]),
      dias: base.linhas.filter((l, j) => ts.some((t) => t.linhas[j].valores[i] !== null)).length,
      mediaAlt: tAlt ? tAlt.medias[i] : null,
      camas: comCamas && c.tipo === "enf" ? lotacaoEnf(c.id) : null,
      porCama: comCamas && c.tipo === "enf" && lotacaoEnf(c.id) && tAlt.somas[i] !== null ? tAlt.somas[i] / lotacaoEnf(c.id) : null,
      tipo: c.tipo,
      cor: c.area?.cor
    }));
  }
  var cabResumo = (ts) => ["\xC1rea", "Enfermaria / total", ...ts.map((t) => `Total \u2014 ${t.nomeInd}`), "Dias com registo", ...ts.some((t) => t.ind === "alt") ? ["M\xE9dia di\xE1ria de altas"] : [], ...resumoComCamas(ts) ? ["Lota\xE7\xE3o (camas)", "Altas por cama"] : []];
  var notasCombinadas = (ts, j) => ts.map((t) => t.linhas[j].notas).filter(Boolean).join("; ");
  var csvEsc = (v) => {
    const s = v === null || v === void 0 ? "" : String(v);
    return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  function gerarCSV(f, ts) {
    const sep = ";";
    const num = (v) => v === null || v === void 0 ? "" : String(v);
    const dec = (v) => v === null || v === void 0 ? "" : v.toFixed(1).replace(".", ",");
    const base = ts[0];
    const varios = ts.length > 1;
    const inter = (fn) => base.colunas.flatMap((_, i) => ts.map((t) => fn(t, i)));
    const temNotas = ts.some((t) => t.temNotas);
    const cab = ["Data", "Dia da semana", "Estado do registo", ...inter((t, i) => varios ? `${base.colunas[i].rot} \u2014 ${t.nomeInd}` : base.colunas[i].rot)];
    if (temNotas) cab.push("Notas");
    if (base.temObs) cab.push("Observa\xE7\xF5es");
    const L = [cab.map(csvEsc).join(sep)];
    base.linhas.forEach((l, j) => {
      const r = [fmtCurta(l.data), diaSemana(l.data), rotEstado(l), ...inter((t, i) => num(t.linhas[j].valores[i]))];
      if (temNotas) r.push(notasCombinadas(ts, j));
      if (base.temObs) r.push(l.obs);
      L.push(r.map(csvEsc).join(sep));
    });
    L.push(["Total do per\xEDodo", "", "", ...inter((t, i) => num(t.somas[i]))].map(csvEsc).join(sep));
    L.push(["M\xE9dia di\xE1ria (dias com valor)", "", "", ...inter((t, i) => dec(t.medias[i]))].map(csvEsc).join(sep));
    if (f.aviso) L.push(csvEsc(`Aviso: ${f.aviso}`));
    return new Blob(["\uFEFF" + L.join("\r\n") + "\r\n"], { type: "text/csv;charset=utf-8" });
  }
  function gerarHistoricoCSV(data, itens) {
    const sep = ";";
    const L = [["Data", "Hora da altera\xE7\xE3o", "Campo", "Valor", "Autor"].map(csvEsc).join(sep)];
    itens.forEach((h) => {
      const hora = new Date(h.ts).toLocaleString("pt-PT");
      const autor = h.por ? limparNome(Sync.nomes[String(h.por).toLowerCase()]) || String(h.por) : "";
      L.push([fmtCurta(data), hora, rotuloCampo(h.campo), h.v === null ? "apagado" : h.v, autor].map(csvEsc).join(sep));
    });
    return new Blob(["\uFEFF" + L.join("\r\n") + "\r\n"], { type: "text/csv;charset=utf-8" });
  }
  function serialExcel(d) {
    const [y, m, dd] = d.split("-").map(Number);
    return (Date.UTC(y, m - 1, dd) - Date.UTC(1899, 11, 30)) / 864e5;
  }
  function folhaDiaria(X, t) {
    const cab = ["Data", "Dia da semana", "Estado do registo", ...t.colunas.map((c) => c.rot)];
    if (t.temNotas) cab.push("Notas");
    if (t.temObs) cab.push("Observa\xE7\xF5es");
    const aoa = [cab];
    t.linhas.forEach((l) => {
      const r = [serialExcel(l.data), diaSemana(l.data), rotEstado(l), ...l.valores];
      if (t.temNotas) r.push(l.notas || null);
      if (t.temObs) r.push(l.obs || null);
      aoa.push(r);
    });
    aoa.push([]);
    aoa.push(["Total do per\xEDodo", null, null, ...t.somas]);
    aoa.push(["M\xE9dia di\xE1ria (dias com valor)", null, null, ...t.medias]);
    const ws = X.utils.aoa_to_sheet(aoa, { sheetStubs: false });
    const nLinhas = t.linhas.length;
    for (let r = 1; r <= nLinhas; r++) {
      const ref = X.utils.encode_cell({ r, c: 0 });
      if (ws[ref]) {
        ws[ref].t = "n";
        ws[ref].z = "dd/mm/yyyy";
      }
    }
    const rTot = aoa.length - 2;
    const rMed = aoa.length - 1;
    for (let i = 0; i < t.colunas.length; i++) {
      const c = 3 + i;
      const col = X.utils.encode_col(c);
      const refT = X.utils.encode_cell({ r: rTot, c });
      const refM = X.utils.encode_cell({ r: rMed, c });
      if (nLinhas > 0 && t.somas[i] !== null) ws[refT] = { t: "n", v: t.somas[i], f: `SUM(${col}2:${col}${nLinhas + 1})` };
      else delete ws[refT];
      if (nLinhas > 0 && t.medias[i] !== null) ws[refM] = { t: "n", v: t.medias[i], f: `AVERAGE(${col}2:${col}${nLinhas + 1})`, z: "0.0" };
      else delete ws[refM];
    }
    ws["!cols"] = [{ wch: 12 }, { wch: 15 }, { wch: 22 }, ...t.colunas.map((c) => ({ wch: Math.max(9, c.rot.length + 2) })), ...t.temNotas ? [{ wch: 60 }] : [], ...t.temObs ? [{ wch: 60 }] : []];
    ws["!autofilter"] = { ref: X.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(1, t.linhas.length), c: cab.length - 1 } }) };
    return ws;
  }
  async function gerarXLSX(f, ts) {
    await carregarScript("lib/xlsx.full.min.js");
    const X = window.XLSX;
    const filt = descricaoFiltros(f, ts[0]);
    const wb = X.utils.book_new();
    wb.Props = { Title: "Registo de Altas \u2014 Servi\xE7o de Medicina Interna", Author: "Registo de Altas", CreatedDate: /* @__PURE__ */ new Date() };
    ts.forEach((t) => X.utils.book_append_sheet(wb, folhaDiaria(X, t), t.nomeInd));
    const cabR = cabResumo(ts);
    const comMedia = ts.some((t) => t.ind === "alt"), comCamas = resumoComCamas(ts);
    const res = [
      ["Registo de Altas \u2014 Servi\xE7o de Medicina Interna"],
      ...f.aviso ? [["Aviso", f.aviso]] : [],
      ["Per\xEDodo", filt.periodo],
      ["Indicadores", filt.ind],
      ["\xC1reas", filt.areas],
      ["Enfermarias", filt.enf],
      ["Dias com registo no per\xEDodo", ts[0].nComRegisto],
      ...ts[0].nExcluidos ? [["Dias com registo incompleto exclu\xEDdos", ts[0].nExcluidos]] : [],
      ...ts.map((t) => [`Defini\xE7\xE3o \u2014 ${t.nomeInd}`, IND[t.ind].def]),
      ["Gerado em", (/* @__PURE__ */ new Date()).toLocaleString("pt-PT")],
      [],
      cabR,
      ...linhasResumo(ts).map((r) => [r.rot[0], r.rot[1], ...r.totais, r.dias, ...comMedia ? [r.mediaAlt] : [], ...comCamas ? [r.camas, r.porCama === null ? null : Math.round(r.porCama * 100) / 100] : []])
    ];
    const r0 = res.findIndex((l) => l === cabR) + 1;
    const ws2 = X.utils.aoa_to_sheet(res);
    ws2["!cols"] = [{ wch: 30 }, { wch: 22 }, ...ts.map(() => ({ wch: 22 })), { wch: 16 }, { wch: 20 }, ...comCamas ? [{ wch: 16 }, { wch: 16 }] : []];
    const formatar = (c, z) => {
      for (let r = r0; r < res.length; r++) {
        const ref = X.utils.encode_cell({ r, c });
        if (ws2[ref] && ws2[ref].t === "n") ws2[ref].z = z;
      }
    };
    if (comMedia) formatar(ts.length + 3, "0.0");
    if (comCamas) formatar(cabR.length - 1, "0.00");
    X.utils.book_append_sheet(wb, ws2, "Resumo");
    const buf = X.write(wb, { bookType: "xlsx", type: "array", compression: true });
    return new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  }
  var hexRgb = (h) => {
    const n = parseInt(h.slice(1), 16);
    return [n >> 16 & 255, n >> 8 & 255, n & 255];
  };
  var clarear = (rgb, f) => rgb.map((c) => Math.round(c + (255 - c) * f));
  function textoPdf(s) {
    if (s === null || s === void 0) return "";
    return String(s).replace(/→/g, "->").replace(/←/g, "<-").replace(/↔/g, "<->").replace(/≥/g, ">=").replace(/≤/g, "<=").replace(/≠/g, "!=").replace(/≈/g, "~").replace(/✓|✔/g, "OK").replace(/⚠/g, "(!)").replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/…/g, "...").replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF€‚ƒ„†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]/g, "");
  }
  async function gerarPDF(f, ts, copyright = "") {
    await carregarScript("lib/jspdf.umd.min.js");
    await carregarScript("lib/jspdf.plugin.autotable.min.js");
    const { jsPDF } = window.jspdf;
    const autoTable = window.autoTable || ((doc2, o) => doc2.autoTable(o));
    const base = ts[0];
    const nCols = base.colunas.length + 2;
    const paisagem = nCols > 8;
    const doc = new jsPDF({ orientation: paisagem ? "landscape" : "portrait", unit: "mm", format: "a4" });
    const W = doc.internal.pageSize.getWidth();
    const H = doc.internal.pageSize.getHeight();
    const filt = descricaoFiltros(f, base);
    const PRIM = [11, 79, 92];
    const fmtM = (v) => v === null ? "\u2014" : v.toLocaleString("pt-PT", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    const cabLinhas = doc.splitTextToSize(textoPdf(`Per\xEDodo: ${filt.periodo}   \xB7   \xC1reas: ${filt.areas}`), W - 24);
    const hCab = 24 + (cabLinhas.length - 1) * 4.2;
    doc.setFillColor(...PRIM);
    doc.rect(0, 0, W, hCab, "F");
    doc.setTextColor(255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(15);
    doc.text("Registo de Altas \u2014 Servi\xE7o de Medicina Interna", 12, 11);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.text(cabLinhas, 12, 18, { lineHeightFactor: 1.25 });
    doc.setFontSize(8.5);
    let y = hCab + 6;
    if (f.aviso) {
      const l = doc.splitTextToSize(`Aviso: ${f.aviso}`, W - 24);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(180, 83, 9);
      doc.text(l, 12, y);
      doc.setFont("helvetica", "normal");
      y += l.length * 4;
    }
    doc.setTextColor(40);
    const enfLinhas = doc.splitTextToSize(`Enfermarias: ${filt.enf}   \xB7   Indicadores: ${filt.ind}`, W - 24);
    doc.text(enfLinhas, 12, y);
    y += enfLinhas.length * 4;
    doc.text(`Dias com registo: ${base.nComRegisto}${base.nExcluidos ? ` (${base.nExcluidos} com registo incompleto exclu\xEDdos)` : ""}   \xB7   ${ts.map((t) => `${t.nomeInd}: ${t.somas[t.somas.length - 1] ?? 0}`).join("   \xB7   ")}`, 12, y);
    y += 6;
    const colTot = new Set(base.colunas.map((c, i) => c.tipo !== "enf" ? i + 2 : -1));
    const fs = nCols > 16 ? 7 : nCols > 11 ? 8 : 9;
    ts.forEach((t, k) => {
      if (k > 0) {
        doc.addPage();
        y = 16;
      }
      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
      doc.setTextColor(...PRIM);
      doc.text(t.nomeInd, 10, y);
      const h1 = [{ content: "Data", rowSpan: 2 }, { content: "Dia", rowSpan: 2 }];
      const h2 = [];
      t.grupos.forEach((g) => {
        h1.push({ content: textoPdf(g.area.nome), colSpan: g.enf.length + 1, styles: { fillColor: hexRgb(g.area.cor), halign: "center" } });
        g.enf.forEach(([, nome]) => h2.push({ content: textoPdf(nome.replace("Med. ", "")), styles: { fillColor: clarear(hexRgb(g.area.cor), 0.25) } }));
        h2.push({ content: "Total", styles: { fillColor: clarear(hexRgb(g.area.cor), 0.1) } });
      });
      h1.push({ content: t.rotTotal === "Total do Servi\xE7o" ? "Total do Servi\xE7o" : "Total", rowSpan: 2, styles: { fillColor: PRIM } });
      const corpo = t.linhas.map((l) => [fmtCurta(l.data) + (l.estado.cls === "parcial" ? " \u2020" : ""), diaAbrev(l.data), ...l.valores.map((v, i) => (v === null ? "\u2014" : String(v)) + (l.manuais[i] ? "*" : ""))]);
      const pe = [
        [{ content: "Total do per\xEDodo", colSpan: 2 }, ...t.somas.map((v) => fmtNum(v))],
        [{ content: "M\xE9dia di\xE1ria", colSpan: 2 }, ...t.medias.map(fmtM)]
      ];
      autoTable(doc, {
        startY: y + 3,
        head: [h1, h2],
        body: corpo.length ? corpo : [[{ content: "Sem registos no per\xEDodo selecionado.", colSpan: nCols, styles: { halign: "center", textColor: 120 } }]],
        foot: corpo.length ? pe : void 0,
        theme: "grid",
        margin: { left: 10, right: 10, bottom: 14 },
        styles: { fontSize: fs, cellPadding: 1.4, halign: "center", valign: "middle", lineColor: [210, 220, 224], lineWidth: 0.2 },
        headStyles: { fillColor: PRIM, textColor: 255, fontStyle: "bold", halign: "center" },
        footStyles: { fillColor: [224, 242, 244], textColor: [11, 79, 92], fontStyle: "bold" },
        alternateRowStyles: { fillColor: [247, 250, 251] },
        columnStyles: { 0: { halign: "left", cellWidth: t.temIncompletos ? 22 : 20 }, 1: { halign: "left", cellWidth: 11 } },
        didParseCell: (d) => {
          if ((d.section === "body" || d.section === "foot") && colTot.has(d.column.index)) d.cell.styles.fontStyle = "bold";
          if (d.section === "body" && d.column.index === nCols - 1) d.cell.styles.textColor = PRIM;
        }
      });
      y = doc.lastAutoTable.finalY + 6;
      const legenda = [
        `${t.nomeInd}: ${IND[t.ind].def}`,
        t.linhas.some((l) => l.manuais.some(Boolean)) ? "* Total da \xE1rea introduzido manualmente." : "",
        t.temIncompletos ? "\u2020 Registo incompleto: nem todas as \xE1reas t\xEAm total completo nesse dia." : "",
        corpo.length ? "M\xE9dia di\xE1ria: soma da coluna \xF7 n\xFAmero de dias com valor nessa coluna." : ""
      ].filter(Boolean);
      if (legenda.length) {
        if (y + legenda.length * 4 > H - 16) {
          doc.addPage();
          y = 16;
        }
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.setTextColor(90);
        legenda.forEach((l) => {
          doc.text(l, 10, y);
          y += 4;
        });
        y += 2;
      }
      if (t.temNotas) {
        autoTable(doc, {
          startY: y,
          head: [["Data", "Notas"]],
          body: t.linhas.filter((l) => l.notas).map((l) => [fmtCurta(l.data), l.notas]),
          theme: "plain",
          margin: { left: 10, right: 10, bottom: 16 },
          styles: { fontSize: 7.5, cellPadding: 1, textColor: 80 },
          headStyles: { fontStyle: "bold", textColor: 60 },
          columnStyles: { 0: { cellWidth: 20 } }
        });
        y = doc.lastAutoTable.finalY + 6;
      }
    });
    if (base.temObs) {
      if (y > H - 40) {
        doc.addPage();
        y = 16;
      }
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(...PRIM);
      doc.text("Observa\xE7\xF5es", 10, y);
      autoTable(doc, {
        startY: y + 3,
        head: [["Data", "Dia", "\xC1rea", "Observa\xE7\xE3o"]],
        body: base.linhas.flatMap((l) => base.areas.filter((a) => obsArea(dados.get(l.data), a)).map((a) => [fmtCurta(l.data), diaAbrev(l.data), textoPdf(a.nome), textoPdf(obsArea(dados.get(l.data), a))])),
        theme: "striped",
        margin: { left: 10, right: 10, bottom: 14 },
        styles: { fontSize: 8.5, cellPadding: 1.4 },
        headStyles: { fillColor: PRIM },
        columnStyles: { 0: { cellWidth: 20 }, 1: { cellWidth: 11 }, 2: { cellWidth: 18 } }
      });
      y = doc.lastAutoTable.finalY + 8;
    }
    const resumo = linhasResumo(ts);
    const cabR = cabResumo(ts);
    const comMedia = ts.some((t) => t.ind === "alt"), comCamas = resumoComCamas(ts);
    if (y > H - 50) {
      doc.addPage();
      y = 16;
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...PRIM);
    doc.text("Resumo do per\xEDodo", 10, y);
    const alinhar = {};
    for (let c = 2; c < cabR.length; c++) alinhar[c] = { halign: "right" };
    autoTable(doc, {
      startY: y + 3,
      head: [cabR.map((h) => h.replace("Total \u2014 ", ""))],
      body: resumo.map((r) => [r.rot[0], r.rot[1], ...r.totais.map(fmtNum), String(r.dias), ...comMedia ? [fmtM(r.mediaAlt)] : [], ...comCamas ? [fmtNum(r.camas), fmtRacio(r.porCama)] : []]),
      theme: "striped",
      margin: { left: 10, right: 10, bottom: 14 },
      tableWidth: Math.min(W - 20, 220),
      styles: { fontSize: 9, cellPadding: 1.6 },
      headStyles: { fillColor: PRIM },
      columnStyles: alinhar,
      didParseCell: (d) => {
        if (d.section !== "body") return;
        const r = resumo[d.row.index];
        if (r.tipo !== "enf") d.cell.styles.fontStyle = "bold";
        if (r.tipo === "total") d.cell.styles.fillColor = [224, 242, 244];
        if (d.column.index === 0 && r.cor) d.cell.styles.textColor = hexRgb(r.cor);
      }
    });
    const nPag = doc.getNumberOfPages();
    const gerado = (/* @__PURE__ */ new Date()).toLocaleString("pt-PT");
    for (let p = 1; p <= nPag; p++) {
      doc.setPage(p);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(120);
      doc.text(`Gerado em ${gerado} \xB7 Registo de Altas`, 10, H - 9);
      doc.text(`P\xE1gina ${p} de ${nPag}`, W - 10, H - 9, { align: "right" });
      if (copyright) doc.text(copyright, W / 2, H - 5, { align: "center" });
    }
    return doc.output("blob");
  }
  async function entregar(blob, nome) {
    if (estado.exp.acao === "partilhar" && podePartilhar) {
      const file = new File([blob], nome, { type: blob.type });
      if (navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: nome });
          return;
        } catch (e) {
          if (e.name === "AbortError") return;
        }
      }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = nome;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1e4);
    toast(`Ficheiro criado: ${nome}`);
  }
  async function exportar(fmt, copyright = "") {
    onDescarregarObs();
    let f = estado.exp;
    if (f.de > f.ate) {
      toast("A data inicial \xE9 posterior \xE0 data final");
      return;
    }
    if (!f.areas.size) {
      toast("Selecione pelo menos uma \xE1rea");
      return;
    }
    if (!f.ind.size) {
      toast("Selecione pelo menos um indicador");
      return;
    }
    if (!periodoValido(f)) {
      toast("O per\xEDodo n\xE3o pode exceder cinco anos");
      return;
    }
    if (Sync.ativo && f.de < Sync.corte) {
      toast("A obter do registo partilhado os dias mais antigos\u2026");
      await Sync.garantirPeriodo(f.de, f.ate);
    }
    if (Sync.periodoPorConfirmar(f.de, f.ate)) {
      if (!await aceitarPorConfirmar()) return;
      f = { ...f, aviso: AVISO_POR_CONFIRMAR };
    }
    const t = construirTabelas(f);
    if (!t[0].linhas.length) {
      const ok = await confirmar({ titulo: "Sem registos", texto: "N\xE3o h\xE1 registos no per\xEDodo e filtros selecionados. Pretende gerar o ficheiro mesmo assim?", ok: "Gerar" });
      if (!ok) return;
    }
    try {
      toast("A gerar o ficheiro\u2026");
      const blob = fmt === "csv" ? gerarCSV(f, t) : fmt === "xlsx" ? await gerarXLSX(f, t) : await gerarPDF(f, t, copyright);
      await entregar(blob, nomeFicheiro(f, fmt));
    } catch (e) {
      console.error(e);
      toast("N\xE3o foi poss\xEDvel gerar o ficheiro");
    }
  }
  async function construirCopia() {
    onDescarregarObs();
    if (Sync.ativo) {
      Sync.buscados.clear();
      await Sync.garantirPeriodo("2000-01-01", somaDias(hojeIso(), 365));
    }
    const aviso = Sync.periodoPorConfirmar("2000-01-01", somaDias(hojeIso(), 365)) ? AVISO_POR_CONFIRMAR : "";
    const dias = [...dados.values()].sort((a, b) => a.data.localeCompare(b.data)).map((r) => ({ ...r, meta: meta.get(r.data) || { ts: {}, por: {} } }));
    const { areas, enfermarias, fechadosAte } = payloadEstrutura();
    return { app: "registo-altas-mi", formato: 3, versao: VERSAO, exportadoEm: (/* @__PURE__ */ new Date()).toISOString(), ...aviso ? { aviso } : {}, estrutura: { areas, enfermarias, fechadosAte }, dias };
  }
  async function exportarCopia() {
    if (Sync.ativo) toast("A obter o hist\xF3rico completo do registo partilhado\u2026");
    const obj = await construirCopia();
    if (obj.aviso && !await aceitarPorConfirmar()) return;
    const blob = new Blob([JSON.stringify(obj, null, 1)], { type: "application/json" });
    await entregar(blob, `copia_registo_altas_${hojeIso()}.json`);
  }
  async function importarEstrutura(copia) {
    if (!copia || !Array.isArray(copia.areas) || !Array.isArray(copia.enfermarias)) return true;
    const inteira = !estadoEstrutura.personalizada;
    const f = fundirEstrutura(copia);
    const p = inteira ? payloadEstrutura(copia.enfermarias, lerDataTexto(copia.fechadosAte) || null, copia.areas) : { ...f, fechadosAte: estadoEstrutura.fechadosAte };
    const igualAtual = assinaturaEstrutura(p.enfermarias, p.areas) === assinaturaEstrutura(ENF_LISTA, AREAS);
    if (inteira ? igualAtual && !p.fechadosAte : !f.novas.length) return true;
    if (!f.cabe) {
      toast("A estrutura da c\xF3pia excede o n\xFAmero m\xE1ximo de \xE1reas ou enfermarias");
      return false;
    }
    const ok = await confirmar({
      titulo: "Estrutura da c\xF3pia de seguran\xE7a",
      texto: `${inteira ? "A c\xF3pia inclui a organiza\xE7\xE3o do Servi\xE7o (\xE1reas, enfermarias, datas de vig\xEAncia e fecho de per\xEDodo), que ser\xE1 reposta tal como estava." : "As \xE1reas e enfermarias que j\xE1 existem n\xE3o s\xE3o alteradas."}${f.novas.length ? ` Ser\xE3o acrescentadas: ${f.novas.join(", ")}.` : ""}${Sync.ativo ? " A altera\xE7\xE3o aplica-se ao registo partilhado, para todos os utilizadores." : ""} Se cancelar, nada \xE9 importado.`,
      ok: "Continuar"
    });
    if (!ok) return false;
    if (!Sync.ativo) {
      aplicarEstrutura(p, true);
      return true;
    }
    if (!await Sync.guardarEstrutura(p.enfermarias, p.areas)) return false;
    return !inteira || !p.fechadosAte || p.fechadosAte === estadoEstrutura.fechadosAte || Sync.definirFechoPeriodo(p.fechadosAte);
  }
  function camposDesconhecidos(dias) {
    const ids = /* @__PURE__ */ new Set();
    let n = 0;
    dias.forEach((r) => PROPS_REC.forEach((p) => Object.entries(r?.[p] || {}).forEach(([id, v]) => {
      if (v !== null && v !== void 0 && !campoValido(`${p}_${id}`)) {
        n++;
        ids.add(id);
      }
    })));
    return { n, ids: [...ids] };
  }
  async function importarCopia(file) {
    let obj;
    try {
      obj = JSON.parse(await file.text());
    } catch {
      toast("O ficheiro n\xE3o \xE9 uma c\xF3pia v\xE1lida");
      return;
    }
    if (!obj || obj.app !== "registo-altas-mi" || !Array.isArray(obj.dias)) {
      toast("O ficheiro n\xE3o \xE9 uma c\xF3pia desta app");
      return;
    }
    if (Sync.user && !Sync.ativo) {
      toast("Sem acesso ao registo partilhado: termine a sess\xE3o para importar localmente");
      return;
    }
    if (Sync.ativo && !Sync.admin) {
      toast("Com o registo partilhado, s\xF3 os administradores podem importar c\xF3pias");
      return;
    }
    if (Sync.ativo) {
      toast("A comparar com o registo partilhado\u2026");
      Sync.buscados.clear();
      await Sync.garantirPeriodo("2000-01-01", somaDias(hojeIso(), 365));
    }
    if (!await importarEstrutura(obj.estrutura)) {
      onRender();
      return;
    }
    const desc = camposDesconhecidos(obj.dias);
    const avisoDesc = desc.n ? ` \u26A0 ${pl(desc.n, "valor n\xE3o ser\xE1 importado", "valores n\xE3o ser\xE3o importados")}, por pertencer${desc.n === 1 ? "" : "em"} a \xE1reas ou enfermarias que n\xE3o existem aqui: ${desc.ids.join(", ")}.` : "";
    const alteracoes = [];
    let ignorados = 0;
    for (const bruto of obj.dias) {
      const r = sanear(bruto);
      if (!r) continue;
      const mc = bruto.meta && typeof bruto.meta === "object" ? bruto.meta : null;
      const tsDia = tsNum(r.atualizado);
      for (const c of TODOS_CAMPOS) {
        const v = valorCampo(r, c);
        const tsC = mc && mc.ts && mc.ts[c] !== void 0 ? tsNum(mc.ts[c]) : v !== null ? tsDia : 0;
        if (!tsC || tsC <= 0 || tsC > Date.now() + 5 * 6e4) continue;
        if (v === null && !(mc && mc.ts && mc.ts[c] !== void 0)) continue;
        const tsAtual = Math.max(tsNum(meta.get(r.data)?.ts?.[c]), Sync.remoto.get(r.data)?.[c]?.ts || 0);
        if (tsC > tsAtual && valorCampo(dados.get(r.data), c) !== v) alteracoes.push({ data: r.data, c, v, ts: tsC });
        else ignorados++;
      }
    }
    if (!alteracoes.length) {
      toast(`A c\xF3pia n\xE3o cont\xE9m valores mais recentes do que os atuais.${avisoDesc}`, avisoDesc ? 9e3 : void 0);
      onRender();
      return;
    }
    const dias = new Set(alteracoes.map((a) => a.data)).size;
    const ok = await confirmar({
      titulo: "Importar c\xF3pia de seguran\xE7a",
      texto: `A c\xF3pia tem ${pl(alteracoes.length, "valor mais recente", "valores mais recentes")} do que os atuais, em ${pl(dias, "dia", "dias")}; ${pl(ignorados, "valor mais antigo ou igual ser\xE1 ignorado", "valores mais antigos ou iguais ser\xE3o ignorados")}. Nenhum valor atual \xE9 apagado por n\xE3o constar da c\xF3pia.${avisoDesc}${Sync.ativo ? " Aten\xE7\xE3o: as altera\xE7\xF5es aplicam-se ao registo partilhado, para todos os utilizadores." : ""}`,
      ok: "Importar"
    });
    if (!ok) return;
    const porDia = /* @__PURE__ */ new Map();
    alteracoes.forEach((a) => {
      if (!porDia.has(a.data)) porDia.set(a.data, []);
      porDia.get(a.data).push(a);
    });
    const por = Sync.ativo ? Sync.email : "";
    for (const [data, lista] of porDia) {
      const rec = novoRec(data, dados.get(data));
      const m = obterMeta(data);
      lista.forEach((a) => {
        definirValorCampo(rec, a.c, a.v);
        m.ts[a.c] = a.ts;
        m.por[a.c] = por;
        verTs(a.ts);
      });
      rec.atualizado = new Date(Math.max(...Object.values(m.ts).map(tsNum))).toISOString();
      guardarMeta(data, m);
      gravarLocal(rec);
      lista.forEach((a) => {
        if (Sync.ativo) marcarPendente(data, a.c, a.v, a.ts, por);
        Sync.agendar(data, a.c, a.v, a.ts, true);
      });
    }
    Sync.enviarAgora();
    toast(`${pl(alteracoes.length, "valor importado", "valores importados")}`);
    onRender();
  }

  // src/copia-auto.js
  var NOME_BD = "registo-altas-pasta";
  var NOME_RE = /^copia_auto_registo_altas_(\d{4}-\d{2}-\d{2})\.json$/;
  var MAX_COPIAS_DIARIAS = 30;
  var onRender2 = () => {
  };
  function configurarCopiaAuto({ render: render2 }) {
    onRender2 = render2;
  }
  function bd(modo, fn) {
    return new Promise((res, rej) => {
      const r = indexedDB.open(NOME_BD, 1);
      r.onupgradeneeded = () => r.result.createObjectStore("pasta");
      r.onerror = () => rej(r.error);
      r.onsuccess = () => {
        const tx = r.result.transaction("pasta", modo);
        const out = fn(tx.objectStore("pasta"));
        tx.oncomplete = () => {
          r.result.close();
          res(out?.result);
        };
        tx.onerror = tx.onabort = () => {
          r.result.close();
          rej(tx.error);
        };
      };
    });
  }
  function copiasAApagar(nomes) {
    const lista = nomes.filter((n) => NOME_RE.test(n)).sort();
    const primeiraDoMes = /* @__PURE__ */ new Map();
    lista.forEach((n) => {
      const m = NOME_RE.exec(n)[1].slice(0, 7);
      if (!primeiraDoMes.has(m)) primeiraDoMes.set(m, n);
    });
    const manter = /* @__PURE__ */ new Set([...lista.slice(-MAX_COPIAS_DIARIAS), ...primeiraDoMes.values()]);
    return lista.filter((n) => !manter.has(n));
  }
  var CopiaAuto = {
    pasta: null,
    // { handle, conta }
    permissao: "",
    erro: "",
    avisou: false,
    aCorrer: false,
    get suportada() {
      return typeof window.showDirectoryPicker === "function";
    },
    // Quem pode configurar: administradores ou, sem registo partilhado, o próprio utilizador.
    get disponivel() {
      return Sync.user ? Sync.admin : !Sync.disponivel || Sync.pronto;
    },
    get daConta() {
      return !!this.pasta && this.pasta.conta === (Sync.user ? Sync.email : "");
    },
    get ultima() {
      return Number(localStorage.getItem("copiaAutoUltima")) || 0;
    },
    async iniciar() {
      if (!this.suportada) return;
      try {
        this.pasta = await bd("readonly", (st) => st.get("pasta")) || null;
      } catch (e) {
        console.warn(e);
        return;
      }
      await this.verificar();
    },
    async escolher() {
      let handle;
      try {
        handle = await window.showDirectoryPicker({ id: "copias-altas", mode: "readwrite", startIn: "documents" });
      } catch (e) {
        if (e.name !== "AbortError") toast("N\xE3o foi poss\xEDvel usar essa pasta");
        return;
      }
      this.pasta = { handle, conta: Sync.user ? Sync.email : "" };
      this.erro = "";
      try {
        await bd("readwrite", (st) => st.put(this.pasta, "pasta"));
      } catch (e) {
        console.warn(e);
      }
      await this.verificar(true);
    },
    async autorizar() {
      if (!this.pasta) return;
      this.permissao = await this.pasta.handle.requestPermission({ mode: "readwrite" }).catch(() => "denied");
      await this.verificar(true);
    },
    async parar() {
      this.pasta = null;
      this.permissao = "";
      this.erro = "";
      localStorage.removeItem("copiaAutoUltima");
      try {
        await bd("readwrite", (st) => st.delete("pasta"));
      } catch (e) {
        console.warn(e);
      }
      onRender2();
    },
    // Faz a cópia do dia, se ainda não existir. «forcar» repete-a.
    async verificar(forcar = false) {
      if (!this.pasta || this.aCorrer || !this.disponivel || !this.daConta) return false;
      this.aCorrer = true;
      try {
        this.permissao = await this.pasta.handle.queryPermission({ mode: "readwrite" }).catch(() => "prompt");
        if (this.permissao !== "granted") {
          if (!this.avisou) toast("As c\xF3pias autom\xE1ticas est\xE3o paradas: autorize de novo a pasta em Defini\xE7\xF5es \u2192 Geral.", 7e3);
          this.avisou = true;
          return false;
        }
        const hoje = hojeIso();
        if (!forcar && this.ultima && iso(new Date(this.ultima)) === hoje) return false;
        if (Sync.user && Sync.primeiraSincronizacao) return false;
        const copia = await construirCopia();
        if (copia.aviso || !dados.size) {
          if (forcar) toast(copia.aviso ? "Sem liga\xE7\xE3o ao registo partilhado: a c\xF3pia ser\xE1 feita quando houver rede." : "Ainda n\xE3o h\xE1 registos para copiar.", 5e3);
          return false;
        }
        const texto = JSON.stringify(copia, null, 1);
        const ficheiro = await this.pasta.handle.getFileHandle(`copia_auto_registo_altas_${hoje}.json`, { create: true });
        const w = await ficheiro.createWritable();
        await w.write(texto);
        await w.close();
        if (await (await ficheiro.getFile()).text() !== texto) throw new Error("A c\xF3pia gravada n\xE3o coincide");
        localStorage.setItem("copiaAutoUltima", String(Date.now()));
        this.erro = "";
        if (forcar) toast("C\xF3pia de seguran\xE7a guardada na pasta escolhida");
        try {
          const nomes = [];
          for await (const [nome, h] of this.pasta.handle.entries()) if (h.kind === "file") nomes.push(nome);
          for (const nome of copiasAApagar(nomes)) await this.pasta.handle.removeEntry(nome);
        } catch (e) {
          console.warn("C\xF3pias antigas n\xE3o arrumadas", e);
        }
        return true;
      } catch (e) {
        console.warn("C\xF3pia autom\xE1tica", e);
        this.erro = e.name === "NotFoundError" ? "A pasta escolhida j\xE1 n\xE3o existe ou n\xE3o est\xE1 acess\xEDvel." : "N\xE3o foi poss\xEDvel gravar a \xFAltima c\xF3pia autom\xE1tica.";
        if (!this.avisou || forcar) toast(`${this.erro} Veja Defini\xE7\xF5es \u2192 Geral.`, 6e3);
        this.avisou = true;
        return false;
      } finally {
        this.aCorrer = false;
        onRender2();
      }
    }
  };

  // src/ui/registo.js
  var SVG = {
    esq: '<svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg>',
    dir: '<svg viewBox="0 0 24 24"><path d="m9 18 6-6-6-6"/></svg>',
    cal: '<svg viewBox="0 0 24 24"><rect x="3" y="4.5" width="18" height="17" rx="3"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/></svg>'
  };
  var SVG_CHEV = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  function blocoDataFixa() {
    const rel = rotuloRelativo(estado.data);
    return `<div class="data-fixa" id="dataFixa" aria-hidden="true" inert>
    <button class="icone" data-acao="dia-ant" aria-label="Dia anterior">${SVG.esq}</button>
    <div class="df-txt"><span class="df-longa">${maiusc(fmtLonga(estado.data))}</span><span class="df-curta">${maiusc(diaAbrev(estado.data))} ${fmtCurta(estado.data)}</span>${rel ? `<span class="df-rel"> \xB7 ${rel}</span>` : ""}</div>
    <button class="icone" data-acao="dia-seg" aria-label="Dia seguinte">${SVG.dir}</button>
  </div>`;
  }
  function atualizarDataFixa() {
    const barra = document.getElementById("dataFixa");
    if (!barra) return;
    const app2 = document.getElementById("app");
    const caixa = app2?.querySelector(".cartao.caixa-data");
    const topoEl = document.querySelector(".topo");
    const topo = topoEl ? topoEl.getBoundingClientRect().bottom : 64;
    document.documentElement.style.setProperty("--topo-fim", `${Math.max(0, Math.round(topo))}px`);
    const mostrar = !!caixa && caixa.getBoundingClientRect().bottom <= topo;
    if (mostrar === barra.classList.contains("visivel")) return;
    barra.classList.toggle("visivel", mostrar);
    barra.toggleAttribute("inert", !mostrar);
    barra.setAttribute("aria-hidden", String(!mostrar));
  }
  function blocoData() {
    const rel = rotuloRelativo(estado.data);
    return `<section class="cartao caixa-data">
    <div class="data-nav">
      <button class="icone" data-acao="dia-ant" aria-label="Dia anterior">${SVG.esq}</button>
      <div class="data-txt"><div class="data-longa">${fmtLonga(estado.data)}</div><div class="data-sub">${[rel, feriado(estado.data) ? `Feriado: ${feriado(estado.data)}` : ""].filter(Boolean).join(" \xB7 ")}</div></div>
      <button class="icone" data-acao="dia-seg" aria-label="Dia seguinte">${SVG.dir}</button>
    </div>
    <form class="data-manual" data-form="data-manual" autocomplete="off">
      <input id="dataTexto" inputmode="numeric" placeholder="dd/mm/aaaa" value="${fmtCurta(estado.data)}" aria-label="Introduzir data (dd/mm/aaaa)">
      <button class="btn pequeno" type="submit">Ir</button>
      <button class="btn sec pequeno" type="button" data-acao="hoje">Hoje</button>
      <button class="icone" type="button" data-acao="toggle-cal" aria-label="${estado.calAberto ? "Ocultar" : "Mostrar"} calend\xE1rio" aria-pressed="${estado.calAberto}">${SVG.cal}</button>
    </form>
  </section>`;
  }
  function blocoCalendario() {
    if (!estado.calAberto) return "";
    const hoje = getHoje();
    const { ano, mes } = estado.mesCal;
    const offset = (new Date(ano, mes, 1).getDay() + 6) % 7;
    const n = ultimoDiaMes(ano, mes);
    let totalMes = 0, diasReg = 0, diasInc = 0;
    let cel = INICIAIS.map((l) => `<div class="cal-sem" aria-hidden="true">${l}</div>`).join("");
    for (let i = 0; i < offset; i++) cel += "<div></div>";
    for (let d = 1; d <= n; d++) {
      const s = `${ano}-${pad(mes + 1)}-${pad(d)}`;
      const rec = dados.get(s);
      const t = totalServico(rec);
      const er = estadoRegisto(rec);
      if (er.cls !== "vazio") diasReg++;
      if (er.cls === "parcial") diasInc++;
      if (t !== null) totalMes += t;
      const fer = feriado(s);
      const cls = ["cal-dia", er.cls !== "vazio" ? "com" : "", er.cls === "parcial" ? "parcial" : "", s === estado.data ? "sel" : "", s === hoje ? "hoje" : "", ehFimSemana(s) || fer ? "fds" : ""].join(" ");
      const arfa = textoArFa(rec);
      cel += `<button class="${cls}" data-dia="${s}" ${fer ? `title="${fer}"` : ""} ${s === estado.data ? 'aria-current="date"' : ""} aria-label="${fmtLonga(s)}${fer ? ` (feriado: ${fer})` : ""}${t !== null ? `, ${pl(t, "alta", "altas")}` : ""}${arfa ? `, ${ariaArFa(rec)}` : ""}${er.cls === "parcial" ? ", registo incompleto" : ""}"><span>${d}</span><small>${t !== null ? t : ""}</small><em class="cal-arfa">${arfa}</em></button>`;
    }
    return `<section class="cartao">
    <div class="cal-cab">
      <button class="icone" data-acao="mes-ant" aria-label="M\xEAs anterior">${SVG.esq}</button>
      <h2>${nomeMes(ano, mes)}<small data-cal-sub>${pl(diasReg, "dia de registo", "dias de registo")}${diasInc ? ` (${diasInc} ${diasInc === 1 ? "incompleto" : "incompletos"})` : ""} \xB7 ${pl(totalMes, "alta", "altas")}</small></h2>
      <button class="icone" data-acao="mes-seg" aria-label="M\xEAs seguinte">${SVG.dir}</button>
    </div>
    <div class="cal-grelha">${cel}</div>
    <div class="cal-legenda"><span><i style="background:var(--realce)"></i>registo completo</span><span><i class="leg-parcial"></i>registo incompleto</span><span><i style="box-shadow:inset 0 0 0 2px var(--primaria-2)"></i>hoje</span><span>em cada dia: total de altas e, por baixo, altas retidas/fora de \xE1rea</span></div>
  </section>`;
  }
  function conteudoFaltas() {
    const lista = diasEmFalta(dados, getHoje(), estadoEstrutura.fechadosAte);
    if (!lista.length) return "";
    const semReg = lista.filter((x) => x.cls === "vazio").length, inc = lista.length - semReg;
    const partes = [semReg ? `${semReg} sem registo` : "", inc ? `${inc} ${inc === 1 ? "incompleto" : "incompletos"}` : ""].filter(Boolean).join(", ");
    return `<details class="cartao faltas" ${estado.faltasAbertas ? "open" : ""}>
    <summary><b>${pl(lista.length, "dia em falta", "dias em falta")}</b> <small>${partes}</small></summary>
    <div class="chips">${lista.map((x) => `<button type="button" class="chip-falta ${x.cls}" data-dia="${x.data}" aria-label="${fmtLonga(x.data)}: ${x.txt}">${diaAbrev(x.data)} ${fmtCurta(x.data).slice(0, 5)}${x.cls === "parcial" ? " \u25D0" : ""}</button>`).join("")}</div>
    <p class="info">\xDAltimos ${JANELA_FALTAS} dias, at\xE9 ontem, sem os per\xEDodos fechados. \u25D0 registo incompleto. Toque num dia para o abrir.</p>
  </details>`;
  }
  function stepper(campo, valor, rotulo, disabled = false) {
    const dis = disabled ? "disabled" : "";
    return `<div class="stepper">
    <button type="button" data-passo="-1" data-campo="${campo}" aria-label="Diminuir ${esc(rotulo)}" ${dis}>\u2212</button>
    <input type="number" inputmode="numeric" min="0" max="999" step="1" data-campo="${campo}" value="${valor ?? ""}" placeholder="\u2014" aria-label="${esc(rotulo)}" ${dis}>
    <button type="button" data-passo="1" data-campo="${campo}" aria-label="Aumentar ${esc(rotulo)}" ${dis}>+</button>
  </div>`;
  }
  function campoSimples(campo, valor, rotulo, disabled = false) {
    return `<input class="num" type="number" inputmode="numeric" min="0" max="999" step="1" data-campo="${campo}" value="${valor ?? ""}" placeholder="\u2014" aria-label="${esc(rotulo)}" ${disabled ? "disabled" : ""}>`;
  }
  function cartaoArea(a, rec, somenteLeitura = false) {
    const aberto = temManual(rec, a) || estado.manualAberto.has(a.id);
    const desenrolada = estado.areasAbertas.has(a.id);
    const listaEnf = enfermariasDoDia(a, rec, estado.data);
    const dis = somenteLeitura ? "disabled" : "";
    const obsVal = obsArea(rec, a) ?? "";
    const linha = (rot, pEnf, pRet, pFda, id, rotAria, arq = false) => `<div class="linha3${arq ? " linha-arq" : ""}">
      <span class="rot">${esc(rot)}${arq ? ' <small class="badge-arq">arq.</small>' : ""}</span>
      ${stepper(`${pEnf}:${id}`, rec?.[pEnf]?.[id], `Altas, ${rotAria}`, somenteLeitura)}
      ${campoSimples(`${pRet}:${id}`, rec?.[pRet]?.[id], `Altas retidas, ${rotAria}`, somenteLeitura)}
      ${campoSimples(`${pFda}:${id}`, rec?.[pFda]?.[id], `Fora de \xE1rea, ${rotAria}`, somenteLeitura)}
    </div>`;
    return `<section class="cartao area ${desenrolada ? "aberta" : ""}" style="${estiloCorArea(a)}">
    <header class="area-cab" data-desenrolar="${esc(a.id)}">
      <h2 class="area-h"><button type="button" class="area-botao" aria-expanded="${desenrolada}" aria-controls="corpo-${esc(a.id)}"><span class="area-nome">${esc(a.nome)}${a.ativa === false ? ' <small class="badge-arq">arquivada</small>' : ""}</span><span class="area-sub">${listaEnf.length ? listaEnf.map((e) => esc(e[1])).join(" \xB7 ") : "Sem enfermarias"}</span></button></h2>
      <div class="area-total"><span class="n" data-total-area="${esc(a.id)}">\u2014</span><span class="origem" data-origem-area="${esc(a.id)}"></span></div>
      <span class="chev">${SVG_CHEV}</span>
    </header>
    <div class="area-mini">
      <span>Retidas <b data-tot-ret="${esc(a.id)}">\u2014</b></span><span>Fora de \xE1rea <b data-tot-fda="${esc(a.id)}">\u2014</b></span>
      <span class="aviso-mini" data-aviso-mini="${esc(a.id)}" hidden>\u26A0 diverg\xEAncia</span>
      <span class="obs-mini" data-obs-mini="${esc(a.id)}" ${obsVal ? "" : "hidden"} title="Tem observa\xE7\xE3o">Obs.</span>
    </div>
    <div class="area-corpo" id="corpo-${esc(a.id)}" ${desenrolada ? "" : "hidden"}>
      <div class="aviso" data-aviso-area="${esc(a.id)}" hidden></div>
      ${listaEnf.length ? `<div class="linha3 cab3"><button type="button" class="link ajuda-ind" data-acao="definicoes-ind">O que contar?</button><span>Altas</span><span>Retidas</span><span>Fora de \xE1rea</span></div>
      ${listaEnf.map(([id, nome, meta2]) => linha(nome, "enf", "ret", "fda", id, nome, meta2 && meta2.ativa === false)).join("")}` : '<p class="info" style="margin:6px 0">Sem enfermarias nesta \xE1rea. O registo desta \xE1rea s\xF3 fica completo com o total manual.</p>'}
      <div class="obs-aviso" data-plaus="${esc(a.id)}" role="status" hidden></div>
      <div class="manual">
        <label class="interruptor"><input type="checkbox" data-manual-toggle="${esc(a.id)}" ${aberto ? "checked" : ""} ${dis}><span class="pista"></span><span>Introduzir os totais da \xE1rea manualmente</span></label>
        <div data-manual-linha="${esc(a.id)}" ${aberto ? "" : "hidden"}>${linha(`Total ${a.id}`, "man", "mret", "mfda", a.id, `total manual da ${a.nome}`)}</div>
      </div>
      <label class="obs-linha"><span>Obs.</span><input type="text" data-campo="obs:${esc(a.id)}" maxlength="${MAX_OBS}" value="${esc(obsVal)}" placeholder="Observa\xE7\xF5es da \xE1rea (opcional)" autocomplete="off" enterkeyhint="next" aria-label="Observa\xE7\xF5es, ${esc(a.nome)}" ${dis}></label>
      <div class="obs-aviso" data-obs-aviso="${esc(a.id)}" ${pareceDadosDoente(obsVal) ? "" : "hidden"}>\u26A0 Este texto cont\xE9m uma sequ\xEAncia num\xE9rica longa (8\u20139 d\xEDgitos). Confirme que n\xE3o inclui dados identificativos de doentes.</div>
      ${somenteLeitura ? "" : `<div class="area-rodape"><button type="button" class="link btn-area-zero" data-area-zero="${esc(a.id)}">\xC1rea sem altas (0)</button></div>`}
    </div>
  </section>`;
  }
  function vistaRegisto() {
    const rec = dados.get(estado.data);
    const areasVis = areasDoDia(rec, estado.data);
    const fechado = diaFechado(estado.data);
    const leitor = Sync.leitor;
    const bloqueado = leitor || fechado && Sync.ativo && !Sync.admin;
    const nLocais = leitor ? Sync.pendentesProprios().length : 0;
    const bannerFechado = leitor ? `<div class="aviso aviso-fechado" data-so-consulta>\u{1F441} Conta s\xF3 de consulta: pode ver e exportar, mas n\xE3o alterar o registo.${nLocais ? ` \u26A0 Este dispositivo tem ${pl(nLocais, "valor", "valores")} que n\xE3o ${nLocais === 1 ? "est\xE1" : "est\xE3o"} no registo partilhado: veja Defini\xE7\xF5es \u2192 Conta e sincroniza\xE7\xE3o.` : ""}</div>` : fechado ? `<div class="aviso aviso-fechado">${bloqueado ? "\u{1F512} Per\xEDodo fechado pelo administrador (apenas consulta)." : "\u{1F512} Per\xEDodo fechado: como administrador, pode efetuar corre\xE7\xF5es mediante confirma\xE7\xE3o."}</div>` : "";
    const todasAbertas = areasVis.length > 0 && areasVis.every((a) => estado.areasAbertas.has(a.id));
    return `${blocoDataFixa()}${blocoData()}${blocoCalendario()}${leitor ? "" : `<div id="diasFalta">${conteudoFaltas()}</div>`}${bannerFechado}
    <section class="cartao resumo-dia">
      <div><div class="rot">Altas do Servi\xE7o neste dia</div><div class="sub3" id="resumoInd"></div><div class="sub" id="resumoSub"></div></div>
      <div class="n" id="resumoTotal">\u2014</div>
    </section>
    ${areasVis.map((a) => cartaoArea(a, rec, bloqueado)).join("")}
    <div class="acoes-dia">
      <button class="btn sec" data-acao="desenrolar-todas">${todasAbertas ? "Recolher todas as \xE1reas" : "Expandir todas as \xE1reas"}</button>
      ${bloqueado ? "" : '<button class="btn sec" data-acao="sem-altas">Dia sem altas (todos os indicadores a 0)</button>'}
      ${Sync.ativo ? '<button class="btn sec" data-acao="historico-dia">Hist\xF3rico de altera\xE7\xF5es do dia</button>' : ""}
      ${bloqueado ? "" : '<button class="btn perigo" data-acao="limpar-dia">Apagar registo do dia</button>'}
    </div>
    <p class="info" style="text-align:center">${bloqueado ? "" : "Os valores s\xE3o guardados automaticamente. "}Um campo vazio (\xAB\u2014\xBB) significa \xABn\xE3o registado\xBB${bloqueado ? "" : "; para indicar zero, introduza 0"}. Toque ou clique no t\xEDtulo de uma \xE1rea para mostrar ou ocultar as enfermarias.</p>`;
  }
  function atualizarResumo() {
    if (estado.tab !== "registo") return;
    const rec = dados.get(estado.data);
    const q = (sel) => document.querySelector(sel);
    for (const a of AREAS) {
      const elN = q(`[data-total-area="${a.id}"]`);
      if (!elN) continue;
      elN.textContent = fmtNum(totalArea(rec, a));
      q(`[data-origem-area="${a.id}"]`).textContent = origemArea(rec, a);
      q(`[data-tot-ret="${a.id}"]`).textContent = fmtNum(totalArea(rec, a, "ret"));
      q(`[data-tot-fda="${a.id}"]`).textContent = fmtNum(totalArea(rec, a, "fda"));
      const div = INDICADORES.filter((i) => divergeArea(rec, a, i.k));
      const elA = q(`[data-aviso-area="${a.id}"]`);
      elA.hidden = !div.length;
      elA.textContent = div.map((i) => divergeReal(rec, a, i.k) ? `\u26A0 ${i.nome}: o total manual (${manualArea(rec, a, i.k)}) difere da soma das enfermarias (${somaArea(rec, a, i.k)}).` : `${i.nome}: total manual ${manualArea(rec, a, i.k)}; a soma das enfermarias est\xE1 incompleta (${enfComValor(rec, a, i.k)}/${areaEm(a, estado.data).enf.length}).`).join(" ") + (div.length ? " Prevalece o total manual." : "");
      elA.classList.toggle("suave", !div.some((i) => divergeReal(rec, a, i.k)));
      q(`[data-aviso-mini="${a.id}"]`).hidden = !INDICADORES.some((i) => divergeReal(rec, a, i.k));
      const elPl = q(`[data-plaus="${a.id}"]`);
      if (elPl) {
        const pls = avisosPlausibilidade(rec, a, dados);
        elPl.hidden = !pls.length;
        elPl.textContent = pls.length ? `\u26A0 Confirme: ${pls.join(" ")}` : "";
      }
      const obsTxt = obsArea(rec, a);
      q(`[data-obs-mini="${a.id}"]`).hidden = !obsTxt;
      const elObsAv = q(`[data-obs-aviso="${a.id}"]`);
      if (elObsAv) elObsAv.hidden = !pareceDadosDoente(obsTxt);
    }
    const elFaltas = q("#diasFalta");
    if (elFaltas) {
      const h = conteudoFaltas();
      if (elFaltas.dataset.html !== h) {
        elFaltas.innerHTML = h;
        elFaltas.dataset.html = h;
      }
    }
    const ts = totalServico(rec);
    const elTot = q("#resumoTotal");
    if (!elTot) return;
    elTot.textContent = fmtNum(ts);
    q("#resumoInd").textContent = !semContagens(rec) ? `Retidas: ${fmtNum(totalServico(rec, AREAS, "ret"))} \xB7 Fora de \xE1rea: ${fmtNum(totalServico(rec, AREAS, "fda"))}` : "";
    const er = estadoRegisto(rec);
    const temObs = AREAS.some((a) => obsArea(rec, a));
    q("#resumoSub").textContent = er.cls === "vazio" ? temObs ? "Ainda sem registo (apenas observa\xE7\xF5es)" : "Ainda sem registo" : `${er.completo ? "Registo completo" : `Registo incompleto: ${er.n} de ${er.N} \xE1reas completas`} \xB7 ${enfRegistadas(rec)} de ${enfermariasEmVigor(rec, estado.data).length} enfermarias`;
    const cel = q(`.cal-dia[data-dia="${estado.data}"]`);
    if (cel) {
      const arfa = textoArFa(rec);
      cel.classList.toggle("com", er.cls !== "vazio");
      cel.classList.toggle("parcial", er.cls === "parcial");
      cel.querySelector("small").textContent = ts !== null ? ts : "";
      const elArFa = cel.querySelector(".cal-arfa");
      if (elArFa) elArFa.textContent = arfa;
      cel.setAttribute("aria-label", `${fmtLonga(estado.data)}${ts !== null ? `, ${pl(ts, "alta", "altas")}` : ""}${arfa ? `, ${ariaArFa(rec)}` : ""}${er.cls === "parcial" ? ", registo incompleto" : ""}`);
    }
    const calSub = q("[data-cal-sub]");
    if (calSub) {
      const { ano, mes } = estado.mesCal;
      const nDiasMes = ultimoDiaMes(ano, mes);
      let totalMes = 0, diasReg = 0, diasInc = 0;
      for (let d = 1; d <= nDiasMes; d++) {
        const rDia = dados.get(`${ano}-${pad(mes + 1)}-${pad(d)}`);
        const eDia = estadoRegisto(rDia);
        if (eDia.cls !== "vazio") diasReg++;
        if (eDia.cls === "parcial") diasInc++;
        const tDia = totalServico(rDia);
        if (tDia !== null) totalMes += tDia;
      }
      calSub.textContent = `${pl(diasReg, "dia de registo", "dias de registo")}${diasInc ? ` (${diasInc} ${diasInc === 1 ? "incompleto" : "incompletos"})` : ""} \xB7 ${pl(totalMes, "alta", "altas")}`;
    }
  }
  function areaTemValores(rec, area) {
    return !!rec && (enfermariasDoDia(area, rec).some(([id]) => ["enf", "ret", "fda"].some((p) => rec[p]?.[id] !== void 0)) || temManual(rec, area));
  }

  // src/ui/totais.js
  function grelhaInd(itens, max) {
    return `<div class="grelha-ind">
    <div class="gi-cab"><span></span><span></span><span>Altas</span><span>Retidas</span><span>Fora de \xE1rea</span></div>
    ${itens.map((it) => `<div class="gi-linha" style="--cor:${it.cor}">
      <span class="gi-nome">${it.ponto ? '<i class="ponto"></i>' : ""}${esc(it.nome)}</span>
      <div class="barra"><i style="width:${it.alt && max ? Math.max(3, Math.round(it.alt / max * 100)) : 0}%"></i></div>
      <b>${fmtNum(it.alt)}</b><span>${fmtNum(it.ret)}</span><span>${fmtNum(it.fda)}</span></div>`).join("")}
  </div>`;
  }
  var itemEnf = (rec, id, ponto = false, cor = null) => ({
    nome: ENF[id]?.nome || id,
    cor: cor || ENF[id]?.area?.cor || "#0b4f5c",
    ponto,
    alt: valorEnf(rec, id),
    ret: valorEnf(rec, id, "ret"),
    fda: valorEnf(rec, id, "fda")
  });
  function graficoSvg(pontos, titulo = "Evolu\xE7\xE3o das altas", soCompletos = false) {
    if (!pontos.length) return "";
    const vals = pontos.map((p) => p.v ?? 0);
    const max = Math.max(1, ...vals);
    const comValor = pontos.filter((p) => p.v !== null && p.v !== void 0 && !(soCompletos && p.parcial));
    const media = comValor.length ? comValor.reduce((a, p) => a + p.v, 0) / comValor.length : null;
    const W = 540, H = 136, pL = 28, pR = 8, pT = 14, pB = 22;
    const gW = W - pL - pR, gH = H - pT - pB;
    const step = gW / pontos.length;
    const bW = Math.max(3, Math.min(28, step * 0.68));
    const y = (v) => pT + gH - v / max * gH;
    const barras = pontos.map((p, i) => {
      const cx = pL + i * step + step / 2;
      const val = p.v;
      const bh = val !== null && val !== void 0 ? Math.max(2, val / max * gH) : 0;
      const by = pT + gH - bh;
      const rot = p.rotulo || "";
      const mostraRot = pontos.length <= 12 || i === 0 || i === pontos.length - 1 || i % 5 === 0;
      return `${val !== null && val !== void 0 ? `<rect class="graf-barra${val === 0 ? " zero" : ""}${p.parcial ? " parcial" : ""}" x="${(cx - bW / 2).toFixed(1)}" y="${by.toFixed(1)}" width="${bW.toFixed(1)}" height="${bh.toFixed(1)}" rx="2"><title>${esc(p.tip || rot)}: ${val}</title></rect>` : ""}
      ${mostraRot ? `<text class="graf-lbl" x="${cx.toFixed(1)}" y="${H - 6}" text-anchor="middle">${esc(rot)}</text>` : ""}`;
    }).join("");
    const linhaMedia = media !== null ? `<line class="graf-media" x1="${pL}" y1="${y(media).toFixed(1)}" x2="${W - pR}" y2="${y(media).toFixed(1)}"/>` : "";
    return `<figure class="graf-wrap" aria-label="${esc(titulo)}">
    <svg class="grafico-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(titulo)}">
      <line class="graf-eixo" x1="${pL}" y1="${pT + gH}" x2="${W - pR}" y2="${pT + gH}"/>
      <text class="graf-lbl" x="${pL - 4}" y="${pT + 4}" text-anchor="end">${max}</text>
      <text class="graf-lbl" x="${pL - 4}" y="${pT + gH}" text-anchor="end">0</text>
      ${linhaMedia}${barras}
    </svg>
    ${media !== null ? `<figcaption>Linha tracejada: m\xE9dia (${fmtMedia(media)}/${soCompletos ? "dia completo" : "ponto com valor"}).${pontos.some((p) => p.v === 0) ? " Tra\xE7o na base: 0 altas." : ""}</figcaption>` : ""}
  </figure>`;
  }
  function blocoComparacao(comp, rotulo) {
    if (!comp) return "";
    const delta = Math.round(comp.delta * 10) / 10;
    const sinal = delta > 0 ? "+" : "";
    const pctTxt = comp.pct !== null ? ` (${comp.pct > 0 ? "+" : ""}${comp.pct}%)` : "";
    const dif = delta === 0 ? "M\xE9dia di\xE1ria sem varia\xE7\xE3o" : `${sinal}${fmtMedia(delta)} altas/dia${pctTxt}`;
    return `<div class="comparacao">${dif} face ${rotulo} (${fmtMedia(comp.mediaAnterior)}/dia)</div>`;
  }
  function blocoHomologo(dias, dHom, nomePeriodo) {
    const cmp = diasComparaveis(dias, dHom, getHoje(), dados);
    if (!cmp.atual.length) return "";
    const anterior = cmp.parcial ? diasHomologos(cmp.atual) : dHom;
    const stats = (ds) => estatisticasPeriodo(diasParaMedia(ds, dados, estado.soCompletos), dados);
    const ant = stats(anterior);
    if (!ant.nAlt) {
      return Sync.periodoPorConfirmar(dHom[0], dHom[dHom.length - 1]) ? "" : `<div class="sub" data-homologo>Sem ${estado.soCompletos ? "dias completos" : "registos"} em ${cmp.parcial ? "igual per\xEDodo de " : ""}${nomePeriodo} para comparar.</div>`;
    }
    const comp = comparacaoPeriodo(stats(cmp.atual), ant);
    return comp ? `<div data-homologo>${blocoComparacao(comp, `a ${cmp.parcial ? "igual per\xEDodo de " : ""}${nomePeriodo}`)}</div>` : "";
  }
  var opcaoCompletos = () => `<label class="interruptor opcao-completos"><input type="checkbox" id="soCompletos" ${estado.soCompletos ? "checked" : ""}><span class="pista"></span><span>M\xE9dias s\xF3 com dias completos</span></label>`;
  var textoMedia = (media, nFora) => `m\xE9dia de ${media} altas por dia ${estado.soCompletos ? "completo" : "com registo"}${estado.soCompletos && nFora ? ` (${pl(nFora, "dia incompleto exclu\xEDdo", "dias incompletos exclu\xEDdos")})` : ""}`;
  function blocoCamas(dias, ids, titulo) {
    const linhas = altasPorCama(dias, dados, ids).filter((l) => l.dias);
    const com = linhas.filter((l) => l.camas), sem = linhas.filter((l) => !l.camas);
    if (!com.length) {
      return Sync.admin || !Sync.disponivel ? `<h2 class="tit-seccao">Altas por cama ${titulo}</h2><section class="cartao"><p class="info" data-sem-lotacao>Para ver as altas por cama, indique a lota\xE7\xE3o de cada enfermaria em Defini\xE7\xF5es \u2192 Estrutura do Servi\xE7o.</p></section>` : "";
    }
    const nome = (l) => esc(ENF[l.id]?.nome || l.id);
    return `<h2 class="tit-seccao">Altas por cama ${titulo}</h2>
    <section class="cartao"><div class="tabela-wrap"><table class="tab tab-camas">
      <thead><tr><th scope="col">Enfermaria</th><th scope="col">Camas</th><th scope="col">Dias</th><th scope="col">Altas</th><th scope="col">Altas por cama</th></tr></thead>
      <tbody>${com.sort((a, b) => b.racio - a.racio).map((l) => `<tr data-camas="${esc(l.id)}"><td>${nome(l)}</td><td>${l.camas}</td><td>${l.dias}</td><td>${l.altas}</td><td class="tot">${fmtRacio(l.racio)}</td></tr>`).join("")}</tbody>
    </table></div><p class="info">Altas registadas na enfermaria \xF7 lota\xE7\xE3o atual. \xABDias\xBB s\xE3o os dias com altas registadas na enfermaria: s\xF3 s\xE3o compar\xE1veis enfermarias com um n\xFAmero de dias semelhante.${sem.length ? ` Sem lota\xE7\xE3o indicada: ${sem.map(nome).join(", ")}.` : ""}</p></section>`;
  }
  function blocoUteisFds(dias) {
    const m = mediasSemanaFds(diasParaMedia(dias, dados, estado.soCompletos), dados);
    if (!m.uteis.dias && !m.fds.dias) return "";
    return `<section class="cartao grelha-uteis">
    <div><span class="gu-rot">Dias \xFAteis (exceto feriados)</span><b class="gu-val">${fmtMedia(m.uteis.media)}</b><small>${pl(m.uteis.dias, "dia", "dias")} \xB7 ${pl(m.uteis.soma, "alta", "altas")}</small></div>
    <div><span class="gu-rot">Fins de semana e feriados</span><b class="gu-val">${fmtMedia(m.fds.media)}</b><small>${pl(m.fds.dias, "dia", "dias")} \xB7 ${pl(m.fds.soma, "alta", "altas")}</small></div>
  </section>`;
  }
  var itemObs = (data, area, txt) => `<li><button type="button" class="obs-botao" data-dia="${data}"><span class="obs-quando">${fmtCurta(data)}</span> <b class="obs-area" style="${estiloCorArea(area)}">${esc(area.nome)}</b> \xB7 ${esc(txt)}</button></li>`;
  function blocoPesquisaObs() {
    const q = semAcentos(estado.obsBusca).trim();
    const areaF = estado.obsAreaFiltro || "";
    const todas = [];
    for (const [s, rec] of dados.entries()) {
      for (const a of AREAS) {
        if (areaF && a.id !== areaF) continue;
        const txt = obsArea(rec, a);
        if (!txt) continue;
        if (q && !semAcentos(txt).includes(q) && !fmtCurta(s).includes(q) && !semAcentos(a.nome).includes(q)) continue;
        todas.push({ data: s, area: a, txt });
      }
    }
    todas.sort((x, y) => y.data.localeCompare(x.data));
    const visiveis = todas.slice(0, 30);
    return `<h2 class="tit-seccao">Pesquisar observa\xE7\xF5es</h2>
    <section class="cartao obs-pesquisa">
      <div class="obs-pesquisa-bar">
        <input type="search" id="obsBusca" value="${esc(estado.obsBusca || "")}" placeholder="Procurar texto ou data (ex.: obras, UCIMI)\u2026" aria-label="Pesquisar observa\xE7\xF5es">
        <select id="obsAreaFiltro" aria-label="Filtrar por \xE1rea">
          <option value="">Todas as \xE1reas</option>
          ${AREAS.map((a) => `<option value="${esc(a.id)}" ${areaF === a.id ? "selected" : ""}>${esc(a.nome)}${a.ativa === false ? " (arq.)" : ""}</option>`).join("")}
        </select>
      </div>
      <div id="obsResultados" class="obs-resultados">
        ${visiveis.length ? `<ul class="lista-obs">${visiveis.map((o) => itemObs(o.data, o.area, o.txt)).join("")}</ul>${todas.length > 30 ? `<p class="info">A mostrar as 30 mais recentes de ${todas.length}.</p>` : ""}` : '<p class="info" style="margin:8px 0 0">Sem observa\xE7\xF5es correspondentes.</p>'}
      </div>
    </section>`;
  }
  function vistaTotaisDia() {
    const rec = dados.get(estado.data);
    if (semContagens(rec) && !AREAS.some((a) => obsArea(rec, a))) {
      return `<section class="cartao vazio"><div class="grande">\u{1F4CB}</div><p>N\xE3o existe registo para ${fmtLonga(estado.data)}.</p>
      <button class="btn" data-tab="registo">Registar este dia</button></section>`;
    }
    const areasVis = areasDoDia(rec, estado.data);
    const ts = totalServico(rec);
    const heroi = `<section class="cartao heroi">
    <div class="rot">Total de altas do Servi\xE7o</div>
    <div class="n">${fmtNum(ts)}</div>
    <div class="ind-heroi"><span>Altas retidas <b>${fmtNum(totalServico(rec, AREAS, "ret"))}</b></span><span>Fora de \xE1rea <b>${fmtNum(totalServico(rec, AREAS, "fda"))}</b></span></div>
    <div class="sub">${estadoRegisto(rec).txt} \xB7 ${enfRegistadas(rec)} de ${enfermariasEmVigor(rec, estado.data).length} enfermarias registadas</div>
    <div class="chips-areas">${areasVis.map((a) => `<span>${esc(a.nome)}: ${fmtNum(totalArea(rec, a))}</span>`).join("")}</div>
  </section>`;
    const idsDia = areasVis.flatMap((a) => enfermariasDoPeriodo(a, [estado.data], dados).map(([id]) => id));
    const maxEnf = Math.max(1, ...idsDia.map((id) => valorEnf(rec, id) ?? 0));
    const areas = areasVis.map((a) => {
      const div = INDICADORES.filter((i) => divergeArea(rec, a, i.k));
      const real = div.some((i) => divergeReal(rec, a, i.k));
      const nota = div.length ? `<p class="info">${div.map((i) => `${i.nome}: ${origemArea(rec, a, i.k)}; soma das enfermarias ${somaArea(rec, a, i.k)}, total manual ${manualArea(rec, a, i.k)}`).join(" \xB7 ")}</p>` : "";
      const enfs = enfermariasDoPeriodo(a, [estado.data], dados);
      return `<section class="cartao area-tot" style="${estiloCorArea(a)}">
      <div class="area-tot-cab"><h3>${esc(a.nome)}${a.ativa === false ? ' <small class="badge-arq">arq.</small>' : ""}</h3><span class="n">${fmtNum(totalArea(rec, a))}</span></div>
      <span class="selo ${real ? "aviso-selo" : ""}">${origemArea(rec, a)}</span>
      <div class="area-mini" style="margin-bottom:4px"><span>Retidas <b>${fmtNum(totalArea(rec, a, "ret"))}</b></span><span>Fora de \xE1rea <b>${fmtNum(totalArea(rec, a, "fda"))}</b></span></div>
      ${grelhaInd(enfs.map(([id]) => itemEnf(rec, id)), maxEnf)}${nota}
      ${obsArea(rec, a) ? `<p class="obs-tot"><b>Obs.:</b> ${esc(obsArea(rec, a))}</p>` : ""}
    </section>`;
    }).join("");
    const porEnf = areasVis.flatMap((a) => enfermariasDoPeriodo(a, [estado.data], dados).map(([id]) => itemEnf(rec, id, true, a.cor))).sort((x, y) => (y.alt ?? -1) - (x.alt ?? -1));
    return `${heroi}
    <h2 class="tit-seccao">Por \xE1rea, com discrimina\xE7\xE3o por enfermaria</h2>
    <div class="grelha-areas">${areas}</div>
    <h2 class="tit-seccao">Por enfermaria</h2>
    <section class="cartao">${grelhaInd(porEnf, maxEnf)}</section>`;
  }
  function vistaTotaisPeriodo(dias, cabecalho, txt, diasAnterior = null, homologo = null) {
    const linhas = [];
    const acc = () => ({ s: 0, ms: 0, n: 0 });
    const junta = (o, v, conta) => {
      if (v !== null) {
        o.s += v;
        if (conta) {
          o.ms += v;
          o.n++;
        }
      }
    };
    const areasVis = areasDoPeriodo(dias, dados);
    const enfsPeriodo = [...new Set(areasVis.flatMap((a) => enfermariasDoPeriodo(a, dias, dados).map(([id]) => id)))];
    const somaA = Object.fromEntries(INDICADORES.map((i) => [i.k, Object.fromEntries(areasVis.map((a) => [a.id, acc()]))]));
    const somaE = Object.fromEntries(INDICADORES.map((i) => [i.k, Object.fromEntries(enfsPeriodo.map((id) => [id, acc()]))]));
    const somaT = Object.fromEntries(INDICADORES.map((i) => [i.k, acc()]));
    const pontosGraf = [];
    let nDias = 0, nInc = 0, nObs = 0;
    for (const s of dias) {
      const rec = dados.get(s);
      const obsDia = areasVis.filter((a) => obsArea(rec, a));
      nObs += obsDia.length;
      const er = estadoRegisto(rec);
      pontosGraf.push({
        rotulo: txt.rotGraf ? txt.rotGraf(s) : s.slice(8),
        tip: fmtCurta(s),
        v: er.cls === "vazio" ? null : totalServico(rec, AREAS, "alt"),
        parcial: er.cls === "parcial"
      });
      if (er.cls === "vazio") continue;
      nDias++;
      if (!er.completo) nInc++;
      const conta = er.completo || !estado.soCompletos;
      const t = {};
      INDICADORES.forEach((i) => {
        t[i.k] = totalServico(rec, AREAS, i.k);
        junta(somaT[i.k], t[i.k], conta);
        areasVis.forEach((a) => junta(somaA[i.k][a.id], totalArea(rec, a, i.k), conta));
        enfsPeriodo.forEach((id) => junta(somaE[i.k][id], valorEnf(rec, id, i.k), conta));
      });
      linhas.push(`<tr data-dia="${s}"><td><button type="button" class="linha-botao" aria-label="Abrir ${fmtLonga(s)}">${txt.rotDia(s)} <small style="color:var(--suave)">${diaAbrev(s)}</small></button>${obsDia.length ? ` <span class="marca-obs" title="Com observa\xE7\xF5es" aria-label="Com observa\xE7\xF5es">\u270E</span>` : ""}${er.completo ? "" : ` <span class="marca-inc" title="${er.txt}" aria-label="${er.txt}">\u25D0</span>`}</td>${areasVis.map((a) => `<td class="${manualArea(rec, a) !== null ? "man" : ""}">${fmtNum(totalArea(rec, a))}</td>`).join("")}<td class="tot">${fmtNum(t.alt)}</td><td class="sep">${fmtNum(t.ret)}</td><td>${fmtNum(t.fda)}</td></tr>`);
    }
    const cab = cabecalho(`${pl(nDias, "dia de registo", "dias de registo")}${nInc ? ` (${nInc} ${nInc === 1 ? "incompleto" : "incompletos"})` : ""}`);
    const obs = dias.flatMap((s) => areasVis.filter((a) => obsArea(dados.get(s), a)).map((a) => itemObs(s, a, obsArea(dados.get(s), a))));
    const blocoObs = obs.length ? `<h2 class="tit-seccao">Observa\xE7\xF5es ${txt.doPeriodo}</h2><section class="cartao"><ul class="lista-obs">${obs.join("")}</ul></section>` : "";
    if (!nDias) return `${cab}<section class="cartao vazio"><div class="grande">\u{1F5D3}\uFE0F</div><p>Sem registos ${txt.nestePeriodo}.</p></section>${blocoObs}`;
    const media = (o) => o.n ? fmtMedia(o.ms / o.n) : "\u2014";
    const maxE = Math.max(1, ...Object.values(somaE.alt).map((o) => o.s));
    const maxA = Math.max(1, ...Object.values(somaA.alt).map((o) => o.s));
    const cmp = diasAnterior ? diasComparaveis(dias, diasAnterior, getHoje(), dados) : null;
    const comp = cmp ? comparacaoPeriodo(...[cmp.atual, cmp.anterior].map((ds) => estatisticasPeriodo(diasParaMedia(ds, dados, estado.soCompletos), dados))) : null;
    return `${cab}
    <section class="cartao heroi"><div class="rot">Total de altas do Servi\xE7o ${txt.noPeriodo}</div><div class="n">${somaT.alt.s}</div>
      <div class="ind-heroi"><span>Altas retidas <b>${somaT.ret.s}</b></span><span>Fora de \xE1rea <b>${somaT.fda.s}</b></span></div>
      <div class="sub">${textoMedia(media(somaT.alt), nInc)}</div>
      ${blocoComparacao(comp, cmp?.parcial ? txt.rotAnteriorParcial : txt.rotAnterior)}
      ${homologo ? blocoHomologo(dias, homologo.dias, homologo.nome) : ""}
      <div class="chips-areas">${areasVis.map((a) => `<span>${esc(a.nome)}: ${somaA.alt[a.id].s}</span>`).join("")}</div></section>
    ${opcaoCompletos()}
    ${blocoUteisFds(dias)}
    <h2 class="tit-seccao">Evolu\xE7\xE3o di\xE1ria</h2>
    <section class="cartao">${graficoSvg(pontosGraf, `Altas ${txt.noPeriodo}`, estado.soCompletos)}</section>
    <h2 class="tit-seccao">Totais di\xE1rios</h2>
    <section class="cartao"><div class="tabela-wrap"><table class="tab">
      <thead><tr><th scope="col">Dia</th>${areasVis.map((a) => `<th scope="col" title="${esc(a.nome)}">${esc(a.id)}</th>`).join("")}<th scope="col">Altas</th><th scope="col" class="sep">Retidas</th><th scope="col">Fora de \xE1rea</th></tr></thead>
      <tbody>${linhas.join("")}</tbody>
      <tfoot><tr><td>Total</td>${areasVis.map((a) => `<td>${somaA.alt[a.id].s}</td>`).join("")}<td>${somaT.alt.s}</td><td class="sep">${somaT.ret.s}</td><td>${somaT.fda.s}</td></tr>
      <tr><td>M\xE9dia/dia</td>${areasVis.map((a) => `<td>${media(somaA.alt[a.id])}</td>`).join("")}<td>${media(somaT.alt)}</td><td class="sep">${media(somaT.ret)}</td><td>${media(somaT.fda)}</td></tr></tfoot>
    </table></div><p class="info">Colunas das \xE1reas (${areasVis.map((a) => esc(a.id)).join(", ")}): altas por \xE1rea; * total da \xE1rea introduzido manualmente; \u25D0 registo incompleto (nem todas as \xE1reas t\xEAm total completo). M\xE9dia/dia: soma da coluna \xF7 n\xFAmero de dias${estado.soCompletos ? " completos" : ""} com valor nessa coluna. ${nObs ? " \u270E dia com observa\xE7\xF5es." : ""} Toque ou clique num dia para o abrir.</p></section>
    <h2 class="tit-seccao">Por \xE1rea ${txt.noPeriodo}</h2>
    <section class="cartao">${grelhaInd(areasVis.map((a) => ({ nome: a.nome, cor: a.cor, ponto: true, alt: somaA.alt[a.id].s, ret: somaA.ret[a.id].s, fda: somaA.fda[a.id].s })), maxA)}
      <p class="info">Soma dos totais di\xE1rios de cada \xE1rea (incluindo totais introduzidos manualmente).</p></section>
    <h2 class="tit-seccao">Por enfermaria ${txt.noPeriodo}</h2>
    <section class="cartao">${grelhaInd(enfsPeriodo.map((id) => ({ nome: ENF[id]?.nome || id, cor: ENF[id]?.area?.cor || "#0b4f5c", ponto: true, alt: somaE.alt[id].s, ret: somaE.ret[id].s, fda: somaE.fda[id].s })), maxE)}
      <p class="info">Soma dos valores registados por enfermaria (n\xE3o inclui totais de \xE1rea introduzidos apenas manualmente).</p></section>
    ${blocoCamas(dias, enfsPeriodo, txt.noPeriodo)}${blocoObs}`;
  }
  function vistaTotaisMes() {
    const { ano, mes } = estado.mesCal;
    const dias = Array.from({ length: ultimoDiaMes(ano, mes) }, (_, i) => `${ano}-${pad(mes + 1)}-${pad(i + 1)}`);
    const dAnt = new Date(ano, mes - 1, 1);
    const diasAnt = Array.from({ length: ultimoDiaMes(dAnt.getFullYear(), dAnt.getMonth()) }, (_, i) => `${dAnt.getFullYear()}-${pad(dAnt.getMonth() + 1)}-${pad(i + 1)}`);
    return vistaTotaisPeriodo(
      dias,
      (sub) => `<div class="cal-cab cartao" style="margin-bottom:12px">
      <button class="icone" data-acao="mes-ant" aria-label="M\xEAs anterior">${SVG.esq}</button>
      <h2>${nomeMes(ano, mes)}<small>${sub}</small></h2>
      <button class="icone" data-acao="mes-seg" aria-label="M\xEAs seguinte">${SVG.dir}</button></div>`,
      { rotDia: (s) => s.slice(8), rotGraf: (s) => s.slice(8), noPeriodo: "no m\xEAs", nestePeriodo: "neste m\xEAs", doPeriodo: "do m\xEAs", rotAnterior: "ao m\xEAs anterior", rotAnteriorParcial: "a igual per\xEDodo do m\xEAs anterior" },
      diasAnt,
      { dias: diasHomologos(dias), nome: nomeMes(ano - 1, mes) }
    );
  }
  function vistaTotaisSemana() {
    const sem = rotuloSemana(estado.data);
    const dias = Array.from({ length: 7 }, (_, i) => somaDias(sem.de, i));
    const diasAnt = Array.from({ length: 7 }, (_, i) => somaDias(sem.de, i - 7));
    return vistaTotaisPeriodo(
      dias,
      (sub) => `<div class="cal-cab cartao" style="margin-bottom:12px">
      <button class="icone" data-acao="sem-ant" aria-label="Semana anterior">${SVG.esq}</button>
      <h2>${sem.titulo}<small>${sem.intervalo} \xB7 ${sub}</small></h2>
      <button class="icone" data-acao="sem-seg" aria-label="Semana seguinte">${SVG.dir}</button></div>`,
      { rotDia: (s) => `${s.slice(8)}/${s.slice(5, 7)}`, rotGraf: (s) => diaAbrev(s), noPeriodo: "na semana", nestePeriodo: "nesta semana", doPeriodo: "da semana", rotAnterior: "\xE0 semana anterior", rotAnteriorParcial: "a igual per\xEDodo da semana anterior" },
      diasAnt
    );
  }
  function vistaTotaisAno() {
    const ano = estado.mesCal.ano;
    const diasAno = [];
    for (let m = 0; m < 12; m++) {
      const n = ultimoDiaMes(ano, m);
      for (let d = 1; d <= n; d++) diasAno.push(`${ano}-${pad(m + 1)}-${pad(d)}`);
    }
    const areasVis = areasDoPeriodo(diasAno, dados);
    const linhasMes = [];
    const pontosMes = [];
    let totAlt = 0, totRet = 0, totFda = 0, nDias = 0;
    const somaA = Object.fromEntries(areasVis.map((a) => [a.id, 0]));
    for (let m = 0; m < 12; m++) {
      const n = ultimoDiaMes(ano, m);
      const diasMes = Array.from({ length: n }, (_, i) => `${ano}-${pad(m + 1)}-${pad(i + 1)}`);
      const st = estatisticasPeriodo(diasMes, dados);
      pontosMes.push({ rotulo: MESES[m].slice(0, 3), tip: `${MESES[m]} de ${ano}`, v: st.nAlt ? st.totalAlt : null });
      if (!st.nAlt && !st.nRet && !st.nFda) continue;
      nDias += st.nAlt;
      totAlt += st.totalAlt;
      totRet += st.totalRet;
      totFda += st.totalFda;
      const porA = Object.fromEntries(areasVis.map((a) => [a.id, 0]));
      for (const s of diasMes) {
        const r = dados.get(s);
        if (semContagens(r)) continue;
        areasVis.forEach((a) => {
          const t = totalArea(r, a);
          if (t !== null) {
            porA[a.id] += t;
            somaA[a.id] += t;
          }
        });
      }
      linhasMes.push(`<tr data-mes="${ano}-${pad(m + 1)}"><td><button type="button" class="linha-botao" aria-label="Abrir ${MESES[m]} de ${ano}">${MESES[m].slice(0, 3)}. <small style="color:var(--suave)">(${st.nAlt}d)</small></button></td>${areasVis.map((a) => `<td>${porA[a.id]}</td>`).join("")}<td class="tot">${st.totalAlt}</td><td class="sep">${st.totalRet}</td><td>${st.totalFda}</td></tr>`);
    }
    const diasComRegisto = diasAno.filter((d) => !semContagens(dados.get(d)));
    const nInc = diasComRegisto.length - diasParaMedia(diasComRegisto, dados, true).length;
    const stMedia = estatisticasPeriodo(diasParaMedia(diasAno, dados, estado.soCompletos), dados);
    const cab = `<div class="cal-cab cartao" style="margin-bottom:12px">
    <button class="icone" data-acao="ano-ant" aria-label="Ano anterior">${SVG.esq}</button>
    <h2>Ano de ${ano}<small>${pl(nDias, "dia de registo", "dias de registo")}</small></h2>
    <button class="icone" data-acao="ano-seg" aria-label="Ano seguinte">${SVG.dir}</button></div>`;
    if (!nDias) return `${cab}<section class="cartao vazio"><div class="grande">\u{1F4C6}</div><p>Sem registos em ${ano}.</p></section>`;
    const enfsPeriodo = [...new Set(areasVis.flatMap((a) => enfermariasDoPeriodo(a, diasAno, dados).map(([id]) => id)))];
    const somaE = Object.fromEntries(INDICADORES.map((i) => [i.k, Object.fromEntries(enfsPeriodo.map((id) => [id, 0]))]));
    for (const s of diasAno) {
      const rec = dados.get(s);
      if (semContagens(rec)) continue;
      INDICADORES.forEach((i) => enfsPeriodo.forEach((id) => {
        const v = valorEnf(rec, id, i.k);
        if (v !== null) somaE[i.k][id] += v;
      }));
    }
    const maxE = Math.max(1, ...Object.values(somaE.alt));
    return `${cab}
    <section class="cartao heroi"><div class="rot">Total de altas do Servi\xE7o em ${ano}</div><div class="n">${totAlt}</div>
      <div class="ind-heroi"><span>Altas retidas <b>${totRet}</b></span><span>Fora de \xE1rea <b>${totFda}</b></span></div>
      <div class="sub">${textoMedia(fmtMedia(stMedia.nAlt ? stMedia.totalAlt / stMedia.nAlt : null), nInc)}</div>
      ${blocoHomologo(diasAno, diasHomologos(diasAno), String(ano - 1))}
      <div class="chips-areas">${areasVis.map((a) => `<span>${esc(a.nome)}: ${somaA[a.id]}</span>`).join("")}</div></section>
    ${opcaoCompletos()}
    ${blocoUteisFds(diasAno)}
    <h2 class="tit-seccao">Evolu\xE7\xE3o mensal</h2>
    <section class="cartao">${graficoSvg(pontosMes, `Altas mensais em ${ano}`)}</section>
    <h2 class="tit-seccao">Totais mensais</h2>
    <section class="cartao"><div class="tabela-wrap"><table class="tab">
      <thead><tr><th scope="col">M\xEAs</th>${areasVis.map((a) => `<th scope="col" title="${esc(a.nome)}">${esc(a.id)}</th>`).join("")}<th scope="col">Altas</th><th scope="col" class="sep">Retidas</th><th scope="col">Fora de \xE1rea</th></tr></thead>
      <tbody>${linhasMes.join("")}</tbody>
      <tfoot><tr><td>Total</td>${areasVis.map((a) => `<td>${somaA[a.id]}</td>`).join("")}<td>${totAlt}</td><td class="sep">${totRet}</td><td>${totFda}</td></tr></tfoot>
    </table></div><p class="info">Toque ou clique num m\xEAs para abrir o respetivo resumo mensal.</p></section>
    <h2 class="tit-seccao">Por enfermaria em ${ano}</h2>
    <section class="cartao">${grelhaInd(enfsPeriodo.map((id) => ({ nome: ENF[id]?.nome || id, cor: ENF[id]?.area?.cor || "#0b4f5c", ponto: true, alt: somaE.alt[id], ret: somaE.ret[id], fda: somaE.fda[id] })), maxE)}</section>
    ${blocoCamas(diasAno, enfsPeriodo, `em ${ano}`)}`;
  }
  function vistaTotais() {
    const seg = `<div class="segmentado" role="group" aria-label="Per\xEDodo dos totais">
    <button data-seg="dia" class="${estado.vistaTotais === "dia" ? "ativo" : ""}">Dia</button>
    <button data-seg="semana" class="${estado.vistaTotais === "semana" ? "ativo" : ""}">Semana</button>
    <button data-seg="mes" class="${estado.vistaTotais === "mes" ? "ativo" : ""}">M\xEAs</button>
    <button data-seg="ano" class="${estado.vistaTotais === "ano" ? "ativo" : ""}">Ano</button></div>`;
    const corpo = estado.vistaTotais === "ano" ? vistaTotaisAno() : estado.vistaTotais === "mes" ? vistaTotaisMes() : estado.vistaTotais === "semana" ? vistaTotaisSemana() : blocoData() + blocoCalendario() + vistaTotaisDia();
    return seg + corpo + blocoPesquisaObs();
  }

  // src/ui/exportar.js
  var onRenderRemoto2 = () => {
  };
  function configurarVistaExportar(fn) {
    onRenderRemoto2 = fn;
  }
  function atalhosPeriodo() {
    const hoje = getHoje();
    const h = deIso(hoje);
    const y = h.getFullYear(), m = h.getMonth();
    const pm = new Date(y, m - 1, 1);
    const seg = inicioSemana(hoje);
    return [
      ["Hoje", hoje, hoje],
      ["Ontem", somaDias(hoje, -1), somaDias(hoje, -1)],
      ["Esta semana", seg, hoje],
      ["Semana anterior", somaDias(seg, -7), somaDias(seg, -1)],
      ["Este m\xEAs", `${y}-${pad(m + 1)}-01`, hoje],
      ["M\xEAs anterior", iso(pm), iso(new Date(y, m, 0))],
      ["\xDAltimos 30 dias", somaDias(hoje, -29), hoje],
      ["Este ano", `${y}-01-01`, hoje],
      ["Ano anterior", `${y - 1}-01-01`, `${y - 1}-12-31`]
    ];
  }
  function vistaExportar() {
    const f = estado.exp;
    const at = atalhosPeriodo();
    const datasValidas = [];
    if (f.de <= f.ate && periodoValido(f)) {
      for (let d = f.de; d <= f.ate; d = somaDias(d, 1)) datasValidas.push(d);
    }
    const areasVis = areasDoPeriodo(datasValidas, dados);
    const areasSel = areasVis.filter((a) => f.areas.has(a.id));
    const areasFora = areasVis.filter((a) => !f.areas.has(a.id) && datasValidas.some((d) => temValorArea(dados.get(d), a)));
    if (Sync.ativo && f.de <= f.ate && periodoValido(f) && f.de < Sync.corte) {
      Sync.garantirPeriodo(f.de, f.ate).then((mudou) => {
        if (mudou && estado.tab === "exportar") onRenderRemoto2();
      });
    }
    const tabs = construirTabelas(f);
    const tab = tabs[0] || { nComRegisto: 0, nExcluidos: 0, temIncompletos: false };
    const resumoInds = tabs.length ? tabs.map((t) => `${t.nomeInd}: ${t.somas[t.somas.length - 1] ?? 0}`).join(" \xB7 ") : "nenhum indicador selecionado";
    return `<section class="cartao">
      <h2 class="tit">Per\xEDodo</h2>
      <div class="grelha2">
        <label class="campo">De<input type="date" data-exp="de" value="${f.de}"></label>
        <label class="campo">At\xE9<input type="date" data-exp="ate" value="${f.ate}"></label>
      </div>
      <div class="chips">${at.map(([r, de, ate], i) => `<button class="chip ${f.de === de && f.ate === ate ? "ativo" : ""}" data-atalho="${i}">${r}</button>`).join("")}</div>
    </section>
    <section class="cartao">
      <h2 class="tit">Indicadores</h2>
      <div class="chips">${INDICADORES.map((i) => `<button class="chip ${f.ind.has(i.k) ? "ativo" : ""}" data-toggle-ind="${i.k}">${i.nome}</button>`).join("")}</div>
      <p class="info">No CSV, os indicadores surgem em colunas lado a lado; no XLSX, em folhas separadas; no PDF, em sec\xE7\xF5es separadas.</p>
    </section>
    <section class="cartao">
      <h2 class="tit">\xC1reas <span><button class="link" data-acao="areas-todas">Todas</button></span></h2>
      <div class="chips">${areasVis.map((a) => `<button class="chip ${f.areas.has(a.id) ? "ativo" : ""}" style="--cor:${a.cor}" data-toggle-area="${esc(a.id)}">${esc(a.nome)}${a.ativa === false ? " (arq.)" : ""}</button>`).join("")}</div>
      ${areasFora.length ? `<p class="info" data-areas-fora>\u26A0 Com valores no per\xEDodo, mas fora da exporta\xE7\xE3o e dos seus totais: ${areasFora.map((a) => esc(a.nome)).join(", ")}.</p>` : ""}
    </section>
    <section class="cartao">
      <h2 class="tit">Enfermarias <span><button class="link" data-acao="enf-todas">Todas</button><button class="link" data-acao="enf-nenhuma">Nenhuma</button></span></h2>
      ${areasSel.length ? areasSel.map((a) => {
      const lista = enfermariasDoPeriodo(a, datasValidas, dados);
      return `<div class="grupo-enf" style="${estiloCorArea(a)}"><h3>${esc(a.nome)}${a.ativa === false ? " (arq.)" : ""}</h3>
          <div class="chips">${lista.map(([id, nome, meta2]) => `<button class="chip ${f.enf.has(id) ? "ativo" : ""}" data-toggle-enf="${esc(id)}">${esc(nome)}${meta2 && meta2.ativa === false ? " (arq.)" : ""}</button>`).join("")}</div></div>`;
    }).join("") : '<p class="info">Selecione pelo menos uma \xE1rea.</p>'}
      <p class="info">O ficheiro inclui as enfermarias selecionadas e o total de cada \xE1rea selecionada.</p>
    </section>
    <section class="cartao">
      <label class="interruptor"><input type="checkbox" data-exp="vazios" ${f.vazios ? "checked" : ""}><span class="pista"></span><span>Incluir dias sem registo</span></label>
      <label class="interruptor" style="margin-top:10px"><input type="checkbox" data-exp="excluirIncompletos" ${f.excluirIncompletos ? "checked" : ""}><span class="pista"></span><span>Excluir dias com registo incompleto</span></label>
      ${podePartilhar ? `<div class="segmentado" style="margin:12px 0 0;box-shadow:none;background:var(--fundo)">
        <button data-acao-exp="descarregar" class="${f.acao === "descarregar" ? "ativo" : ""}">Descarregar</button>
        <button data-acao-exp="partilhar" class="${f.acao === "partilhar" ? "ativo" : ""}">Partilhar</button></div>` : ""}
      <p class="info">${f.de > f.ate ? "\u26A0 A data inicial \xE9 posterior \xE0 data final." : !periodoValido(f) ? "\u26A0 O per\xEDodo n\xE3o pode exceder cinco anos." : `${pl(tab.nComRegisto, "dia", "dias")} com registo no per\xEDodo${tab.nExcluidos ? ` (${tab.nExcluidos} ${tab.nExcluidos === 1 ? "incompleto exclu\xEDdo" : "incompletos exclu\xEDdos"})` : ""} \xB7 ${resumoInds}${tab.temIncompletos ? " \xB7 inclui dias com registo incompleto (assinalados no ficheiro)" : ""}`}</p>
      <div class="botoes-exp">
        <button class="btn" data-exportar="csv">CSV<small>texto</small></button>
        <button class="btn" data-exportar="xlsx">XLSX<small>Excel</small></button>
        <button class="btn" data-exportar="pdf">PDF<small>relat\xF3rio</small></button>
      </div>
    </section>`;
  }

  // src/ui/definicoes.js
  var ROTULOS_SYNC = {
    "desligado": ["Sem sess\xE3o iniciada", "off"],
    "a-ligar": ["A ligar\u2026", "pend"],
    "sincronizado": ["Sincronizado", "ok"],
    "pendente": ["A enviar altera\xE7\xF5es\u2026", "pend"],
    "sem-rede": ["Sem rede \xB7 as altera\xE7\xF5es ser\xE3o enviadas quando houver liga\xE7\xE3o", "off"],
    "erro": ["Erro de sincroniza\xE7\xE3o", "erro"],
    "sem-acesso": ["Conta sem acesso", "erro"]
  };
  function chaveEstadoSync() {
    if (!Sync.user) return "desligado";
    if (Sync.acesso === "sem-acesso" || Sync.acesso === "sem-config") return "sem-acesso";
    return Sync.estado;
  }
  var preferenciaTema = () => localStorage.getItem("tema") || "auto";
  var PALETAS = [
    ["petroleo", "Azul petr\xF3leo", "#12808f"],
    ["cinzento", "Cinzento", "#6b7280"],
    ["marinho", "Azul-marinho", "#3b66b0"],
    ["verde", "Verde-floresta", "#2f8058"],
    ["ameixa", "Ameixa", "#8d4c96"],
    ["castanho", "Castanho", "#946639"]
  ];
  var preferenciaPaleta = () => localStorage.getItem("paleta") || "petroleo";
  var instalada = () => matchMedia("(display-mode: standalone)").matches || matchMedia("(display-mode: window-controls-overlay)").matches || navigator.standalone === true;
  function plataforma() {
    const ua = navigator.userAgent;
    const ios = /iPad|iPhone|iPod/.test(ua) || /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
    const nav = /Edg|EdgiOS|EdgA/.test(ua) ? "edge" : /CriOS|Chrome|Chromium/.test(ua) ? "chrome" : /FxiOS|Firefox/.test(ua) ? "firefox" : /Safari/.test(ua) ? "safari" : "outro";
    const so = ios ? "ios" : /Android/.test(ua) ? "android" : /Macintosh|Mac OS X/.test(ua) ? "macos" : /Windows/.test(ua) ? "windows" : "outro";
    return { so, nav };
  }
  function passosInstalacao() {
    const { so, nav } = plataforma();
    const T = (t) => `<span class="tecla">${t}</span>`;
    if (so === "ios") return {
      titulo: "iPhone / iPad",
      passos: nav === "safari" || nav === "outro" ? [`Toque em ${T("Partilhar")} (o quadrado com a seta, na barra do Safari).`, `Escolha ${T("Adicionar ao ecr\xE3 principal")} e confirme em ${T("Adicionar")}.`, "Abra a app a partir do \xEDcone \xABAltas MI\xBB."] : [`Toque em ${T("Partilhar")} (na barra de endere\xE7o ou no menu \u22EF do navegador).`, `Escolha ${T("Adicionar ao ecr\xE3 principal")}. Se a op\xE7\xE3o n\xE3o aparecer, abra este endere\xE7o no Safari.`, "Abra a app a partir do \xEDcone \xABAltas MI\xBB."]
    };
    if (so === "android") return {
      titulo: "Android",
      passos: nav === "firefox" ? [`No menu ${T("\u22EE")}, escolha ${T("Instalar")} ou ${T("Adicionar ao ecr\xE3 principal")}.`] : [`Toque em ${T("Instalar")} no cabe\xE7alho da app ou, no menu ${T("\u22EE")} do Chrome, em ${T("Instalar aplica\xE7\xE3o")} / ${T("Adicionar ao ecr\xE3 principal")}.`, "Abra a app a partir do \xEDcone \xABAltas MI\xBB."]
    };
    if (so === "macos" && nav === "safari") return {
      titulo: "Mac (Safari)",
      passos: [`No menu ${T("Ficheiro")}, escolha ${T("Adicionar \xE0 Dock\u2026")} (macOS Sonoma 14 ou posterior).`, "A app passa a abrir a partir da Dock e do Launchpad, numa janela pr\xF3pria."]
    };
    if (nav === "firefox") return {
      titulo: so === "macos" ? "Mac (Firefox)" : "Computador (Firefox)",
      passos: ["O Firefox para computador pode n\xE3o permitir instalar aplica\xE7\xF5es web.", `Abra este endere\xE7o no ${so === "macos" ? "Safari, Chrome ou Edge" : "Chrome ou Edge"} e siga as instru\xE7\xF5es que a\xED surgem. Pode tamb\xE9m usar a app no Firefox, sem a instalar.`]
    };
    return {
      titulo: so === "macos" ? "Mac (Chrome / Edge)" : so === "windows" ? "Windows (Chrome / Edge)" : "Computador",
      passos: [`Clique em ${T("Instalar")} no cabe\xE7alho da app ou no \xEDcone de instala\xE7\xE3o \xE0 direita da barra de endere\xE7o.`, `Em alternativa, no menu do navegador: ${nav === "edge" ? `${T("Aplica\xE7\xF5es")} \u2192 ${T("Instalar este site como uma aplica\xE7\xE3o")}` : `${T("Transmitir, guardar e partilhar")} \u2192 ${T("Instalar p\xE1gina como app")}`}.`, `A app abre numa janela pr\xF3pria e fica dispon\xEDvel no menu ${so === "macos" ? "Aplica\xE7\xF5es / Launchpad" : "Iniciar"}.`]
    };
  }
  var getPedidoInstalacao = () => null;
  function configurarVistaDefinicoes({ pedidoInstalacao: pedidoInstalacao2 }) {
    getPedidoInstalacao = pedidoInstalacao2;
  }
  var dobra = (id, titulo, n, corpo, classe = "") => `<details class="dobra ${classe}" data-dobra="${id}" ${estado.dobrasAbertas.has(id) ? "open" : ""}>
    <summary><h3>${titulo}</h3><span class="dobra-n">${n}</span></summary>${corpo}</details>`;
  function listaEmails(lista, rotulo) {
    const itens = Sync.config?.[lista] || [];
    return dobra(lista, rotulo, itens.length, `
    ${itens.length ? `<ul>${itens.map((e) => {
      const nome = limparNome(Sync.nomes[String(e).toLowerCase()]);
      return `<li><span class="ua"><span class="ua-nome ${nome ? "" : "sem"}">${nome ? esc(nome) : "Sem nome"}</span><span class="ua-email">${esc(e)}</span></span>
        <span class="ua-acoes"><button class="link" data-editar-nome="${esc(e)}" aria-label="Alterar o nome de ${esc(e)}">Nome</button>${lista === "admins" && itens.length === 1 ? "" : `<button class="link perigo-link" data-remover="${lista}" data-email="${esc(e)}" aria-label="Retirar ${esc(e)}">Retirar</button>`}</span></li>`;
    }).join("")}</ul>` : '<p class="info">Nenhum.</p>'}
    <form class="linha-add" data-form="add-${lista}" autocomplete="off">
      <input type="text" name="nome" maxlength="${MAX_NOME}" placeholder="Nome (p. ex. Dr. Lu\xEDs Pinheiro)" aria-label="Nome do utilizador a adicionar">
      <input type="email" name="email" placeholder="nome@gmail.com" required aria-label="E-mail a adicionar">
      <button class="btn sec pequeno" type="submit">Adicionar</button>
    </form>`, "lista-acesso");
  }
  function blocoSincronizacao() {
    if (!Sync.disponivel) return "";
    const [rot, cls] = ROTULOS_SYNC[chaveEstadoSync()];
    const erro = Sync.erro ? `<div class="aviso">${esc(Sync.erro)}</div>` : "";
    const quem = Sync.user ? `<p class="info" style="margin-top:0">Sess\xE3o iniciada como <b>${esc(Sync.nomeProprio || "utilizador")}</b>${Sync.nomeProprio !== Sync.email ? ` (${esc(Sync.email)})` : ""}.${Sync.acesso === "autorizado" ? ` <button class="link" data-editar-nome="${esc(Sync.email)}">Alterar o meu nome</button>` : ""}</p>` : "";
    const sair = '<div class="botoes-linha"><button class="btn sec" data-acao="sync-sair">Terminar sess\xE3o</button></div>';
    let corpo;
    if (!Sync.pronto) corpo = '<p class="info">A preparar a sincroniza\xE7\xE3o\u2026</p>';
    else if (!Sync.user) {
      corpo = `<p class="info" style="margin-top:0">Inicie sess\xE3o com uma conta Google autorizada para partilhar o registo do Servi\xE7o com os restantes utilizadores e aceder-lhe a partir de qualquer dispositivo. Sem sess\xE3o, os dados ficam apenas neste dispositivo.</p>
      ${erro}<div class="botoes-linha"><button class="btn" data-acao="sync-google">Entrar com Google</button></div>`;
    } else if (Sync.acesso === "desconhecido") {
      corpo = `${quem}<p class="info">A verificar o acesso\u2026</p>${erro}`;
    } else if (Sync.acesso === "sem-config") {
      corpo = `${quem}<p class="info">O acesso partilhado ainda n\xE3o foi configurado. Se \xE9 o respons\xE1vel pelo registo, torne-se administrador: poder\xE1 depois autorizar as contas Google dos restantes utilizadores.</p>
      ${erro}<div class="botoes-linha"><button class="btn" data-acao="sync-admin">Tornar-me administrador</button></div>${sair}`;
    } else if (Sync.acesso === "sem-acesso") {
      corpo = `${quem}<div class="aviso">Esta conta n\xE3o est\xE1 autorizada a aceder ao registo partilhado. Pe\xE7a ao administrador que adicione o e-mail ${esc(Sync.email)}.</div>
      <div class="botoes-linha"><button class="btn" data-acao="sync-verificar">Verificar novamente</button></div>${sair}`;
    } else {
      const nProprios = Sync.pendentesProprios().length;
      const nPend = Sync.porEnviar();
      const nOutros = pendentesLocais.size - nProprios;
      const botoesDiag = Sync.leitor ? nProprios ? '<div class="botoes-linha"><button class="btn perigo pequeno" data-acao="sync-repor-servidor">Repor valores do servidor</button></div>' : "" : nPend || Sync.falhasDia.size ? `<div class="botoes-linha">${nPend ? `<button class="btn sec pequeno" data-acao="sync-agora">Sincronizar agora (${nPend})</button>` : ""}${Sync.falhasDia.size ? '<button class="btn perigo pequeno" data-acao="sync-repor-servidor">Repor valores do servidor</button>' : ""}</div>` : "";
      const notaPend = (Sync.leitor && nProprios ? `<p class="info" data-leitor-locais>\u26A0 Este dispositivo tem ${pl(nProprios, "valor introduzido", "valores introduzidos")} que n\xE3o ${nProprios === 1 ? "est\xE1" : "est\xE3o"} no registo partilhado. Uma conta de consulta n\xE3o ${nProprios === 1 ? "o" : "os"} pode enviar.</p>` : "") + (nPend ? `<p class="info">${pl(nPend, "altera\xE7\xE3o pendente", "altera\xE7\xF5es pendentes")} de envio neste dispositivo.</p>` : "") + (nOutros ? `<p class="info" data-pend-outros>\u26A0 Neste dispositivo h\xE1 ${pl(nOutros, "altera\xE7\xE3o", "altera\xE7\xF5es")} de outra conta por enviar, ainda n\xE3o ${nOutros === 1 ? "partilhada" : "partilhadas"}. ${nOutros === 1 ? "Ser\xE1 enviada" : "Ser\xE3o enviadas"} quando essa conta voltar a iniciar sess\xE3o aqui.</p>` : "");
      corpo = `${quem}${Sync.leitor ? '<p class="info" data-papel><b>Conta s\xF3 de consulta:</b> pode ver e exportar, mas n\xE3o alterar o registo.</p>' : ""}<p class="info">O registo \xE9 partilhado pelas contas autorizadas. Em cada enfermaria e em cada total de \xE1rea prevalece a edi\xE7\xE3o mais recente.</p>
      <p class="estado-sync ${cls}"><i></i><span id="estadoSync">${rot}</span>${Sync.ultimaSinc ? ` <small>\xB7 ${Sync.ultimaSinc.toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" })}</small>` : ""}</p>
      ${notaPend}${erro}${botoesDiag}${sair}`;
      if (Sync.admin) {
        corpo += `<div class="admin-acesso"><h3 class="tit" style="margin-top:14px">Gest\xE3o de acessos</h3>
        <p class="info" style="margin-top:0">Apenas as contas destas listas t\xEAm acesso ao registo. As de consulta podem ver e exportar, mas n\xE3o alterar; para mudar o papel de uma conta, adicione-a \xE0 outra lista. Os administradores podem tamb\xE9m gerir as listas e os nomes. Cada utilizador pode alterar o pr\xF3prio nome.</p>
        ${listaEmails("emails", "Utilizadores autorizados")}
        ${listaEmails("leitores", "S\xF3 consulta")}
        ${listaEmails("admins", "Administradores")}
        <p class="info" data-appcheck>Firebase App Check: ${{ ok: "ativo neste dispositivo", erro: "\u26A0 configurado, mas a verifica\xE7\xE3o falhou neste dispositivo", "a-verificar": "a verificar\u2026" }[Sync.appCheck] || "por configurar"}.</p></div>`;
      }
    }
    return `<h2 class="tit-seccao" id="seccaoSync">Conta e sincroniza\xE7\xE3o</h2><section class="cartao">${corpo}</section>`;
  }
  var botoesMover = (tipo, x, i, n) => ["cima", "baixo"].map((dir, k) => {
    const limite = k ? i === n - 1 : i === 0;
    return `<button type="button" class="link btn-mover" data-mover="${tipo}" data-id="${esc(x.id)}" data-dir="${k ? 1 : -1}" aria-label="Mover ${esc(x.nome)} para ${dir}" title="Mover para ${dir}" ${limite ? "disabled" : ""}>${k ? "\u2193" : "\u2191"}</button>`;
  }).join("");
  var notaVigencia = (x) => {
    const t = textoVigencia(x, (id) => AREA_POR_ID[id]?.nome || id);
    return t ? `<small class="vigencia">${esc(t)}</small>` : "";
  };
  var campoDesde = (rot) => `<label class="campo campo-desde">Em funcionamento desde<input type="date" name="desde" value="${getHoje()}" max="${getHoje()}" aria-label="${rot} em funcionamento desde"></label>`;
  function blocoEstrutura() {
    if (!Sync.ativo || !Sync.admin) return "";
    const nAtivas = areasAtivas().length;
    const listaAreas = AREAS.map((a, i) => {
      const nEnf = ENF_LISTA.filter((e) => e.area === a.id && e.ativa).length;
      const totalEnf = ENF_LISTA.filter((e) => areasDaEnf(e).has(a.id)).length;
      const podeRemover = !AREA_BASE_IDS.has(a.id) && totalEnf === 0 && ![...dados.values()].some((r) => temValorArea(r, a));
      const podeArquivar = !(a.ativa && nAtivas <= 1);
      return `<li class="enf-item${a.ativa ? "" : " enf-arq"}">
      <span class="area-item-rot"><i class="ponto-area" style="background:${a.cor}"></i><b>${esc(a.nome)}</b> <small class="ua-email">(${esc(a.id)} \xB7 ${pl(nEnf, "enf.", "enf.")})</small>${a.ativa ? "" : ' <span class="badge-arq">arquivada</span>'}${notaVigencia(a)}</span>
      <span class="ua-acoes">
        ${botoesMover("area", a, i, AREAS.length)}
        <button type="button" class="link" data-area-editar="${esc(a.id)}">Editar</button>
        ${podeArquivar ? `<button type="button" class="link${a.ativa ? " perigo-link" : ""}" data-area-toggle="${esc(a.id)}">${a.ativa ? "Arquivar" : "Reativar"}</button>` : ""}
        ${podeRemover ? `<button type="button" class="link perigo-link" data-area-remover="${esc(a.id)}">Remover</button>` : ""}
      </span>
    </li>`;
    }).join("");
    const porArea = AREAS.filter((a) => a.ativa || ENF_LISTA.some((e) => e.area === a.id)).map((a) => {
      const itens = ENF_LISTA.filter((e) => e.area === a.id);
      return `<div class="est-area" style="${estiloCorArea(a)}">
      <h3>${esc(a.nome)}${a.ativa ? "" : ' <span class="badge-arq">arquivada</span>'}</h3>
      ${itens.length ? `<ul class="lista-enf">${itens.map((e, i) => `<li class="enf-item${e.ativa ? "" : " enf-arq"}">
        <span><b>${esc(e.nome)}</b> <small class="ua-email">(${esc(e.id)})</small>${e.opcional ? ' <span class="badge-opt">opcional</span>' : ""}${e.ativa ? "" : ' <span class="badge-arq">arquivada</span>'}${notaVigencia(e)}</span>
        <span class="ua-acoes">
          ${botoesMover("enf", e, i, itens.length)}
          <button type="button" class="link" data-enf-editar="${esc(e.id)}">Editar</button>
          <button type="button" class="link${e.ativa ? " perigo-link" : ""}" data-enf-toggle="${esc(e.id)}">${e.ativa ? "Arquivar" : "Reativar"}</button>
          ${!ENF_BASE_IDS.has(e.id) && ![...dados.values()].some((r) => temValorEnf(r, e.id)) ? `<button type="button" class="link perigo-link" data-enf-remover="${esc(e.id)}">Remover</button>` : ""}
        </span>
      </li>`).join("")}</ul>` : '<p class="info" style="margin:2px 0 6px">Sem enfermarias nesta \xE1rea.</p>'}
    </div>`;
    }).join("");
    const optsAreas = areasAtivas().map((a) => `<option value="${esc(a.id)}">${esc(a.nome)}</option>`).join("");
    return `<h2 class="tit-seccao">Estrutura do Servi\xE7o</h2>
    <section class="cartao">
      <p class="info" style="margin-top:0">Crie, edite, ordene, arquive ou remova \xE1reas e enfermarias (por exemplo, conting\xEAncias). Mudar uma enfermaria de \xE1rea, arquiv\xE1-la ou torn\xE1-la facultativa vale a partir da data que indicar: os dias anteriores mant\xEAm os totais e a completude que tinham. S\xF3 pode remover o que foi criado por si e n\xE3o tem valores registados.</p>
      ${dobra("areas", "\xC1reas", nAtivas, `<ul class="lista-enf lista-areas">${listaAreas}</ul>
      <form class="form-enf form-area" data-form="add-area" autocomplete="off">
        <input type="text" name="nome" maxlength="32" placeholder="Nome (ex.: Conting\xEAncia)" required aria-label="Nome da nova \xE1rea">
        <input type="text" name="id" maxlength="12" placeholder="C\xF3digo (opcional, ex.: E)" aria-label="C\xF3digo da nova \xE1rea">
        <select name="cor" aria-label="Cor da nova \xE1rea">
          ${CORES_AREA.map((c) => `<option value="${c.cor}">${c.nome}</option>`).join("")}
        </select>
        ${campoDesde("Nova \xE1rea")}
        <button type="submit" class="btn sec pequeno">Adicionar \xE1rea</button>
      </form>`)}
      ${dobra("enfermarias", "Enfermarias", ENF_LISTA.filter((e) => e.ativa).length, `${porArea}
      <form class="form-enf" data-form="add-enf" autocomplete="off">
        <input type="text" name="nome" maxlength="32" placeholder="Nome (ex.: Conting\xEAncia 1)" required aria-label="Nome da nova enfermaria">
        <input type="text" name="id" maxlength="12" placeholder="C\xF3digo (opcional, ex.: CONT1)" aria-label="C\xF3digo da nova enfermaria">
        <select name="area" aria-label="\xC1rea">
          ${optsAreas}
        </select>
        ${campoDesde("Nova enfermaria")}
        <label class="interruptor"><input type="checkbox" name="opcional"><span class="pista"></span><span>Facultativa (n\xE3o afeta a completude)</span></label>
        <button type="submit" class="btn sec pequeno">Adicionar enfermaria</button>
      </form>`)}
      <div class="fecho-periodo">
        <h3 class="tit" style="margin:14px 0 6px">Fecho de per\xEDodo</h3>
        <p class="info" style="margin-top:0">Bloqueia a edi\xE7\xE3o de registos at\xE9 \xE0 data selecionada (inclusive) para utilizadores n\xE3o administradores. Deixe vazio para manter todos os dias abertos.</p>
        <form class="linha-add" data-form="fecho-periodo">
          <input type="date" name="fechadosAte" value="${estadoEstrutura.fechadosAte || ""}" aria-label="Fechar registos at\xE9 \xE0 data">
          <button type="submit" class="btn sec pequeno">Guardar</button>
          ${estadoEstrutura.fechadosAte ? '<button type="button" class="link perigo-link" data-acao="limpar-fecho">Reabrir</button>' : ""}
        </form>
      </div>
      <h3 class="tit" style="margin:14px 0 6px">Hist\xF3rico da administra\xE7\xE3o</h3>
      <p class="info" style="margin-top:0">Quem alterou a estrutura, o fecho de per\xEDodo, os acessos e os nomes, e quando (desde a vers\xE3o 2.2).</p>
      <button type="button" class="btn sec pequeno" data-acao="auditoria">Ver hist\xF3rico</button>
    </section>`;
  }
  function blocoCopiaAuto() {
    if (!CopiaAuto.disponivel) return "";
    const tit = '<h2 class="tit" style="margin-top:16px">C\xF3pia autom\xE1tica</h2>';
    if (!CopiaAuto.suportada) return `${tit}<p class="info" style="margin-top:0" data-copia-auto="indisponivel">Dispon\xEDvel no Chrome e no Edge, em computador. Neste navegador, exporte a c\xF3pia manualmente.</p>`;
    if (!CopiaAuto.daConta) {
      return `${tit}<p class="info" style="margin-top:0" data-copia-auto="inativa">Escolha uma pasta deste computador e a app guarda a\xED uma c\xF3pia por dia, quando estiver aberta e com rede. Ficam as ${MAX_COPIAS_DIARIAS} c\xF3pias mais recentes e a primeira de cada m\xEAs. A c\xF3pia inclui os e-mails de quem registou: escolha uma pasta de acesso reservado.</p>
      <div class="botoes-linha"><button class="btn sec" data-acao="copia-auto-pasta">Escolher pasta</button></div>`;
    }
    const parada = CopiaAuto.permissao !== "granted";
    const quando = CopiaAuto.ultima ? new Date(CopiaAuto.ultima).toLocaleString("pt-PT", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "ainda nenhuma";
    return `${tit}<p class="info" style="margin-top:0" data-copia-auto="${parada ? "parada" : "ativa"}">Uma c\xF3pia por dia na pasta <b>${esc(CopiaAuto.pasta.handle.name || "escolhida")}</b>. \xDAltima: ${quando}.</p>
    ${parada ? '<div class="aviso">O navegador deixou de autorizar o acesso \xE0 pasta. Autorize-o de novo e, se surgir a op\xE7\xE3o, escolha \xABPermitir em todas as visitas\xBB.</div>' : ""}
    ${CopiaAuto.erro ? `<div class="aviso">${esc(CopiaAuto.erro)}</div>` : ""}
    <div class="botoes-linha">${parada ? '<button class="btn" data-acao="copia-auto-autorizar">Autorizar</button>' : '<button class="btn sec" data-acao="copia-auto-agora">Copiar agora</button>'}
      <button class="btn sec" data-acao="copia-auto-pasta">Mudar de pasta</button><button class="btn sec" data-acao="copia-auto-parar">Desativar</button></div>`;
  }
  function blocoInstalar() {
    if (instalada()) return "";
    const p = passosInstalacao();
    return `<h2 class="tit-seccao">Instalar a aplica\xE7\xE3o</h2>
    <section class="cartao instalar">
      <p class="info" style="margin-top:0">Instalada, a app abre a partir de um \xEDcone pr\xF3prio, numa janela sem barras do navegador, e funciona sem rede. Dispon\xEDvel em Windows, macOS, Android, iPhone e iPad.</p>
      <h3 class="inst-tit">${esc(p.titulo)}</h3>
      <ol class="inst-passos">${p.passos.map((x) => `<li>${x}</li>`).join("")}</ol>
      ${getPedidoInstalacao() ? '<button class="btn" data-acao="instalar">Instalar agora</button>' : ""}
    </section>`;
  }
  var vistaGeral = () => `<h2 class="tit-seccao">Aspeto</h2>
    <section class="cartao">
      <div class="segmentado modos" role="group" aria-label="Modo" style="margin:0;box-shadow:none;background:var(--fundo)">
        ${[["auto", "Autom\xE1tico"], ["claro", "Claro"], ["intermedio", "Interm\xE9dio"], ["escuro", "Escuro"]].map(([k, r]) => `<button data-tema-opcao="${k}" class="${preferenciaTema() === k ? "ativo" : ""}">${r}</button>`).join("")}
      </div>
      <p class="info">\xABAutom\xE1tico\xBB segue a defini\xE7\xE3o do telem\xF3vel ou do computador (claro ou escuro). \xABInterm\xE9dio\xBB mant\xE9m as caixas claras sobre um fundo escuro. O bot\xE3o no cabe\xE7alho percorre os tr\xEAs modos.</p>
      <p class="info" style="margin-bottom:6px;font-weight:600">Cor</p>
      <div class="chips paletas" role="group" aria-label="Cor">
        ${PALETAS.map(([k, r, cor]) => `<button class="chip ${preferenciaPaleta() === k ? "ativo" : ""}" data-paleta-opcao="${k}"><i style="background:${cor}"></i>${r}</button>`).join("")}
      </div>
    </section>
    ${blocoNotificacoes()}
    <h2 class="tit-seccao">Dados</h2>
    <section class="cartao">
      <h2 class="tit">C\xF3pia de seguran\xE7a</h2>
      <p class="info" style="margin-top:0">${Sync.user ? "Os dados est\xE3o sincronizados na nuvem. Pode, ainda assim, exportar uma c\xF3pia (ficheiro .json) para arquivo pr\xF3prio." : "Sem sess\xE3o iniciada, os dados ficam guardados apenas neste dispositivo. Exporte periodicamente uma c\xF3pia (ficheiro .json) para a poder restaurar noutro dispositivo ou ap\xF3s reinstalar a app."} A c\xF3pia inclui os registos, as \xE1reas e enfermarias, as respetivas datas de vig\xEAncia e o fecho de per\xEDodo; n\xE3o inclui a lista de contas autorizadas.</p>
      <div class="botoes-linha">
        <button class="btn sec" data-acao="backup-exp">Exportar c\xF3pia</button>
        <label class="btn sec">Importar c\xF3pia<input type="file" accept="application/json,.json" data-ficheiro="backup" hidden></label>
      </div>
      ${blocoCopiaAuto()}
      <p class="info">${pl(dados.size, "dia de registo", "dias de registo")} no total.</p>
    </section>
    <section class="cartao" ${Sync.user ? "hidden" : ""}>
      <h2 class="tit">Apagar todos os dados</h2>
      <p class="info" style="margin-top:0">Elimina definitivamente todos os registos deste dispositivo.</p>
      <button class="btn perigo" data-acao="apagar-tudo">Apagar todos os dados</button>
    </section>`;
  var vistaAcerca = () => `<h2 class="tit-seccao">Acerca</h2>
    <section class="cartao sobre">
      <p style="margin-top:0"><b>Registo de Altas</b> \xB7 vers\xE3o ${VERSAO}</p>
      <p class="info">Registo di\xE1rio de altas, altas retidas e altas fora de \xE1rea por enfermaria e por \xE1rea do Servi\xE7o de Medicina Interna. Sem dados de doentes: apenas contagens di\xE1rias${Sync.user ? ", partilhadas pelas contas autorizadas" : ", guardadas no dispositivo"}.</p>
      <div class="botoes-linha">
        <a class="btn sec" href="docs/Manual_Registo_Altas.pdf" target="_blank" rel="noopener">Manual de utiliza\xE7\xE3o (PDF)</a>
      </div>
      <p class="info">${COPYRIGHT}. Todos os direitos reservados.</p>
    </section>
    ${blocoInstalar()}
    <h2 class="tit-seccao">Privacidade</h2>
    <section class="cartao privacidade">
      <p style="margin-top:0">A aplica\xE7\xE3o regista apenas contagens di\xE1rias agregadas por enfermaria e por \xE1rea. <b>N\xE3o introduza dados de doentes</b> (nomes, n\xFAmeros de processo ou outros elementos identificativos) em nenhum campo.</p>
      <details><summary>Que dados s\xE3o tratados e onde ficam</summary>
        <ul>
          <li>No dispositivo: os registos, as prefer\xEAncias de aspeto e, com sess\xE3o iniciada, uma c\xF3pia local da sess\xE3o Google (IndexedDB e armazenamento local do navegador).</li>
          <li>Com o registo partilhado: os registos, o endere\xE7o de e-mail de quem fez cada altera\xE7\xE3o (hist\xF3rico de altera\xE7\xF5es) e as listas de contas autorizadas ficam no Google Firebase (Cloud Firestore), num projeto gerido pelo respons\xE1vel do registo. A autentica\xE7\xE3o \xE9 feita pela Google.</li>
          <li>O endere\xE7o de e-mail de cada utilizador \xE9 vis\xEDvel aos restantes utilizadores autorizados (autoria das altera\xE7\xF5es e, para administradores, listas de acesso).</li>
          ${window.FIREBASE_APPCHECK_SITE_KEY ? '<li>Para impedir acessos por programas estranhos \xE0 app, \xE9 usado o Google reCAPTCHA, sujeito \xE0 <a href="https://policies.google.com/privacy" target="_blank" rel="noopener">Pol\xEDtica de Privacidade</a> e aos <a href="https://policies.google.com/terms" target="_blank" rel="noopener">Termos de Servi\xE7o</a> da Google.</li>' : ""}
          <li>Num computador partilhado, termine a sess\xE3o e escolha \xABApagar tamb\xE9m os dados guardados neste dispositivo\xBB.</li>
        </ul>
      </details>
    </section>`;
  var ABAS_DEF = [
    ["geral", "Geral", "Geral", vistaGeral, () => true],
    ["conta", "Conta e sincroniza\xE7\xE3o", "Conta", blocoSincronizacao, () => Sync.disponivel],
    ["estrutura", "Estrutura do Servi\xE7o", "Estrutura", blocoEstrutura, () => Sync.ativo && Sync.admin],
    ["acerca", "Acerca", "Acerca", vistaAcerca, () => true]
  ];
  var IDS_ABAS_DEF = ABAS_DEF.map(([id]) => id);
  function vistaDefinicoes() {
    const abas = ABAS_DEF.filter(([, , , , visivel]) => visivel());
    const atual = abas.find(([id]) => id === estado.abaDef) || abas[0];
    return `<div class="segmentado abas-def" role="group" aria-label="Sec\xE7\xF5es das defini\xE7\xF5es">
      ${abas.map(([id, nome, curto]) => `<button data-aba-def="${id}" class="${id === atual[0] ? "ativo" : ""}" aria-label="${nome}"><span class="longo">${nome}</span><span class="curto">${curto}</span></button>`).join("")}
    </div>
    ${atual[3]()}`;
  }

  // src/main.js
  var app = document.getElementById("app");
  var pedidoInstalacao = null;
  var ultimoHistorico = null;
  setErroGravacaoHandler((e) => {
    console.error(e);
    toast("Erro ao guardar os dados");
  });
  function editar(data, fn, silencioso = false) {
    if (Sync.leitor) {
      toast(SO_CONSULTA);
      return [];
    }
    const atual = dados.get(data);
    const rec = novoRec(data, atual);
    fn(rec);
    const mudados = TODOS_CAMPOS.filter((c) => valorCampo(atual, c) !== valorCampo(rec, c));
    if (!mudados.length) return [];
    const ts = relogio();
    rec.atualizado = new Date(ts).toISOString();
    const m = obterMeta(data);
    const por = Sync.ativo ? Sync.email : "";
    mudados.forEach((c) => {
      m.ts[c] = ts;
      m.por[c] = por;
    });
    guardarMeta(data, m);
    gravarLocal(rec);
    mudados.forEach((c) => {
      const v = valorCampo(rec, c);
      if (Sync.ativo) marcarPendente(data, c, v, ts, por);
      Sync.agendar(data, c, v, ts);
    });
    if (!silencioso) toast("Guardado");
    return mudados;
  }
  function editarComDesfazer(data, fn, aviso) {
    if (Sync.leitor) {
      toast(SO_CONSULTA);
      return;
    }
    const antes = novoRec(data, dados.get(data));
    const mudados = editar(data, fn, true);
    render();
    if (!mudados.length) {
      toast(aviso);
      return;
    }
    const marcas = obterMeta(data).ts;
    toastDesfazer(aviso, () => {
      const atuais = obterMeta(data).ts;
      const repor = mudados.filter((c) => atuais[c] === marcas[c]);
      editar(data, (r) => repor.forEach((c) => definirValorCampo(r, c, valorCampo(antes, c))), true);
      const mantidos = mudados.length - repor.length;
      render();
      toast(`${data === estado.data ? "Altera\xE7\xE3o desfeita" : `Altera\xE7\xE3o de ${fmtCurta(data)} desfeita`}${mantidos ? ` (${pl(mantidos, "valor editado entretanto mant\xE9m-se", "valores editados entretanto mant\xEAm-se")})` : ""}`, mantidos ? 5e3 : void 0);
    });
  }
  function zerarArea(r, areaAtual) {
    const area = areaEm(areaAtual, r.data);
    const ids = area.ativa === false ? area.todasEnf.filter((e) => temValorEnf(r, e.id)).map((e) => e.id) : enfermariasDoDia(area, r).map(([id]) => id);
    ids.forEach((id) => PROPS_ENF.forEach((p) => {
      r[p][id] = 0;
    }));
    const soManual = area.ativa !== false && !ids.length;
    PROPS_AREA.forEach((p) => {
      if (soManual) r[p][area.id] = 0;
      else delete r[p][area.id];
    });
  }
  async function desligarManual(id) {
    const data = estado.data, area = AREA_POR_ID[id];
    if (area && temManual(dados.get(data), area)) {
      if (!await podeEditar(data)) {
        render();
        return;
      }
      estado.manualAberto.delete(id);
      editarComDesfazer(data, (r) => {
        PROPS_AREA.forEach((p) => {
          delete r[p][id];
        });
      }, `Total manual da ${area.nome} removido`);
      return;
    }
    estado.manualAberto.delete(id);
    const linha = document.querySelector(`[data-manual-linha="${id}"]`);
    if (linha) {
      linha.hidden = true;
      linha.querySelectorAll("input").forEach((i) => {
        i.value = "";
      });
    }
  }
  function agendarObs(areaId, texto) {
    const data = estado.data;
    const anterior = obsPendentes.get(areaId);
    if (anterior && anterior.data !== data) descarregarObs(areaId);
    const atual = obsPendentes.get(areaId);
    const original = atual ? atual.original : valorCampo(dados.get(data), `obs_${areaId}`);
    const v = limparObs(texto, false);
    const base = novoRec(data, dados.get(data));
    if (v === null) delete base.obs[areaId];
    else base.obs[areaId] = v;
    if (registoVazio(base)) dados.delete(data);
    else dados.set(data, base);
    atualizarResumo();
    if (atual) clearTimeout(atual.timer);
    const timer = setTimeout(() => descarregarObs(areaId), ATRASO_OBS);
    obsPendentes.set(areaId, { data, timer, texto, original });
  }
  function descarregarObs(areaId) {
    const p = obsPendentes.get(areaId);
    if (!p) return false;
    clearTimeout(p.timer);
    obsPendentes.delete(areaId);
    const v = limparObs(p.texto, true);
    const mudou = v !== p.original;
    const inp = estado.tab === "registo" && estado.data === p.data ? document.querySelector(`input[data-campo="obs:${areaId}"]`) : null;
    if (mudou && Sync.leitor) {
      const rec = novoRec(p.data, dados.get(p.data));
      definirValorCampo(rec, `obs_${areaId}`, p.original);
      gravarLocal(rec);
    } else if (mudou) editarObsFinal(p.data, areaId, v);
    if (inp && document.activeElement !== inp) inp.value = valorCampo(dados.get(p.data), `obs_${areaId}`) ?? "";
    atualizarResumo();
    return mudou;
  }
  function descarregarObsPendentes() {
    for (const id of [...obsPendentes.keys()]) descarregarObs(id);
  }
  function editarObsFinal(data, areaId, v) {
    if (Sync.leitor) return;
    const c = `obs_${areaId}`;
    const m = obterMeta(data);
    const rec = novoRec(data, dados.get(data));
    if (v === null) delete rec.obs[areaId];
    else rec.obs[areaId] = v;
    const ts = relogio();
    rec.atualizado = new Date(ts).toISOString();
    const por = Sync.ativo ? Sync.email : "";
    m.ts[c] = ts;
    m.por[c] = por;
    guardarMeta(data, m);
    gravarLocal(rec);
    if (Sync.ativo) marcarPendente(data, c, v, ts, por);
    Sync.agendar(data, c, v, ts);
  }
  function definirCampo(campo, texto) {
    const [tipo, id] = campo.split(":");
    if (tipo === "obs") {
      if (!AREA_POR_ID[id]) return;
      agendarObs(id, texto);
      return;
    }
    if (!PROPS.includes(tipo)) return;
    let v = texto === "" || texto === null ? null : parseInt(texto, 10);
    if (v !== null && (isNaN(v) || v < 0)) v = v < 0 ? 0 : null;
    if (v !== null && v > 999) v = 999;
    editar(estado.data, (rec) => {
      if (v === null) delete rec[tipo][id];
      else rec[tipo][id] = v;
    });
    atualizarResumo();
  }
  var SO_CONSULTA = "A sua conta \xE9 s\xF3 de consulta: pode ver e exportar, mas n\xE3o alterar o registo";
  async function podeEditar(data = estado.data) {
    if (Sync.leitor) {
      toast(SO_CONSULTA);
      return false;
    }
    if (diaFechado(data)) {
      if (Sync.ativo && !Sync.admin) {
        toast("Este per\xEDodo est\xE1 fechado pelo administrador");
        return false;
      }
      if (!estado.fechadoOk.has(data)) {
        const ok = await confirmar({
          titulo: "Per\xEDodo fechado",
          texto: `${fmtLonga(data)} est\xE1 dentro do per\xEDodo fechado (at\xE9 ${fmtCurta(estadoEstrutura.fechadosAte)}). Como administrador, pretende mesmo efetuar altera\xE7\xF5es?`,
          ok: "Alterar"
        });
        if (!ok) return false;
        estado.fechadoOk.add(data);
      }
      return true;
    }
    const hoje = getHoje();
    if (data > hoje && !estado.futuroOk.has(data)) {
      const ok = await confirmar({
        titulo: "Data futura",
        texto: `${fmtLonga(data)} \xE9 uma data futura. Pretende mesmo registar valores neste dia?`,
        ok: "Registar"
      });
      if (ok) estado.futuroOk.add(data);
      return ok;
    }
    if (ehDataAntiga(data) && !estado.passadoOk.has(data)) {
      const ok = await confirmar({
        titulo: "Data antiga",
        texto: `${fmtLonga(data)} tem mais de ${DIAS_AVISO_PASSADO} dias. Pretende mesmo alterar este registo?`,
        ok: "Alterar"
      });
      if (ok) estado.passadoOk.add(data);
      return ok;
    }
    return true;
  }
  function garantirMes({ ano, mes }) {
    const de = `${ano}-${pad(mes + 1)}-01`, ate = `${ano}-${pad(mes + 1)}-${pad(ultimoDiaMes(ano, mes))}`;
    Sync.garantirPeriodo(de, ate).then((mudou) => {
      if (mudou) renderRemoto();
    });
    if (estado.tab === "totais" && estado.vistaTotais === "mes") {
      for (const d of [new Date(ano, mes - 1, 1), new Date(ano - 1, mes, 1)]) {
        const m = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
        Sync.garantirPeriodo(`${m}-01`, `${m}-${pad(ultimoDiaMes(d.getFullYear(), d.getMonth()))}`).then((mudou) => {
          if (mudou) renderRemoto();
        });
      }
    }
  }
  function garantirSemana(data) {
    const de = inicioSemana(data);
    Sync.garantirPeriodo(de, somaDias(de, 6)).then((mudou) => {
      if (mudou) renderRemoto();
    });
  }
  function garantirAno(ano) {
    for (const a of [ano, ano - 1]) Sync.garantirPeriodo(`${a}-01-01`, `${a}-12-31`).then((mudou) => {
      if (mudou) renderRemoto();
    });
  }
  function irPara(data) {
    descarregarObsPendentes();
    estado.data = data;
    const d = deIso(data);
    estado.mesCal = { ano: d.getFullYear(), mes: d.getMonth() };
    estado.manualAberto.clear();
    render();
    garantirMes(estado.mesCal);
  }
  function abrirDiaNotificado(dia) {
    if (document.getElementById("modal").open) return;
    if (document.activeElement && document.activeElement.matches("input")) document.activeElement.blur();
    estado.tab = "registo";
    irPara(dia);
  }
  function verificarMudancaDia() {
    const h = hojeIso();
    const antigo = getHoje();
    if (h === antigo) return;
    setHoje(h);
    if (estado.exp.ate === antigo) estado.exp.ate = h;
    if (estado.data === antigo) toast(`Mudou o dia: hoje \xE9 ${fmtLonga(h)}. Est\xE1 ainda a ver ${fmtCurta(antigo)}; toque em \xABHoje\xBB para mudar.`, 7e3);
    renderRemoto();
  }
  function atualizarNomeCabecalho() {
    const el = document.getElementById("nomeUtilizador");
    if (!el) return;
    const nome = Sync.user ? Sync.nomeProprio : "";
    el.hidden = !nome;
    el.textContent = nome;
    el.title = Sync.user ? `Sess\xE3o iniciada: ${nome}${nome !== Sync.email ? ` (${Sync.email})` : ""}` : "";
  }
  function atualizarIndicadorNuvem() {
    atualizarNomeCabecalho();
    const b = document.getElementById("btnNuvem");
    if (!b) return;
    b.hidden = !Sync.disponivel;
    if (!Sync.disponivel) return;
    const [rot, cls] = ROTULOS_SYNC[chaveEstadoSync()];
    b.className = `btn-nuvem ${cls}`;
    b.title = rot;
    b.setAttribute("aria-label", `Sincroniza\xE7\xE3o: ${rot}`);
    const el = document.getElementById("estadoSync");
    if (el) {
      el.textContent = rot;
      el.parentElement.className = `estado-sync ${cls}`;
    }
  }
  function chaveFoco(el) {
    if (!el || el === document.body) return null;
    for (const at of ["data-campo", "data-exp", "data-aba-def"]) if (el.hasAttribute(at)) return `${el.tagName.toLowerCase()}[${at}="${el.getAttribute(at)}"]`;
    return el.id ? `#${CSS.escape(el.id)}` : null;
  }
  function render(manterScroll = true) {
    setRenderPendente(false);
    const y = window.scrollY;
    const ativo = document.activeElement;
    const foco = ativo && app.contains(ativo) ? chaveFoco(ativo) : null;
    const sel = foco && ativo.matches('input[type="text"],input[type="search"],input:not([type])') ? [ativo.selectionStart, ativo.selectionEnd] : null;
    const valorEmCurso = foco && ativo.matches('input:not([type="checkbox"]):not([data-campo])') ? ativo.value : null;
    document.querySelectorAll(".nav [data-tab]").forEach((b) => {
      const ehAtivo = b.dataset.tab === estado.tab;
      b.classList.toggle("ativo", ehAtivo);
      if (ehAtivo) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    });
    app.innerHTML = (estado.tab === "registo" ? vistaRegisto() : estado.tab === "totais" ? vistaTotais() : estado.tab === "definicoes" ? vistaDefinicoes() : vistaExportar()) + `<footer class="copyright">${COPYRIGHT}</footer>`;
    app.querySelectorAll(".chip, .segmentado button").forEach((b) => b.setAttribute("aria-pressed", b.classList.contains("ativo")));
    if (estado.tab === "registo") atualizarResumo();
    atualizarIndicadorNuvem();
    window.scrollTo(0, manterScroll ? y : 0);
    atualizarDataFixa();
    if (foco) {
      const el = app.querySelector(foco);
      if (el) {
        if (valorEmCurso !== null) el.value = valorEmCurso;
        el.focus({ preventScroll: true });
        if (sel) try {
          el.setSelectionRange(...sel);
        } catch {
        }
      }
    }
  }
  function atualizarCamposNoLocal() {
    const rec = dados.get(estado.data);
    app.querySelectorAll("input[data-campo]").forEach((inp) => {
      if (inp === document.activeElement) return;
      const [tipo, id] = inp.dataset.campo.split(":");
      inp.value = valorCampo(rec, `${tipo}_${id}`) ?? "";
    });
    atualizarResumo();
  }
  function renderRemoto() {
    if (document.activeElement && document.activeElement.matches("input, select")) {
      setRenderPendente(true);
      if (estado.tab === "registo") atualizarCamposNoLocal();
      return;
    }
    if (document.getElementById("modal").open) {
      setRenderPendente(true);
      return;
    }
    render();
  }
  async function editarNome(email) {
    email = String(email).toLowerCase();
    const proprio = email === Sync.email;
    const atual = limparNome(Sync.nomes[email]) || "";
    const ok = await confirmar({
      titulo: proprio ? "O meu nome" : "Nome do utilizador",
      texto: `${proprio ? "Nome apresentado no cabe\xE7alho e na autoria das suas altera\xE7\xF5es" : `Nome de ${email}, apresentado no cabe\xE7alho e na autoria das suas altera\xE7\xF5es`}. Deixe vazio para usar ${proprio ? "o nome da conta Google" : "o e-mail"}.`,
      html: `<label class="campo" style="margin:4px 0 16px">Nome<input type="text" id="nomeNovo" maxlength="${MAX_NOME}" value="${esc(atual)}" autocomplete="name"></label>`,
      ok: "Guardar"
    });
    if (!ok) return;
    const novo = limparNome(confirmar.campos.nomeNovo || "");
    if ((novo || "") === atual) return;
    Sync.definirNome(email, novo);
  }
  var campoData = (id, rotulo, valor, nota = "") => `<label class="campo" style="margin:0 0 6px">${rotulo}<input type="date" id="${id}" value="${valor || ""}" max="${getHoje()}"></label>${nota ? `<p class="info" style="margin:0 0 14px">${nota}</p>` : ""}`;
  var NOTA_VIGENCIA = "Os dias anteriores mant\xEAm a situa\xE7\xE3o que tinham. Deixe vazio para corrigir todo o hist\xF3rico.";
  function lerVigencia(txt) {
    const t = String(txt || "").trim();
    if (!t) return null;
    if (lerDataTexto(t) !== t || t > getHoje()) {
      toast("A data n\xE3o pode ser inv\xE1lida nem futura");
      return void 0;
    }
    return t;
  }
  async function confirmarRecuo(de) {
    const f = estadoEstrutura.fechadosAte;
    if (!f || de && de > f) return true;
    return confirmar({
      titulo: "Per\xEDodo fechado",
      texto: `Esta altera\xE7\xE3o aplica-se ${de ? `desde ${fmtCurta(de)}` : "a todo o hist\xF3rico"} e abrange dias do per\xEDodo fechado (at\xE9 ${fmtCurta(f)}). Os totais por \xE1rea e a completude desses dias podem mudar. Pretende continuar?`,
      ok: "Continuar",
      perigo: true
    });
  }
  async function editarArea(id) {
    const area = AREA_POR_ID[id];
    if (!area) return;
    const temCor = CORES_AREA.some((c) => c.cor.toLowerCase() === String(area.cor).toLowerCase());
    const optsCor = [
      ...temCor ? [] : [`<option value="${esc(area.cor)}" selected>Cor atual (${esc(area.cor)})</option>`],
      ...CORES_AREA.map((c) => `<option value="${c.cor}" ${c.cor.toLowerCase() === String(area.cor).toLowerCase() ? "selected" : ""}>${c.nome}</option>`)
    ].join("");
    const inicio = inicioDe(area) || "";
    const ok = await confirmar({
      titulo: `Editar \xE1rea (${area.id})`,
      html: `<label class="campo" style="margin:4px 0 12px">Nome<input type="text" id="areaNomeNovo" maxlength="32" value="${esc(area.nome)}"></label>
      <label class="campo" style="margin:0 0 12px">Cor<select id="areaCorNova">${optsCor}</select></label>
      ${campoData("areaInicio", "Em funcionamento desde", inicio, "Vazio: desde sempre. Antes desta data, a \xE1rea n\xE3o conta para a completude.")}`,
      ok: "Guardar"
    });
    if (!ok) return;
    const nome = (confirmar.campos.areaNomeNovo || "").trim().slice(0, 32);
    if (!nome) {
      toast("O nome n\xE3o pode ficar vazio");
      return;
    }
    const cor = confirmar.campos.areaCorNova || area.cor;
    const novoInicio = lerVigencia(confirmar.campos.areaInicio);
    if (novoInicio === void 0) return;
    let nova = { ...area, nome, cor };
    if ((novoInicio || "") !== inicio) {
      if (!await confirmarRecuo([novoInicio, inicio].filter(Boolean).length === 2 ? [novoInicio, inicio].sort()[0] : null)) return;
      nova = definirInicio(nova, novoInicio);
    }
    await Sync.guardarEstrutura(ENF_LISTA, AREAS.map((a) => a.id === id ? nova : { ...a }));
  }
  async function editarEnfermaria(id) {
    const enf = ENF_LISTA.find((e) => e.id === id);
    if (!enf) return;
    const areasOpcoes = areasAtivas();
    if (!areasOpcoes.some((a) => a.id === enf.area) && AREA_POR_ID[enf.area]) areasOpcoes.push(AREA_POR_ID[enf.area]);
    const optsArea = areasOpcoes.map((a) => `<option value="${esc(a.id)}" ${a.id === enf.area ? "selected" : ""}>${esc(a.nome)}${a.ativa === false ? " (arquivada)" : ""}</option>`).join("");
    const inicio = inicioDe(enf) || "";
    const ok = await confirmar({
      titulo: `Editar enfermaria (${enf.id})`,
      html: `<label class="campo" style="margin:4px 0 12px">Nome<input type="text" id="enfNomeNovo" maxlength="32" value="${esc(enf.nome)}"></label>
      ${campoData("enfInicio", "Em funcionamento desde", inicio, "Vazio: desde sempre. Antes desta data, a enfermaria n\xE3o conta para a completude.")}
      <label class="campo" style="margin:0 0 12px">\xC1rea<select id="enfAreaNovo">${optsArea}</select></label>
      <label class="interruptor" style="margin:0 0 12px"><input type="checkbox" id="enfOpcionalNovo" ${enf.opcional ? "checked" : ""}><span class="pista"></span><span>Enfermaria facultativa (n\xE3o afeta a completude)</span></label>
      <label class="campo" style="margin:0 0 6px">Lota\xE7\xE3o (camas)<input type="number" id="enfLotacao" inputmode="numeric" min="1" max="${MAX_LOTACAO}" step="1" value="${enf.lotacao || ""}"></label>
      <p class="info" style="margin:0 0 14px">Opcional. Permite calcular as altas por cama (Totais). Se um valor registado a exceder, a app pede que o confirme, sem impedir o registo.</p>
      ${campoData("enfDesde", "Mudan\xE7a de \xE1rea ou de car\xE1ter facultativo a partir de", getHoje(), NOTA_VIGENCIA)}`,
      ok: "Guardar"
    });
    if (!ok) return;
    const c = confirmar.campos;
    const nome = (c.enfNomeNovo || "").trim().slice(0, 32);
    if (!nome) {
      toast("O nome n\xE3o pode ficar vazio");
      return;
    }
    const area = AREA_POR_ID[c.enfAreaNovo] ? c.enfAreaNovo : enf.area;
    const opcional = c.enfOpcionalNovo === true;
    const novoInicio = lerVigencia(c.enfInicio);
    const de = lerVigencia(c.enfDesde);
    if (novoInicio === void 0 || de === void 0) return;
    const lotTxt = String(c.enfLotacao || "").trim();
    const lotacao = lotTxt ? Number(lotTxt) : null;
    if (lotacao !== null && !(Number.isInteger(lotacao) && lotacao > 0 && lotacao <= MAX_LOTACAO)) {
      toast(`A lota\xE7\xE3o tem de ser um n\xFAmero inteiro entre 1 e ${MAX_LOTACAO}`);
      return;
    }
    let nova = { ...enf, nome };
    if (lotacao) nova.lotacao = lotacao;
    else delete nova.lotacao;
    if ((novoInicio || "") !== inicio) {
      if (!await confirmarRecuo(novoInicio && inicio ? [novoInicio, inicio].sort()[0] : null)) return;
      nova = definirInicio(nova, novoInicio);
    }
    if (area !== enf.area || opcional !== enf.opcional) {
      if (!await confirmarRecuo(de)) return;
      nova = de ? aplicarVigencia(nova, { area, opcional }, de) : definirInicio(aplicarVigencia(nova, { area, opcional }), novoInicio);
    }
    await Sync.guardarEstrutura(ENF_LISTA.map((e) => e.id === id ? nova : { ...e }));
  }
  async function alternarAtiva(item, tipo, nota = "") {
    const arquivar = item.ativa !== false;
    const ok = await confirmar({
      titulo: `${arquivar ? "Arquivar" : "Reativar"} ${tipo}`,
      texto: arquivar ? `A ${tipo} ${item.nome} deixa de aparecer, a partir da data indicada, nos dias em que n\xE3o tenha valores.${nota} Todos os valores s\xE3o preservados e pode reativ\xE1-la quando quiser.` : `A ${tipo} ${item.nome} volta a aparecer e a contar para a completude a partir da data indicada.`,
      html: campoData("vigDesde", "A partir de", getHoje(), NOTA_VIGENCIA),
      ok: arquivar ? "Arquivar" : "Reativar"
    });
    if (!ok) return null;
    const de = lerVigencia(confirmar.campos.vigDesde);
    if (de === void 0 || !await confirmarRecuo(de)) return null;
    return aplicarVigencia(item, { ativa: !arquivar }, de);
  }
  function moverNaEstrutura(tipo, id, dir) {
    const lista = (tipo === "area" ? AREAS : ENF_LISTA).map((x) => ({ ...x }));
    const alvo = lista.find((x) => x.id === id);
    const grupo = lista.filter((x) => tipo === "area" || x.area === alvo?.area);
    const outro = grupo[grupo.indexOf(alvo) + dir];
    if (!alvo || !outro) return null;
    [alvo.ordem, outro.ordem] = [outro.ordem, alvo.ordem];
    return tipo === "area" ? Sync.guardarEstrutura(ENF_LISTA, lista) : Sync.guardarEstrutura(lista);
  }
  async function semValoresEmLadoNenhum(campos, tipo) {
    const tem = [...dados.values()].some((r) => campos.some((c) => valorCampo(r, c) !== null)) || await Sync.temValoresRemotos(campos);
    if (tem === null) {
      toast("N\xE3o foi poss\xEDvel confirmar no registo partilhado se h\xE1 valores. Tente de novo com liga\xE7\xE3o \xE0 rede.", 6e3);
      return false;
    }
    if (tem) {
      toast(`Esta ${tipo} tem dados hist\xF3ricos registados (pode arquiv\xE1-la)`);
      return false;
    }
    return true;
  }
  async function verAuditoria() {
    let itens;
    try {
      itens = await Sync.auditoria();
    } catch (e) {
      console.warn(e);
      toast("N\xE3o foi poss\xEDvel obter o hist\xF3rico da administra\xE7\xE3o (sem rede?)", 5e3);
      return;
    }
    const quando = (ts) => new Date(ts).toLocaleString("pt-PT", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
    await confirmar({
      titulo: "Hist\xF3rico da administra\xE7\xE3o",
      html: itens.length ? `<table class="hist hist-adm"><thead><tr><th>Quando</th><th>Altera\xE7\xE3o</th><th>Por</th></tr></thead><tbody>${itens.map((h) => `<tr><td>${esc(quando(h.ts))}</td><td>${esc(h.txt).replace(/\n/g, "<br>")}</td><td>${esc(nomeDe(h.por))}</td></tr>`).join("")}</tbody></table>${itens.length >= 200 ? "<p>Mostram-se as 200 altera\xE7\xF5es mais recentes.</p>" : ""}` : "<p>Ainda n\xE3o h\xE1 altera\xE7\xF5es registadas (o hist\xF3rico da administra\xE7\xE3o existe desde a vers\xE3o 2.2).</p>",
      soFechar: true
    });
  }
  var SVG_SOL = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
  var SVG_LUA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/></svg>';
  var mqEscuro = matchMedia("(prefers-color-scheme: dark)");
  var SVG_MEIO = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17Z" fill="currentColor"/></svg>';
  var TEMA_SEGUINTE = {
    claro: ["intermedio", SVG_MEIO, "Mudar para o modo interm\xE9dio"],
    intermedio: ["escuro", SVG_LUA, "Mudar para o modo escuro"],
    escuro: ["claro", SVG_SOL, "Mudar para o modo claro"]
  };
  var temaAtual = () => document.documentElement.getAttribute("data-tema") || "claro";
  function aplicarTema() {
    globalThis.aplicarTemaPagina?.();
    const [, icone, titulo] = TEMA_SEGUINTE[temaAtual()];
    const b = document.getElementById("btnTema");
    if (b) {
      b.innerHTML = icone;
      b.title = titulo;
      b.setAttribute("aria-label", titulo);
    }
  }
  var definirTema = (t) => {
    localStorage.setItem("tema", t);
    aplicarTema();
    if (estado.tab === "definicoes") render();
  };
  var definirPaleta = (p) => {
    localStorage.setItem("paleta", p);
    aplicarTema();
    if (estado.tab === "definicoes") render();
  };
  async function instalar() {
    if (pedidoInstalacao) {
      pedidoInstalacao.prompt();
      await pedidoInstalacao.userChoice;
      pedidoInstalacao = null;
      atualizarBotaoInstalar();
      return;
    }
    const p = passosInstalacao();
    await confirmar({ titulo: `Instalar a aplica\xE7\xE3o \xB7 ${p.titulo}`, html: `<ol class="inst-passos">${p.passos.map((x) => `<li>${x}</li>`).join("")}</ol>`, soFechar: true });
  }
  function atualizarBotaoInstalar() {
    const { so, nav } = plataforma();
    const semInstalacao = nav === "firefox" && so !== "android";
    const b = document.getElementById("btnInstalar");
    if (b) b.hidden = instalada() || semInstalacao && !pedidoInstalacao;
  }
  setRenderRemotoHandler(renderRemoto);
  configurarNotificacoes({
    disponivel: () => Sync.disponivel,
    nomeDe,
    plataforma,
    instalada,
    render,
    renderRemoto
  });
  configurarSync({
    render,
    renderRemoto,
    atualizarIndicadorNuvem,
    atualizarResumo,
    descarregarObsPendentes,
    plataforma,
    instalada,
    aposSincronizar: () => CopiaAuto.verificar(),
    aoLimpar: () => CopiaAuto.parar()
  });
  configurarExportar({ descarregarObsPendentes, render });
  configurarVistaExportar(renderRemoto);
  configurarVistaDefinicoes({ pedidoInstalacao: () => pedidoInstalacao });
  document.addEventListener("click", async (e) => {
    const toastBtn = e.target.closest('[data-toast-acao="desfazer"]');
    if (toastBtn) {
      executarDesfazer();
      return;
    }
    const expHist = e.target.closest('[data-acao="exportar-historico-dia"]');
    if (expHist && ultimoHistorico) {
      const blob = gerarHistoricoCSV(ultimoHistorico.data, ultimoHistorico.itens);
      entregar(blob, `historico_altas_${ultimoHistorico.data}.csv`);
      return;
    }
    const nm = e.target.closest("[data-editar-nome]");
    if (nm) {
      editarNome(nm.dataset.editarNome);
      return;
    }
    const areaEd = e.target.closest("[data-area-editar]");
    if (areaEd) {
      editarArea(areaEd.dataset.areaEditar);
      return;
    }
    const areaTog = e.target.closest("[data-area-toggle]");
    if (areaTog) {
      const id = areaTog.dataset.areaToggle;
      const alvo = AREA_POR_ID[id];
      if (!alvo) return;
      if (alvo.ativa && areasAtivas().length <= 1) {
        toast("Tem de existir pelo menos uma \xE1rea ativa");
        return;
      }
      const nEnfAtivas = ENF_LISTA.filter((x) => x.area === id && x.ativa).length;
      const nova = await alternarAtiva(alvo, "\xE1rea", nEnfAtivas ? ` ${nEnfAtivas === 1 ? "A enfermaria ativa associada tamb\xE9m deixa" : `As ${nEnfAtivas} enfermarias ativas associadas tamb\xE9m deixam`} de aparecer nos novos registos.` : "");
      if (nova) await Sync.guardarEstrutura(ENF_LISTA, AREAS.map((a) => a.id === id ? nova : { ...a }));
      return;
    }
    const mov = e.target.closest("[data-mover]");
    if (mov) {
      await moverNaEstrutura(mov.dataset.mover, mov.dataset.id, +mov.dataset.dir);
      return;
    }
    const areaRem = e.target.closest("[data-area-remover]");
    if (areaRem) {
      const id = areaRem.dataset.areaRemover;
      const alvo = AREA_POR_ID[id];
      if (!alvo) return;
      if (AREA_BASE_IDS.has(id)) {
        toast("As \xE1reas base n\xE3o podem ser removidas (pode arquiv\xE1-las)");
        return;
      }
      if (ENF_LISTA.some((x) => areasDaEnf(x).has(id))) {
        toast("Remova ou mova (em todo o hist\xF3rico) as enfermarias associadas antes de remover a \xE1rea");
        return;
      }
      if (alvo.ativa && areasAtivas().length <= 1) {
        toast("Tem de existir pelo menos uma \xE1rea ativa");
        return;
      }
      if (!await semValoresEmLadoNenhum([...PROPS_AREA, "obs"].map((p) => `${p}_${id}`), "\xE1rea")) return;
      if (!await confirmar({ titulo: "Remover \xE1rea", texto: `A \xE1rea ${alvo.nome} (${alvo.id}) ser\xE1 removida definitivamente da estrutura.`, ok: "Remover", perigo: true })) return;
      const novasAreas = AREAS.filter((a) => a.id !== id).map((a) => ({ ...a }));
      if (await Sync.guardarEstrutura(ENF_LISTA, novasAreas)) {
        estado.exp.areas.delete(id);
        estado.areasAbertas.delete(id);
      }
      return;
    }
    const enfEd = e.target.closest("[data-enf-editar]");
    if (enfEd) {
      editarEnfermaria(enfEd.dataset.enfEditar);
      return;
    }
    const enfTog = e.target.closest("[data-enf-toggle]");
    if (enfTog) {
      const id = enfTog.dataset.enfToggle;
      const alvo = ENF_LISTA.find((x) => x.id === id);
      if (!alvo) return;
      const nova = await alternarAtiva(alvo, "enfermaria");
      if (nova) await Sync.guardarEstrutura(ENF_LISTA.map((x) => x.id === id ? nova : { ...x }));
      return;
    }
    const enfRem = e.target.closest("[data-enf-remover]");
    if (enfRem) {
      const id = enfRem.dataset.enfRemover;
      const alvo = ENF_LISTA.find((x) => x.id === id);
      if (!alvo || ENF_BASE_IDS.has(id)) return;
      if (!await semValoresEmLadoNenhum(PROPS_ENF.map((p) => `${p}_${id}`), "enfermaria")) return;
      if (!await confirmar({ titulo: "Remover enfermaria", texto: `A enfermaria ${alvo.nome} (${alvo.id}) n\xE3o tem valores registados e ser\xE1 removida definitivamente da estrutura.`, ok: "Remover", perigo: true })) return;
      if (await Sync.guardarEstrutura(ENF_LISTA.filter((x) => x.id !== id).map((x) => ({ ...x })))) estado.exp.enf.delete(id);
      return;
    }
    const az = e.target.closest("[data-area-zero]");
    if (az) {
      const a = AREA_POR_ID[az.dataset.areaZero];
      const data = estado.data;
      if (!a || !await podeEditar(data)) return;
      const atual = dados.get(data);
      const tem = areaTemValores(atual, a);
      if (tem && !await confirmar({ titulo: `\xC1rea sem altas (${a.nome})`, texto: `J\xE1 existem valores na ${a.nome} em ${fmtLonga(data)}. ${enfermariasDoDia(areaEm(a, data), atual, data).length ? `Pretende colocar a 0 todas as enfermarias da ${a.nome} e remover os totais manuais?` : "Pretende colocar a 0 os totais manuais desta \xE1rea?"} As observa\xE7\xF5es mant\xEAm-se.`, ok: "Substituir" })) return;
      estado.manualAberto.delete(a.id);
      editarComDesfazer(data, (r) => zerarArea(r, a), `${a.nome} colocada a 0`);
      return;
    }
    const rem = e.target.closest("[data-remover]");
    if (rem) {
      if (await confirmar({ titulo: "Retirar acesso", texto: `A conta ${rem.dataset.email} deixa de poder aceder ao registo partilhado.`, ok: "Retirar", perigo: true }))
        Sync.alterarLista(rem.dataset.remover, rem.dataset.email, false);
      return;
    }
    const des = e.target.closest("[data-desenrolar]");
    if (des) {
      const id = des.dataset.desenrolar;
      const sec = des.closest(".area");
      const abrir = !estado.areasAbertas.has(id);
      abrir ? estado.areasAbertas.add(id) : estado.areasAbertas.delete(id);
      sec.classList.toggle("aberta", abrir);
      sec.querySelector(".area-corpo").hidden = !abrir;
      des.querySelector("[aria-expanded]").setAttribute("aria-expanded", abrir);
      return;
    }
    const el = e.target.closest("[data-paleta-opcao],[data-tema-opcao],[data-toggle-ind],[data-tab],[data-acao],[data-dia],[data-mes],[data-passo],[data-seg],[data-aba-def],[data-atalho],[data-toggle-area],[data-toggle-enf],[data-exportar],[data-acao-exp]");
    if (!el || el.closest("#modal")) return;
    if (el.dataset.tab) {
      estado.tab = el.dataset.tab;
      render(false);
      return;
    }
    if (el.dataset.mes) {
      const [y, m] = el.dataset.mes.split("-").map(Number);
      estado.mesCal = { ano: y, mes: m - 1 };
      estado.vistaTotais = "mes";
      render(false);
      garantirMes(estado.mesCal);
      return;
    }
    if (el.dataset.dia) {
      irPara(el.dataset.dia);
      if (el.tagName === "TR" || el.classList.contains("obs-botao")) {
        estado.vistaTotais = "dia";
        render(false);
      }
      return;
    }
    if (el.dataset.passo) {
      if (!await podeEditar()) return;
      const inp = el.parentElement.querySelector("input");
      const atual = inp.value === "" ? null : parseInt(inp.value, 10);
      const passo = +el.dataset.passo;
      const novo = atual === null ? passo > 0 ? 1 : 0 : Math.min(999, Math.max(0, atual + passo));
      inp.value = novo;
      definirCampo(el.dataset.campo, String(novo));
      if (navigator.vibrate) navigator.vibrate(8);
      return;
    }
    if (el.dataset.abaDef) {
      estado.abaDef = el.dataset.abaDef;
      render(false);
      return;
    }
    if (el.dataset.seg) {
      estado.vistaTotais = el.dataset.seg;
      render();
      if (el.dataset.seg === "mes") garantirMes(estado.mesCal);
      if (el.dataset.seg === "semana") garantirSemana(estado.data);
      if (el.dataset.seg === "ano") garantirAno(estado.mesCal.ano);
      return;
    }
    if (el.dataset.atalho) {
      const [, de, ate] = atalhosPeriodo()[+el.dataset.atalho];
      estado.exp.de = de;
      estado.exp.ate = ate;
      render();
      return;
    }
    if (el.dataset.toggleArea) {
      const a = AREA_POR_ID[el.dataset.toggleArea];
      const f = estado.exp;
      const daArea = ENF_LISTA.filter((en) => areasDaEnf(en).has(a.id));
      if (f.areas.has(a.id)) {
        f.areas.delete(a.id);
        daArea.filter((en) => ![...areasDaEnf(en)].some((x) => f.areas.has(x))).forEach((en) => f.enf.delete(en.id));
      } else {
        f.areas.add(a.id);
        daArea.forEach((en) => f.enf.add(en.id));
      }
      render();
      return;
    }
    if (el.dataset.paletaOpcao) {
      definirPaleta(el.dataset.paletaOpcao);
      return;
    }
    if (el.dataset.temaOpcao) {
      definirTema(el.dataset.temaOpcao);
      return;
    }
    if (el.dataset.toggleInd) {
      const k = el.dataset.toggleInd;
      estado.exp.ind.has(k) ? estado.exp.ind.delete(k) : estado.exp.ind.add(k);
      render();
      return;
    }
    if (el.dataset.toggleEnf) {
      const f = estado.exp;
      const id = el.dataset.toggleEnf;
      f.enf.has(id) ? f.enf.delete(id) : f.enf.add(id);
      render();
      return;
    }
    if (el.dataset.exportar) {
      exportar(el.dataset.exportar, COPYRIGHT);
      return;
    }
    if (el.dataset.acaoExp) {
      estado.exp.acao = el.dataset.acaoExp;
      render();
      return;
    }
    switch (el.dataset.acao) {
      case "dia-ant":
        irPara(somaDias(estado.data, -1));
        break;
      case "sem-ant":
      case "sem-seg":
        irPara(somaDias(estado.data, el.dataset.acao === "sem-ant" ? -7 : 7));
        garantirSemana(estado.data);
        break;
      case "dia-seg":
        irPara(somaDias(estado.data, 1));
        break;
      case "ano-ant":
      case "ano-seg":
        estado.mesCal = { ...estado.mesCal, ano: estado.mesCal.ano + (el.dataset.acao === "ano-ant" ? -1 : 1) };
        render();
        garantirAno(estado.mesCal.ano);
        break;
      case "hoje":
        irPara(hojeIso());
        break;
      case "toggle-cal":
        estado.calAberto = !estado.calAberto;
        render();
        break;
      case "mes-ant":
      case "mes-seg": {
        const d = new Date(estado.mesCal.ano, estado.mesCal.mes + (el.dataset.acao === "mes-ant" ? -1 : 1), 1);
        estado.mesCal = { ano: d.getFullYear(), mes: d.getMonth() };
        render();
        garantirMes(estado.mesCal);
        break;
      }
      case "desenrolar-todas": {
        const areasVis = areasDoDia(dados.get(estado.data), estado.data);
        if (areasVis.every((a) => estado.areasAbertas.has(a.id))) areasVis.forEach((a) => estado.areasAbertas.delete(a.id));
        else areasVis.forEach((a) => estado.areasAbertas.add(a.id));
        render();
        break;
      }
      case "sem-altas": {
        const data = estado.data;
        if (!await podeEditar(data)) break;
        const rec = dados.get(data);
        const temValores = rec && PROPS.some((p) => Object.values(rec[p] || {}).some((v) => v !== null && v !== void 0));
        if (temValores && !await confirmar({ titulo: "Dia sem altas", texto: `J\xE1 existem valores ou totais manuais registados em ${fmtLonga(data)}. Pretende substitu\xED-los por 0 em todas as enfermarias e nos tr\xEAs indicadores (Altas, Altas retidas, Fora de \xE1rea)? Os totais manuais das \xE1reas s\xE3o removidos.${Sync.ativo ? " A altera\xE7\xE3o aplica-se ao registo partilhado, para todos os utilizadores." : ""}`, ok: "Substituir" })) break;
        estado.manualAberto.clear();
        editarComDesfazer(data, (r) => AREAS.forEach((a) => zerarArea(r, a)), "Dia colocado a 0");
        break;
      }
      case "limpar-dia": {
        descarregarObsPendentes();
        const data = estado.data;
        if (!dados.has(data)) {
          toast("Este dia n\xE3o tem registo");
          break;
        }
        if (!await podeEditar(data)) break;
        if (await confirmar({ titulo: "Apagar registo do dia", texto: `Ser\xE3o apagados todos os valores de ${fmtLonga(data)}.${Sync.ativo ? " O registo partilhado \xE9 alterado para todos os utilizadores; os valores anteriores ficam no hist\xF3rico de altera\xE7\xF5es." : ""}`, ok: "Apagar", perigo: true })) {
          estado.manualAberto.clear();
          editarComDesfazer(data, (r) => {
            PROPS_REC.forEach((p) => {
              r[p] = {};
            });
          }, "Registo do dia apagado");
        }
        break;
      }
      case "historico-dia": {
        let itens;
        try {
          itens = await Sync.historico(estado.data);
        } catch {
          toast("N\xE3o foi poss\xEDvel obter o hist\xF3rico (sem rede?)");
          break;
        }
        ultimoHistorico = { data: estado.data, itens };
        const hora = (ts) => new Date(ts).toLocaleString("pt-PT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
        const corpo = itens.length ? `<div class="hist-topo"><button type="button" class="btn sec pequeno" data-acao="exportar-historico-dia">Exportar hist\xF3rico (CSV)</button></div>
           <table class="hist"><thead><tr><th>Quando</th><th>Campo</th><th>Valor</th><th>Por</th></tr></thead><tbody>${itens.slice(0, 200).map((h) => `<tr><td>${esc(hora(h.ts))}</td><td>${esc(rotuloCampo(h.campo))}</td><td class="n">${h.v === null ? "apagado" : esc(String(h.v))}</td><td>${esc(h.por ? limparNome(Sync.nomes[String(h.por).toLowerCase()]) || String(h.por).split("@")[0] : "")}</td></tr>`).join("")}</tbody></table>${itens.length > 200 ? "<p>Mostram-se as 200 altera\xE7\xF5es mais recentes.</p>" : ""}` : "<p>N\xE3o h\xE1 altera\xE7\xF5es registadas no hist\xF3rico para este dia (o hist\xF3rico existe desde a vers\xE3o 1.5.0).</p>";
        await confirmar({ titulo: `Hist\xF3rico de ${fmtLonga(estado.data)}`, html: corpo, soFechar: true });
        break;
      }
      case "definicoes-ind":
        await confirmar({
          titulo: "O que contar em cada indicador",
          html: `<dl class="lista-def">${INDICADORES.map((i) => `<dt>${esc(i.nome)}</dt><dd>${esc(i.def)}</dd>`).join("")}</dl><p class="info">S\xE3o tr\xEAs contagens independentes: as altas retidas e as de fora de \xE1rea n\xE3o somam ao total de altas. Vazio (\xAB\u2014\xBB) significa \xABn\xE3o registado\xBB; para indicar zero, introduza 0.</p>`,
          soFechar: true
        });
        break;
      case "auditoria":
        await verAuditoria();
        break;
      case "limpar-fecho":
        await Sync.definirFechoPeriodo(null);
        break;
      case "areas-todas":
        AREAS.forEach((a) => estado.exp.areas.add(a.id));
        ORDEM_ENF.forEach((id) => estado.exp.enf.add(id));
        render();
        break;
      case "enf-todas":
        ENF_LISTA.filter((en) => [...areasDaEnf(en)].some((x) => estado.exp.areas.has(x))).forEach((en) => estado.exp.enf.add(en.id));
        render();
        break;
      case "enf-nenhuma":
        estado.exp.enf.clear();
        render();
        break;
      case "backup-exp":
        exportarCopia();
        break;
      case "copia-auto-pasta":
        await CopiaAuto.escolher();
        break;
      case "copia-auto-autorizar":
        await CopiaAuto.autorizar();
        break;
      case "copia-auto-agora":
        await CopiaAuto.verificar(true);
        break;
      case "copia-auto-parar":
        if (await confirmar({ titulo: "Desativar c\xF3pias autom\xE1ticas", texto: "Deixam de ser feitas c\xF3pias autom\xE1ticas neste computador. As c\xF3pias j\xE1 guardadas na pasta mant\xEAm-se.", ok: "Desativar" })) await CopiaAuto.parar();
        break;
      case "instalar":
        instalar();
        break;
      case "sync-google":
        Sync.entrarGoogle();
        break;
      case "sync-agora":
        Sync.sincronizarAgora();
        break;
      case "sync-repor-servidor":
        if (await confirmar({ titulo: "Repor valores do servidor", texto: "Os valores deste dispositivo que foram recusados pelo servidor ser\xE3o substitu\xEDdos pelos valores atuais do registo partilhado.", ok: "Repor", perigo: true }))
          await Sync.reporServidor();
        break;
      case "sync-sair":
        if (await confirmar({ titulo: "Terminar sess\xE3o", texto: "Os registos deixam de ser sincronizados at\xE9 voltar a iniciar sess\xE3o.", html: '<label class="interruptor" style="margin:4px 0 16px"><input type="checkbox" id="limparAoSair"><span class="pista"></span><span>Apagar tamb\xE9m os dados guardados neste dispositivo (recomendado em computadores partilhados)</span></label>', ok: "Terminar sess\xE3o" }))
          Sync.sair(confirmar.campos.limparAoSair === true);
        break;
      case "sync-admin":
        Sync.tornarAdmin();
        break;
      case "sync-verificar":
        Sync.desligarConfig();
        Sync.verificarAcesso();
        Sync.atualizarUI();
        break;
      case "apagar-tudo": {
        if (await confirmar({ titulo: "Apagar todos os dados", texto: `Ser\xE3o eliminados definitivamente ${pl(dados.size, "dia", "dias")} de registos deste dispositivo. Recomenda-se exportar antes uma c\xF3pia de seguran\xE7a.`, ok: "Apagar tudo", perigo: true })) {
          await BD.limpar();
          await BD.limpar("meta");
          await BD.limpar("pendentes");
          dados.clear();
          meta.clear();
          pendentesLocais.clear();
          canal?.postMessage({ tipo: "limpar" });
          toast("Todos os dados foram apagados");
          render();
        }
        break;
      }
    }
  });
  document.addEventListener("input", (e) => {
    const el = e.target;
    if (el.id === "obsBusca") {
      estado.obsBusca = el.value;
      const res = document.getElementById("obsResultados");
      if (res) {
        const tmp = document.createElement("div");
        tmp.innerHTML = vistaTotais();
        const novoRes = tmp.querySelector("#obsResultados");
        if (novoRes) res.innerHTML = novoRes.innerHTML;
      }
      return;
    }
    if (!el.matches("input[data-campo]")) return;
    const [tipo, id] = el.dataset.campo.split(":");
    if (tipo !== "obs" && el.validity && el.validity.badInput) return;
    if (tipo !== "obs" && el.value !== "") {
      const n = parseInt(el.value, 10);
      if (!isNaN(n) && n > 999) el.value = "999";
    }
    const hoje = getHoje();
    if (Sync.leitor || diaFechado(estado.data) && (!Sync.ativo || !Sync.admin || !estado.fechadoOk.has(estado.data)) || estado.data > hoje && !estado.futuroOk.has(estado.data) || ehDataAntiga(estado.data) && !estado.passadoOk.has(estado.data)) {
      const tentado = el.value;
      el.value = valorCampo(dados.get(estado.data), `${tipo}_${id}`) ?? "";
      podeEditar().then((ok) => {
        if (ok) {
          el.value = tentado;
          definirCampo(el.dataset.campo, tentado);
          el.focus();
        }
      });
      return;
    }
    definirCampo(el.dataset.campo, el.value);
  });
  document.addEventListener("change", (e) => {
    const el = e.target;
    if (el.id === "obsAreaFiltro") {
      estado.obsAreaFiltro = el.value;
      render();
      return;
    }
    if (el.matches("input[data-campo]")) {
      const [tipo, id] = el.dataset.campo.split(":");
      if (tipo === "obs") {
        if (descarregarObs(id)) toast("Guardado");
        else {
          const antes = valorCampo(dados.get(estado.data), `obs_${id}`);
          const v = limparObs(el.value);
          if (v !== antes) {
            editarObsFinal(estado.data, id, v);
            toast("Guardado");
          }
        }
        atualizarResumo();
      }
      el.value = valorCampo(dados.get(estado.data), `${tipo}_${id}`) ?? "";
      Sync.enviarAgora();
    } else if (el.matches("[data-manual-toggle]")) {
      const id = el.dataset.manualToggle;
      const linha = document.querySelector(`[data-manual-linha="${id}"]`);
      if (el.checked) {
        estado.manualAberto.add(id);
        linha.hidden = false;
        linha.querySelector("input").focus();
      } else {
        desligarManual(id);
      }
    } else if (el.matches('[data-exp="de"],[data-exp="ate"]')) {
      if (el.value) {
        estado.exp[el.dataset.exp] = el.value;
        render();
      }
    } else if (el.matches('[data-exp="vazios"]')) {
      estado.exp.vazios = el.checked;
      render();
    } else if (el.matches('[data-exp="excluirIncompletos"]')) {
      estado.exp.excluirIncompletos = el.checked;
      render();
    } else if (el.id === "soCompletos") {
      estado.soCompletos = el.checked;
      localStorage.setItem("mediasCompletos", el.checked ? "1" : "0");
      render();
    } else if (el.matches('[data-notif="app"]')) {
      localStorage.setItem("notifApp", el.checked ? "1" : "0");
    } else if (el.matches('[data-notif="sistema"]')) {
      Notificacoes.ativarSistema(el.checked);
    } else if (el.matches('[data-ficheiro="backup"]')) {
      const file = el.files[0];
      el.value = "";
      if (file) importarCopia(file);
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target.matches("input[data-campo]")) {
      e.preventDefault();
      const todos = [...document.querySelectorAll("input[data-campo]")].filter((i2) => i2.offsetParent !== null);
      const i = todos.indexOf(e.target);
      if (todos[i + 1]) todos[i + 1].focus();
      else e.target.blur();
    }
  });
  document.addEventListener("submit", (e) => {
    const form = e.target.dataset.form || "";
    const add = /^add-(emails|leitores|admins)$/.exec(form);
    if (add) {
      e.preventDefault();
      const fd = new FormData(e.target);
      Sync.alterarLista(add[1], String(fd.get("email") || ""), true, String(fd.get("nome") || ""));
      return;
    }
    if (form === "add-area") {
      e.preventDefault();
      const fd = new FormData(e.target);
      const nome = String(fd.get("nome") || "").trim().slice(0, 32);
      const id = sanearIdArea(fd.get("id") || nome);
      const cor = String(fd.get("cor") || CORES_AREA[0].cor);
      if (!nome || !id) {
        toast("Indique um nome v\xE1lido para a \xE1rea");
        return;
      }
      if (AREA_POR_ID[id]) {
        toast(`J\xE1 existe uma \xE1rea com o c\xF3digo ${id}`);
        return;
      }
      if (AREAS.length >= MAX_AREAS_TOTAL) {
        toast(`Limite m\xE1ximo de ${MAX_AREAS_TOTAL} \xE1reas atingido`);
        return;
      }
      const desde = lerVigencia(fd.get("desde"));
      if (desde === void 0) return;
      const nova = definirInicio({ id, nome, cor, ativa: true, ordem: AREAS.length }, desde);
      Sync.guardarEstrutura(ENF_LISTA, [...AREAS.map((a) => ({ ...a })), nova]);
      return;
    }
    if (form === "add-enf") {
      e.preventDefault();
      const fd = new FormData(e.target);
      const nome = String(fd.get("nome") || "").trim().slice(0, 32);
      const id = sanearIdEnf(fd.get("id") || nome);
      const area = String(fd.get("area") || areasAtivas()[0]?.id || "A");
      const opcional = fd.get("opcional") === "on";
      if (!nome || !id) {
        toast("Indique um nome v\xE1lido");
        return;
      }
      if (ENF_LISTA.some((x) => x.id === id)) {
        toast(`J\xE1 existe uma enfermaria com o c\xF3digo ${id}`);
        return;
      }
      if (ENF_LISTA.length >= MAX_ENF_TOTAL) {
        toast(`Limite m\xE1ximo de ${MAX_ENF_TOTAL} enfermarias atingido`);
        return;
      }
      const desde = lerVigencia(fd.get("desde"));
      if (desde === void 0) return;
      const nova = definirInicio({ id, nome, area, ativa: true, opcional, ordem: ENF_LISTA.length }, desde);
      Sync.guardarEstrutura([...ENF_LISTA.map((x) => ({ ...x })), nova]);
      return;
    }
    if (form === "fecho-periodo") {
      e.preventDefault();
      const fd = new FormData(e.target);
      const data = String(fd.get("fechadosAte") || "").trim();
      if (data && lerDataTexto(data) !== data) {
        toast("Data inv\xE1lida");
        return;
      }
      Sync.definirFechoPeriodo(data || null);
      return;
    }
    if (form === "data-manual") {
      e.preventDefault();
      const inp = document.getElementById("dataTexto");
      const d = lerDataTexto(inp.value);
      if (!d) {
        toast("Data inv\xE1lida. Use o formato dd/mm/aaaa");
        inp.focus();
        return;
      }
      inp.blur();
      irPara(d);
    }
  });
  document.addEventListener("toggle", (e) => {
    if (e.target.matches?.(".faltas")) estado.faltasAbertas = e.target.open;
    const dobra2 = e.target.dataset?.dobra;
    if (dobra2) e.target.open ? estado.dobrasAbertas.add(dobra2) : estado.dobrasAbertas.delete(dobra2);
  }, true);
  document.addEventListener("focusout", () => {
    setTimeout(() => {
      if (renderPendente && !(document.activeElement && document.activeElement.matches("input, select"))) render();
    }, 50);
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      descarregarObsPendentes();
      Sync.enviarAgora();
    } else {
      verificarMudancaDia();
      if (Sync.user && Sync.acesso === "sem-acesso") {
        Sync.desligarConfig();
        Sync.verificarAcesso();
      }
    }
  });
  window.addEventListener("pagehide", () => {
    descarregarObsPendentes();
    Sync.enviarAgora();
  });
  window.addEventListener("offline", () => {
    if (Sync.ativo) {
      Sync.estado = "sem-rede";
      atualizarIndicadorNuvem();
    }
  });
  window.addEventListener("online", () => {
    if (Sync.ativo && Sync.estado === "sem-rede") {
      Sync.estado = "pendente";
      atualizarIndicadorNuvem();
    }
  });
  var dataFixaPedida = false;
  var pedirDataFixa = () => {
    if (dataFixaPedida) return;
    dataFixaPedida = true;
    requestAnimationFrame(() => {
      dataFixaPedida = false;
      atualizarDataFixa();
    });
  };
  window.addEventListener("scroll", pedirDataFixa, { passive: true });
  window.addEventListener("resize", pedirDataFixa);
  if (canal) canal.onmessage = async (ev) => {
    if (ev.data && ev.data.tipo === "limpar") {
      dados.clear();
      meta.clear();
      pendentesLocais.clear();
      renderRemoto();
      return;
    }
    const data = ev.data && ev.data.data;
    if (!data || !BD.db) return;
    const [rec, m] = await Promise.all([BD._tx("readonly", (st) => st.get(data)), BD._tx("readonly", (st) => st.get(data), "meta")]);
    if (rec) dados.set(data, rec);
    else dados.delete(data);
    if (m) meta.set(data, { ts: m.ts || {}, por: m.por || {} });
    renderRemoto();
  };
  mqEscuro.addEventListener("change", aplicarTema);
  document.getElementById("btnTema")?.addEventListener("click", () => {
    definirTema(TEMA_SEGUINTE[temaAtual()][0]);
  });
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    pedidoInstalacao = e;
    atualizarBotaoInstalar();
    if (estado.tab === "definicoes") renderRemoto();
  });
  window.addEventListener("appinstalled", () => {
    pedidoInstalacao = null;
    atualizarBotaoInstalar();
    toast("Aplica\xE7\xE3o instalada");
  });
  document.getElementById("btnNuvem")?.addEventListener("click", () => {
    estado.tab = "definicoes";
    estado.abaDef = "conta";
    render(false);
  });
  document.getElementById("btnInstalar")?.addEventListener("click", instalar);
  Object.assign(globalThis, {
    CopiaAuto,
    copiasAApagar,
    construirCopia,
    VERSAO,
    DATA_VERSAO,
    COPYRIGHT,
    AREAS,
    AREA_POR_ID,
    AREA_BASE_IDS,
    CORES_AREA,
    ENF,
    ORDEM_ENF,
    ENF_OPCIONAIS,
    ENF_LISTA,
    INDICADORES,
    IND,
    PROPS_ENF,
    PROPS_AREA,
    PROPS,
    PROPS_REC,
    TODOS_CAMPOS,
    estadoEstrutura,
    aplicarEstrutura,
    areasAtivas,
    areasDoDia,
    areasDoPeriodo,
    enfermariasDoDia,
    enfermariasDoPeriodo,
    temValorArea,
    areasEm,
    areaEm,
    situacaoEm,
    aplicarVigencia,
    inicioDe,
    definirInicio,
    descreverAlteracoes,
    payloadEstrutura,
    fundirEstrutura,
    importarCopia,
    exportarCopia,
    exportar,
    semAcentos,
    graficoSvg,
    valorCampo,
    zerarArea,
    sanearIdEnf,
    sanearIdArea,
    pareceDadosDoente,
    lerDataTexto,
    inicioSemana,
    semanaIso,
    somaDias,
    hojeIso,
    periodoValido,
    somaArea,
    totalArea,
    divergeArea,
    divergeReal,
    areaCompleta,
    estadoRegisto,
    semContagens,
    registoVazio,
    textoArFa,
    limparObs,
    limparNome,
    sanear,
    textoPdf,
    estatisticasPeriodo,
    comparacaoPeriodo,
    diasComparaveis,
    diasHomologos,
    diasParaMedia,
    altasPorCama,
    linhasResumo,
    cabResumo,
    mediasSemanaFds,
    diasEmFalta,
    avisosPlausibilidade,
    feriado,
    pascoa,
    construirTabela,
    construirTabelas,
    gerarCSV,
    gerarHistoricoCSV,
    gerarXLSX,
    gerarPDF,
    BD,
    dados,
    meta,
    pendentesLocais,
    marcarPendente,
    limparPendentes,
    estado,
    diaFechado,
    confirmar,
    toast,
    toastDesfazer,
    obsPendentes,
    descarregarObsPendentes,
    Notificacoes,
    Sync,
    editar,
    render,
    renderRemoto,
    atualizarResumo,
    verificarMudancaDia
  });
  Object.defineProperty(globalThis, "hoje", {
    configurable: true,
    get: getHoje,
    set: setHoje
  });
  carregarEstruturaLocal();
  AREAS.forEach((a) => estado.exp.areas.add(a.id));
  ORDEM_ENF.forEach((id) => estado.exp.enf.add(id));
  aplicarTema();
  atualizarBotaoInstalar();
  setInterval(verificarMudancaDia, 6e4);
  configurarCopiaAuto({ render: () => {
    if (estado.tab === "definicoes") renderRemoto();
  } });
  setInterval(() => CopiaAuto.verificar(), 30 * 6e4);
  (async function iniciar() {
    try {
      await BD.abrir();
      (await BD.todos()).forEach((r) => dados.set(r.data, r));
      (await BD.todos("meta")).forEach((r) => {
        const ts = {};
        Object.entries(r.ts || {}).forEach(([c, t]) => {
          ts[c] = tsNum(t);
          verTs(ts[c]);
        });
        meta.set(r.data, { ts, por: r.por || {} });
      });
      (await BD.todos("pendentes")).forEach((p) => {
        if (p && p.chave) pendentesLocais.set(p.chave, p);
      });
      migrarMeta();
    } catch (e) {
      console.error(e);
      app.innerHTML = '<section class="cartao vazio"><p>N\xE3o foi poss\xEDvel abrir o armazenamento local deste navegador.</p></section>';
      return;
    }
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {
    });
    const diaPedido = new URLSearchParams(location.search).get("dia");
    const uiSalva = (() => {
      try {
        const raw = sessionStorage.getItem("registo-altas-ui");
        sessionStorage.removeItem("registo-altas-ui");
        return raw ? JSON.parse(raw) : null;
      } catch {
        return null;
      }
    })();
    if (diaPedido && lerDataTexto(diaPedido) === diaPedido) {
      estado.data = diaPedido;
      estado.mesCal = { ano: deIso(diaPedido).getFullYear(), mes: deIso(diaPedido).getMonth() };
      history.replaceState(null, "", location.pathname);
    } else if (uiSalva && typeof uiSalva === "object") {
      if (["registo", "totais", "exportar", "definicoes"].includes(uiSalva.tab)) estado.tab = uiSalva.tab;
      if (IDS_ABAS_DEF.includes(uiSalva.abaDef)) estado.abaDef = uiSalva.abaDef;
      if (typeof uiSalva.data === "string" && lerDataTexto(uiSalva.data) === uiSalva.data) estado.data = uiSalva.data;
      if (["dia", "semana", "mes", "ano"].includes(uiSalva.vistaTotais)) estado.vistaTotais = uiSalva.vistaTotais;
      if (uiSalva.mesCal && Number.isInteger(uiSalva.mesCal.ano) && Number.isInteger(uiSalva.mesCal.mes)) estado.mesCal = uiSalva.mesCal;
      if (typeof uiSalva.calAberto === "boolean") estado.calAberto = uiSalva.calAberto;
      if (Array.isArray(uiSalva.areasAbertas)) uiSalva.areasAbertas.forEach((id) => {
        if (AREA_POR_ID[id]) estado.areasAbertas.add(id);
      });
    }
    render(false);
    Sync.iniciar();
    CopiaAuto.iniciar().then(() => {
      if (estado.tab === "definicoes") renderRemoto();
      setTimeout(() => CopiaAuto.verificar(), 1e4);
    });
    if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
      const tinhaControlador = !!navigator.serviceWorker.controller;
      let recarregado = false;
      const seguro = () => !document.getElementById("modal").open && !(document.activeElement && document.activeElement.matches("input, select")) && !Sync.filaEnvio.size && Sync.enviosEmCurso === 0 && !obsPendentes.size;
      const guardarUi = () => {
        try {
          sessionStorage.setItem("registo-altas-ui", JSON.stringify({
            tab: estado.tab,
            data: estado.data,
            vistaTotais: estado.vistaTotais,
            abaDef: estado.abaDef,
            mesCal: estado.mesCal,
            calAberto: estado.calAberto,
            areasAbertas: [...estado.areasAbertas]
          }));
        } catch {
        }
      };
      const recarregar = () => {
        if (recarregado) return;
        if (!seguro()) {
          setTimeout(recarregar, 2e3);
          return;
        }
        recarregado = true;
        guardarUi();
        toast("Nova vers\xE3o instalada");
        setTimeout(() => location.reload(), 600);
      };
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (!tinhaControlador || recarregado) return;
        if (seguro()) recarregar();
        else {
          toast("Nova vers\xE3o dispon\xEDvel: ser\xE1 aplicada quando terminar a edi\xE7\xE3o", 5e3);
          setTimeout(recarregar, 2e3);
        }
      });
      navigator.serviceWorker.addEventListener("message", (e) => {
        const dia = e.data && e.data.tipo === "abrir-dia" && lerDataTexto(e.data.dia) === e.data.dia ? e.data.dia : null;
        if (dia) abrirDiaNotificado(dia);
      });
      navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then((reg) => {
        reg.update().catch(() => {
        });
        document.addEventListener("visibilitychange", () => {
          if (document.visibilityState === "visible") reg.update().catch(() => {
          });
        });
      }).catch((err) => console.warn("Service worker n\xE3o registado", err));
    }
  })();
})();
