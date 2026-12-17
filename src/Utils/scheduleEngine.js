export const AREA_PADRAO_ID = 'noc-24x7';

export const PALETA_HEADERS_TURNO = [
  { id: 'cyan', label: 'Azul Ciano', classe: 'bg-[#0d2847] text-cyan-200 border-cyan-700/50' },
  { id: 'indigo', label: 'Índigo', classe: 'bg-[#172554] text-indigo-200 border-indigo-700/50' },
  { id: 'sky', label: 'Azul Celeste', classe: 'bg-[#0f1f3d] text-sky-200 border-sky-700/50' },
  { id: 'emerald', label: 'Esmeralda', classe: 'bg-[#0b2e3b] text-emerald-200 border-emerald-700/50' },
  { id: 'amber', label: 'Âmbar', classe: 'bg-[#2e1f0b] text-amber-200 border-amber-700/50' },
  { id: 'fuchsia', label: 'Violeta', classe: 'bg-[#29133b] text-fuchsia-200 border-fuchsia-700/50' },
];

export const TURNOS_PADRAO = [
  { id: 'manha', label: 'Turno Manhã', header: 'TURNO MANHÃ (06:00 ÀS 15:00)', horario: '06:00 às 15:00', corHeader: 'bg-[#0d2847] text-cyan-200 border-cyan-700/50', minNormal: 3, minAtencao: 2, operacional24x7: true },
  { id: 'tarde', label: 'Turno Tarde', header: 'TURNO TARDE (14:00 ÀS 23:00)', horario: '14:00 às 23:00', corHeader: 'bg-[#172554] text-indigo-200 border-indigo-700/50', minNormal: 3, minAtencao: 2, operacional24x7: true },
  { id: 'noite', label: 'Turno Noite', header: 'TURNO NOITE (22:00 ÀS 07:00)', horario: '22:00 às 07:00', corHeader: 'bg-[#0f1f3d] text-sky-200 border-sky-700/50', minNormal: 3, minAtencao: 2, operacional24x7: true },
  { id: 'comercial', label: 'Apoio Comercial', header: 'APOIO COMERCIAL (08:00 ÀS 17:00)', horario: '08:00 às 17:00', corHeader: 'bg-[#0b2e3b] text-emerald-200 border-emerald-700/50', minNormal: 1, minAtencao: 1, operacional24x7: false },
];

export const TURNOS = TURNOS_PADRAO;

export const AREA_PADRAO_NOC = {
  id: AREA_PADRAO_ID,
  nome: 'NOC 24×7',
  subtitulo: 'Monitoramento & Observabilidade',
  turnos: TURNOS_PADRAO,
  padrao: true,
};

export const ESCALAS_DISPONIVEIS = [
  { id: '4x2', label: '4×2 (4 Trab + Folga + DSR)', curto: '4×2' },
  { id: '5x2', label: '5×2 (Seg a Sex • Folga Sáb/Dom)', curto: '5×2' },
  { id: '6x1', label: '6×1 (6 Trab + 1 DSR)', curto: '6×1' },
  { id: '12x36', label: '12×36 (Dia Sim, Dia Não)', curto: '12×36' },
  { id: '5x1', label: '5×1 (5 Trab + 1 Folga)', curto: '5×1' },
  { id: '6x2', label: '6×2 (6 Trab + Folga + DSR)', curto: '6×2' },
  { id: '4x4', label: '4×4 (4 Trab + 4 Folgas)', curto: '4×4' },
];

export function obterOpcoesCicloEscala(escala = '4x2') {
  switch (escala) {
    case '5x2':
      return [{ offset: 0, label: 'Padrão Semanal (Seg a Sex Trab • Sáb Folga • Dom DSR)' }];
    case '12x36':
      return [
        { offset: 0, label: 'Dia 1 de 2 — Plantão (Trabalhando na Data Ref.)' },
        { offset: 1, label: 'Dia 2 de 2 — Folga (Descanso na Data Ref.)' },
      ];
    case '6x1':
      return [
        { offset: 0, label: 'Dia 1 de 7 — 1º dia trabalhado' },
        { offset: 1, label: 'Dia 2 de 7 — 2º dia trabalhado' },
        { offset: 2, label: 'Dia 3 de 7 — 3º dia trabalhado' },
        { offset: 3, label: 'Dia 4 de 7 — 4º dia trabalhado' },
        { offset: 4, label: 'Dia 5 de 7 — 5º dia trabalhado' },
        { offset: 5, label: 'Dia 6 de 7 — 6º dia trabalhado' },
        { offset: 6, label: 'Dia 7 de 7 — DSR' },
      ];
    case '5x1':
      return [
        { offset: 0, label: 'Dia 1 de 6 — 1º dia trabalhado' },
        { offset: 1, label: 'Dia 2 de 6 — 2º dia trabalhado' },
        { offset: 2, label: 'Dia 3 de 6 — 3º dia trabalhado' },
        { offset: 3, label: 'Dia 4 de 6 — 4º dia trabalhado' },
        { offset: 4, label: 'Dia 5 de 6 — 5º dia trabalhado' },
        { offset: 5, label: 'Dia 6 de 6 — Folga' },
      ];
    case '6x2':
      return [
        { offset: 0, label: 'Dia 1 de 8 — 1º dia trabalhado' },
        { offset: 1, label: 'Dia 2 de 8 — 2º dia trabalhado' },
        { offset: 2, label: 'Dia 3 de 8 — 3º dia trabalhado' },
        { offset: 3, label: 'Dia 4 de 8 — 4º dia trabalhado' },
        { offset: 4, label: 'Dia 5 de 8 — 5º dia trabalhado' },
        { offset: 5, label: 'Dia 6 de 8 — 6º dia trabalhado' },
        { offset: 6, label: 'Dia 7 de 8 — Folga' },
        { offset: 7, label: 'Dia 8 de 8 — DSR' },
      ];
    case '4x4':
      return [
        { offset: 0, label: 'Dia 1 de 8 — 1º dia trabalhado' },
        { offset: 1, label: 'Dia 2 de 8 — 2º dia trabalhado' },
        { offset: 2, label: 'Dia 3 de 8 — 3º dia trabalhado' },
        { offset: 3, label: 'Dia 4 de 8 — 4º dia trabalhado' },
        { offset: 4, label: 'Dia 5 de 8 — 1º dia de Folga' },
        { offset: 5, label: 'Dia 6 de 8 — 2º dia de Folga' },
        { offset: 6, label: 'Dia 7 de 8 — 3º dia de Folga' },
        { offset: 7, label: 'Dia 8 de 8 — 4º dia de Folga' },
      ];
    case '4x2':
    default:
      return [
        { offset: 0, label: 'Dia 1 de 6 — Início da sequência (4 trab + Folga + DSR)' },
        { offset: 1, label: 'Dia 2 de 6 — Segundo dia trabalhado' },
        { offset: 2, label: 'Dia 3 de 6 — Terceiro dia trabalhado' },
        { offset: 3, label: 'Dia 4 de 6 — Quarto dia trabalhado' },
        { offset: 4, label: 'Dia 5 de 6 — Folga' },
        { offset: 5, label: 'Dia 6 de 6 — DSR' },
      ];
  }
}

export const CICLO_4X2_OPCOES = obterOpcoesCicloEscala('4x2');

export const STATUS_CONFIG = {
  Trabalhando:   { badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40', dot: 'bg-emerald-400', ativo: true },
  Presencial:    { badge: 'bg-sky-500/20 text-sky-200 border-sky-400/40', dot: 'bg-sky-400', ativo: true },
  Home:          { badge: 'bg-indigo-500/25 text-indigo-200 border-indigo-400/40', dot: 'bg-indigo-400', ativo: true },
  Folga:         { badge: 'bg-cyan-500/20 text-cyan-300 border-cyan-400/45', dot: 'bg-cyan-400', ativo: false },
  DSR:           { badge: 'bg-cyan-500/20 text-cyan-300 border-cyan-400/45', dot: 'bg-cyan-400', ativo: false },
  Férias:        { badge: 'bg-lime-500/20 text-lime-300 border-lime-500/40 font-semibold', dot: 'bg-lime-400', ativo: false, destaque: true },
  Compensando:   { badge: 'bg-amber-500/20 text-amber-300 border-amber-500/40', dot: 'bg-amber-400', ativo: false },
  'Em Processo': { badge: 'bg-orange-500/20 text-orange-300 border-orange-500/40', dot: 'bg-orange-400', ativo: false },
  Feriado:       { badge: 'bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-500/40', dot: 'bg-fuchsia-400', ativo: false },
};

export function parseLocalDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function formatDateISO(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDateBR(dateStr) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}

export function formatDateShortBR(dateStr) {
  if (!dateStr) return '';
  const [, m, d] = dateStr.split('-');
  return `${d}/${m}`;
}

export function diffDaysISO(startISO, endISO) {
  const a = parseLocalDate(startISO);
  const b = parseLocalDate(endISO);
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

export function addDaysISO(dateStr, days) {
  const d = parseLocalDate(dateStr);
  d.setDate(d.getDate() + days);
  return formatDateISO(d);
}

export function calcularDataBasePorPosicao(dataReferenciaISO, offsetNoCiclo = 0) {
  const dt = parseLocalDate(dataReferenciaISO);
  dt.setDate(dt.getDate() - Number(offsetNoCiclo || 0));
  return formatDateISO(dt);
}

export function calcularStatusDia(analista, dateStr, excecoesMap = {}) {
  const chave = `${analista.id}_${dateStr}`;
  if (excecoesMap[chave]) {
    return {
      status: excecoesMap[chave].status,
      obs: excecoesMap[chave].obs || '',
      manual: true,
    };
  }

  const dataAlvo = parseLocalDate(dateStr);
  const dataBase = parseLocalDate(analista.dataBase || '2026-12-01');
  const diffDias = Math.round((dataAlvo - dataBase) / (1000 * 60 * 60 * 24));
  const escala = analista.escala || '4x2';

  if (escala === '5x2') {
    const diaSemana = dataAlvo.getDay();
    if (diaSemana === 6) return { status: 'Folga', obs: '', manual: false };
    if (diaSemana === 0) return { status: 'DSR', obs: '', manual: false };
    return { status: 'Trabalhando', obs: '', manual: false };
  }

  if (escala === '12x36') {
    const ciclo = ((diffDias % 2) + 2) % 2;
    return { status: ciclo === 0 ? 'Trabalhando' : 'Folga', obs: '', manual: false };
  }

  if (escala === '6x1') {
    const ciclo = ((diffDias % 7) + 7) % 7;
    return { status: ciclo < 6 ? 'Trabalhando' : 'DSR', obs: '', manual: false };
  }

  if (escala === '5x1') {
    const ciclo = ((diffDias % 6) + 6) % 6;
    return { status: ciclo < 5 ? 'Trabalhando' : 'Folga', obs: '', manual: false };
  }

  if (escala === '6x2') {
    const ciclo = ((diffDias % 8) + 8) % 8;
    if (ciclo < 6) return { status: 'Trabalhando', obs: '', manual: false };
    if (ciclo === 6) return { status: 'Folga', obs: '', manual: false };
    return { status: 'DSR', obs: '', manual: false };
  }

  if (escala === '4x4') {
    const ciclo = ((diffDias % 8) + 8) % 8;
    return { status: ciclo < 4 ? 'Trabalhando' : 'Folga', obs: '', manual: false };
  }

  const ciclo = ((diffDias % 6) + 6) % 6;
  if (ciclo < 4) return { status: 'Trabalhando', obs: '', manual: false };
  if (ciclo === 4) return { status: 'Folga', obs: '', manual: false };
  return { status: 'DSR', obs: '', manual: false };
}

export function gerarPreviewCiclo4x2(dataBaseISO, escala = '4x2', dias = 12) {
  const base = parseLocalDate(dataBaseISO);
  const mockAnalista = { id: '__preview__', escala, dataBase: dataBaseISO };
  return Array.from({ length: dias }, (_, i) => {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    const iso = formatDateISO(d);
    const { status } = calcularStatusDia(mockAnalista, iso, {});
    return {
      data: `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`,
      iso,
      status,
    };
  });
}

export function obterTurnoVigenteAgora(date = new Date(), turnosArea = TURNOS_PADRAO) {
  const h = date.getHours();
  if (turnosArea.some((t) => t.id === 'manha')) {
    if (h >= 6 && h < 14) return 'Turno Manhã';
    if (h >= 14 && h < 22) return 'Turno Tarde';
    return 'Turno Noite';
  }
  return turnosArea[0]?.label || 'Turno Ativo';
}

export function extrairBlocosFeriasAnalista(analista, excecoesMap, turnosArea = TURNOS_PADRAO) {
  const datasFerias = Object.values(excecoesMap)
    .filter((ex) => ex.analistaId === analista.id && ex.status === 'Férias' && ex.data)
    .map((ex) => ex.data)
    .sort();

  if (datasFerias.length === 0) return [];

  const blocos = [];
  let inicio = datasFerias[0];
  let anterior = datasFerias[0];

  const fecharBloco = (ini, fim) => {
    const dias = diffDaysISO(ini, fim) + 1;
    const retornoISO = addDaysISO(fim, 1);

    let retornoUtilISO = retornoISO;
    for (let i = 0; i < 7; i++) {
      const candidato = addDaysISO(retornoISO, i);
      const st = calcularStatusDia(analista, candidato, excecoesMap).status;
      if (STATUS_CONFIG[st]?.ativo) {
        retornoUtilISO = candidato;
        break;
      }
    }

    const turnoObj = turnosArea.find((t) => t.id === analista.turno);

    blocos.push({
      id: `${analista.id}_${ini}`,
      analista,
      turnoLabel: turnoObj?.label || analista.turno,
      inicioISO: ini,
      fimISO: fim,
      dias,
      retornoISO,
      retornoUtilISO,
    });
  };

  for (let i = 1; i < datasFerias.length; i++) {
    const atual = datasFerias[i];
    if (diffDaysISO(anterior, atual) === 1) {
      anterior = atual;
    } else if (diffDaysISO(anterior, atual) > 1) {
      fecharBloco(inicio, anterior);
      inicio = atual;
      anterior = atual;
    }
  }
  fecharBloco(inicio, anterior);

  return blocos;
}

export function obterFeriasNoDia(analista, dateStr, excecoesMap, turnosArea = TURNOS_PADRAO) {
  const blocos = extrairBlocosFeriasAnalista(analista, excecoesMap, turnosArea);
  return blocos.find((b) => b.inicioISO <= dateStr && b.fimISO >= dateStr) || null;
}

export function consolidarPainelFerias(equipe, excecoesMap, dataReferenciaISO, turnosArea = TURNOS_PADRAO) {
  const emAndamento = [];
  const proximas = [];
  const recentes = [];

  equipe.forEach((analista) => {
    const blocos = extrairBlocosFeriasAnalista(analista, excecoesMap, turnosArea);
    blocos.forEach((b) => {
      if (b.inicioISO <= dataReferenciaISO && b.fimISO >= dataReferenciaISO) {
        const diasDecorridos = diffDaysISO(b.inicioISO, dataReferenciaISO) + 1;
        const diasRestantes = diffDaysISO(dataReferenciaISO, b.fimISO);
        emAndamento.push({
          ...b,
          diasDecorridos,
          diasRestantes,
        });
      } else if (b.inicioISO > dataReferenciaISO) {
        const diasParaSair = diffDaysISO(dataReferenciaISO, b.inicioISO);
        proximas.push({
          ...b,
          diasParaSair,
        });
      } else {
        const diasDesdeRetorno = diffDaysISO(b.retornoISO, dataReferenciaISO);
        if (diasDesdeRetorno >= 0 && diasDesdeRetorno <= 30) {
          recentes.push({
            ...b,
            diasDesdeRetorno,
          });
        }
      }
    });
  });

  emAndamento.sort((a, b) => a.retornoISO.localeCompare(b.retornoISO));
  proximas.sort((a, b) => a.inicioISO.localeCompare(b.inicioISO));
  recentes.sort((a, b) => b.fimISO.localeCompare(a.fimISO));

  return { emAndamento, proximas, recentes };
}

export function avaliarCoberturaTurno(turnoObjOrId, analistasDoTurno, dateStr, excecoesMap, turnosArea = TURNOS_PADRAO) {
  const turnoObj =
    typeof turnoObjOrId === 'object' && turnoObjOrId !== null
      ? turnoObjOrId
      : turnosArea.find((t) => t.id === turnoObjOrId) || { id: turnoObjOrId };

  const turnoId = turnoObj.id;
  const ativosLista = [];
  const ausentesLista = [];
  let home = 0;

  analistasDoTurno.forEach((a) => {
    const info = calcularStatusDia(a, dateStr, excecoesMap);
    const cfg = STATUS_CONFIG[info.status] || STATUS_CONFIG.Trabalhando;
    if (cfg.ativo) {
      ativosLista.push({ ...a, status: info.status, obs: info.obs });
      if (info.status === 'Home') home++;
    } else {
      const feriasInfo = info.status === 'Férias' ? obterFeriasNoDia(a, dateStr, excecoesMap, turnosArea) : null;
      ausentesLista.push({ ...a, status: info.status, obs: info.obs, feriasInfo });
    }
  });

  const ativos = ativosLista.length;
  const total = analistasDoTurno.length;

  let nivel = 'verde';
  if (typeof turnoObj.minNormal === 'number') {
    const minAtencao = typeof turnoObj.minAtencao === 'number' ? turnoObj.minAtencao : Math.max(1, turnoObj.minNormal - 1);
    nivel = ativos >= turnoObj.minNormal ? 'verde' : ativos >= minAtencao ? 'amarelo' : 'vermelho';
  } else {
    nivel =
      turnoId === 'comercial'
        ? ativos >= 1 ? 'verde' : 'amarelo'
        : ativos >= 3 ? 'verde' : ativos === 2 ? 'amarelo' : 'vermelho';
  }

  return {
    ativos,
    total,
    presencial: ativos - home,
    home,
    ativosLista,
    ausentesLista,
    nivel,
  };
}

export function avaliarDiaPorFiltro(equipe, dateStr, excecoesMap, filtroTurno = 'todos', turnosArea = TURNOS_PADRAO) {
  const turnosOperacionais = turnosArea.filter((t) => t.operacional24x7 !== false && t.id !== 'comercial');
  const baseTodos = turnosOperacionais.length > 0 ? turnosOperacionais : turnosArea;

  const turnosAlvo =
    filtroTurno === 'todos'
      ? baseTodos
      : turnosArea.filter((t) => t.id === filtroTurno);

  let temCritico = false;
  let temAtencao = false;
  let menorAtivos = Infinity;
  let totalTurnoMenor = 4;

  turnosAlvo.forEach((tObj) => {
    const membros = equipe.filter((a) => a.turno === tObj.id);
    const cov = avaliarCoberturaTurno(tObj, membros, dateStr, excecoesMap, turnosArea);
    if (cov.nivel === 'vermelho') temCritico = true;
    if (cov.nivel === 'amarelo') temAtencao = true;
    if (cov.ativos < menorAtivos) {
      menorAtivos = cov.ativos;
      totalTurnoMenor = cov.total || tObj.minNormal || 1;
    }
  });

  const nivel = temCritico ? 'vermelho' : temAtencao ? 'amarelo' : 'verde';
  return {
    nivel,
    menorAtivos: menorAtivos === Infinity ? 0 : menorAtivos,
    totalTurnoMenor,
  };
}

export function calcularKPIsMes(diasDoMes, equipe, excecoesMap, turnosArea = TURNOS_PADRAO) {
  const turnosOperacionais = turnosArea.filter((t) => t.operacional24x7 !== false && t.id !== 'comercial');
  const turnosMedia = turnosOperacionais.length > 0 ? turnosOperacionais : turnosArea;

  let diasCritico = 0;
  let diasAtencao = 0;
  let totalAtivosPresencial = 0;
  let totalAtivosHome = 0;
  let totalFerias = 0;
  let totalCompensando = 0;
  let somaAtivosTurnos = 0;
  let contagemTurnos = 0;

  diasDoMes.forEach((d) => {
    const resumoDia = avaliarDiaPorFiltro(equipe, d.iso, excecoesMap, 'todos', turnosArea);
    if (resumoDia.nivel === 'vermelho') diasCritico++;
    else if (resumoDia.nivel === 'amarelo') diasAtencao++;

    turnosMedia.forEach((tObj) => {
      const membros = equipe.filter((a) => a.turno === tObj.id);
      const cov = avaliarCoberturaTurno(tObj, membros, d.iso, excecoesMap, turnosArea);
      somaAtivosTurnos += cov.ativos;
      contagemTurnos++;
    });

    equipe.forEach((a) => {
      const info = calcularStatusDia(a, d.iso, excecoesMap);
      const cfg = STATUS_CONFIG[info.status] || STATUS_CONFIG.Trabalhando;
      if (cfg.ativo) {
        if (info.status === 'Home') totalAtivosHome++;
        else totalAtivosPresencial++;
      }
      if (info.status === 'Férias') totalFerias++;
      if (info.status === 'Compensando') totalCompensando++;
    });
  });

  const totalTrabalhados = totalAtivosPresencial + totalAtivosHome;
  const percHome = totalTrabalhados > 0 ? Math.round((totalAtivosHome / totalTrabalhados) * 100) : 0;
  const mediaAtivos = contagemTurnos > 0 ? (somaAtivosTurnos / contagemTurnos).toFixed(1) : '0.0';

  return {
    diasAlertaTotal: diasCritico + diasAtencao,
    diasCritico,
    diasAtencao,
    percHome,
    totalFerias,
    totalCompensando,
    totalAusenciasEsp: totalFerias + totalCompensando,
    mediaAtivos,
  };
}

export function gerarTokenAcesso() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(12);
  window.crypto.getRandomValues(bytes);
  let raw = '';
  for (let i = 0; i < bytes.length; i++) {
    raw += chars[bytes[i] % chars.length];
  }
  return `NOC-${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
}

export function redimensionarImagemBase64(file, maxSize = 128) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Falha ao ler imagem.'));
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = () => reject(new Error('Arquivo de imagem inválido.'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = maxSize;
        canvas.height = maxSize;
        const ctx = canvas.getContext('2d');
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, maxSize, maxSize);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

export const EQUIPE_INICIAL = [
  { id: 'marcos-gregorio', areaId: AREA_PADRAO_ID, nome: 'Marcos Gregorio', email: '', cargo: 'Analista NOC', turno: 'manha', escala: '4x2', ordem: 1, dataBase: '2026-11-30', ativo: true },
  { id: 'paula-fernandes', areaId: AREA_PADRAO_ID, nome: 'Paula Fernandes', email: '', cargo: 'Analista NOC', turno: 'manha', escala: '4x2', ordem: 2, dataBase: '2026-11-29', ativo: true },
  { id: 'eric-fagundes', areaId: AREA_PADRAO_ID, nome: 'Eric Fagundes', email: '', cargo: 'Analista NOC', turno: 'manha', escala: '4x2', ordem: 3, dataBase: '2026-11-27', ativo: true },
  { id: 'fernanda-gomes', areaId: AREA_PADRAO_ID, nome: 'Fernanda Gomes', email: '', cargo: 'Analista NOC', turno: 'manha', escala: '4x2', ordem: 4, dataBase: '2026-12-02', ativo: true },

  { id: 'caique-virginio', areaId: AREA_PADRAO_ID, nome: 'Caique Virginio', email: '', cargo: 'Analista NOC', turno: 'tarde', escala: '4x2', ordem: 1, dataBase: '2026-12-01', ativo: true },
  { id: 'tiago-monteiro', areaId: AREA_PADRAO_ID, nome: 'Tiago Monteiro', email: '', cargo: 'Analista NOC', turno: 'tarde', escala: '4x2', ordem: 2, dataBase: '2026-11-30', ativo: true },
  { id: 'marcelo-manzano', areaId: AREA_PADRAO_ID, nome: 'Marcelo Manzano', email: '', cargo: 'Analista NOC', turno: 'tarde', escala: '4x2', ordem: 3, dataBase: '2026-11-27', ativo: true },
  { id: 'elizabeth-sproccatti', areaId: AREA_PADRAO_ID, nome: 'Elizabeth Sproccatti', email: '', cargo: 'Analista NOC', turno: 'tarde', escala: '4x2', ordem: 4, dataBase: '2026-12-02', ativo: true },

  { id: 'joice-silva', areaId: AREA_PADRAO_ID, nome: 'Joice T Silva', email: '', cargo: 'Analista NOC', turno: 'noite', escala: '4x2', ordem: 1, dataBase: '2026-12-01', ativo: true },
  { id: 'renan-clemente', areaId: AREA_PADRAO_ID, nome: 'Renan Clemente', email: '', cargo: 'Analista NOC', turno: 'noite', escala: '4x2', ordem: 2, dataBase: '2026-11-28', ativo: true },
  { id: 'vitor-soares', areaId: AREA_PADRAO_ID, nome: 'Vitor Soares', email: '', cargo: 'Analista NOC', turno: 'noite', escala: '4x2', ordem: 3, dataBase: '2026-12-03', ativo: true },
  { id: 'paulo-henrique', areaId: AREA_PADRAO_ID, nome: 'Paulo Henrique', email: '', cargo: 'Analista NOC', turno: 'noite', escala: '4x2', ordem: 4, dataBase: '2026-12-02', ativo: true },

  { id: 'danilo-freitas', areaId: AREA_PADRAO_ID, nome: 'Danilo Freitas', email: '', cargo: 'Monitoramento', turno: 'comercial', escala: '5x2', ordem: 1, dataBase: '2026-12-01', ativo: true },
  { id: 'lucas-vicentini', areaId: AREA_PADRAO_ID, nome: 'Lucas Vicentini', email: '', cargo: 'Observabilidade', turno: 'comercial', escala: '5x2', ordem: 2, dataBase: '2026-12-01', ativo: true },
];