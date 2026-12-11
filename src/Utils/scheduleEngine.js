export const TURNOS = [
  { id: 'manha', label: 'Turno Manhã', header: 'TURNO MANHÃ (06:00 ÀS 15:00)', horario: '06:00 às 15:00', corHeader: 'bg-[#0d2847] text-cyan-200 border-cyan-700/50' },
  { id: 'tarde', label: 'Turno Tarde', header: 'TURNO TARDE (14:00 ÀS 23:00)', horario: '14:00 às 23:00', corHeader: 'bg-[#172554] text-indigo-200 border-indigo-700/50' },
  { id: 'noite', label: 'Turno Noite', header: 'TURNO NOITE (22:00 ÀS 07:00)', horario: '22:00 às 07:00', corHeader: 'bg-[#0f1f3d] text-sky-200 border-sky-700/50' },
  { id: 'comercial', label: 'Apoio Comercial', header: 'APOIO COMERCIAL (08:00 ÀS 17:00)', horario: '08:00 às 17:00', corHeader: 'bg-[#0b2e3b] text-emerald-200 border-emerald-700/50' },
];

export const CICLO_4X2_OPCOES = [
  { offset: 0, label: 'Dia 1 de 4 — Início da sequência (4 dias trab + Folga + DSR)' },
  { offset: 1, label: 'Dia 2 de 4 — Segundo dia trabalhado' },
  { offset: 2, label: 'Dia 3 de 4 — Terceiro dia trabalhado' },
  { offset: 3, label: 'Dia 4 de 4 — Quarto dia trabalhado' },
  { offset: 4, label: 'Dia 5 de 6 — Folga' },
  { offset: 5, label: 'Dia 6 de 6 — DSR' },
];

export const STATUS_CONFIG = {
  Trabalhando:   { badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40', dot: 'bg-emerald-400', ativo: true },
  Presencial:    { badge: 'bg-sky-500/20 text-sky-200 border-sky-400/40', dot: 'bg-sky-400', ativo: true },
  Home:          { badge: 'bg-indigo-500/25 text-indigo-200 border-indigo-400/40', dot: 'bg-indigo-400', ativo: true },
  Folga:         { badge: 'bg-teal-500/15 text-teal-300 border-teal-500/40', dot: 'bg-teal-400', ativo: false },
  DSR:           { badge: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40', dot: 'bg-cyan-400', ativo: false },
  Férias:        { badge: 'bg-fuchsia-600 text-white border-fuchsia-300 shadow-sm shadow-fuchsia-500/50 font-bold', dot: 'bg-fuchsia-400', ativo: false, destaque: true },
  Compensando:   { badge: 'bg-amber-500/20 text-amber-300 border-amber-500/40', dot: 'bg-amber-400', ativo: false },
  'Em Processo': { badge: 'bg-orange-500/20 text-orange-300 border-orange-500/40', dot: 'bg-orange-400', ativo: false },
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

export function gerarPreviewCiclo4x2(dataBaseISO, escala = '4x2', dias = 12) {
  const base = parseLocalDate(dataBaseISO);
  return Array.from({ length: dias }, (_, i) => {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    const iso = formatDateISO(d);
    let status = 'Trabalhando';
    if (escala === '5x2') {
      const dow = d.getDay();
      if (dow === 6) status = 'Folga';
      else if (dow === 0) status = 'DSR';
    } else {
      const mod = i % 6;
      if (mod === 4) status = 'Folga';
      else if (mod === 5) status = 'DSR';
    }
    return {
      data: `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`,
      iso,
      status,
    };
  });
}

export function obterTurnoVigenteAgora(date = new Date()) {
  const h = date.getHours();
  if (h >= 6 && h < 14) return 'Turno Manhã';
  if (h >= 14 && h < 22) return 'Turno Tarde';
  return 'Turno Noite';
}

export function calcularStatusDia(analista, dateStr, excecoesMap) {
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

  if (analista.escala === '5x2') {
    const diaSemana = dataAlvo.getDay();
    if (diaSemana === 6) return { status: 'Folga', obs: '', manual: false };
    if (diaSemana === 0) return { status: 'DSR', obs: '', manual: false };
    return { status: 'Trabalhando', obs: '', manual: false };
  }

  const ciclo = ((diffDias % 6) + 6) % 6;
  if (ciclo < 4) return { status: 'Trabalhando', obs: '', manual: false };
  if (ciclo === 4) return { status: 'Folga', obs: '', manual: false };
  return { status: 'DSR', obs: '', manual: false };
}

// Agrupa todos os períodos contínuos de férias de um colaborador
export function extrairBlocosFeriasAnalista(analista, excecoesMap) {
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

    // Verifica qual o primeiro dia efetivamente trabalhado após o retorno
    let retornoUtilISO = retornoISO;
    for (let i = 0; i < 7; i++) {
      const candidato = addDaysISO(retornoISO, i);
      const st = calcularStatusDia(analista, candidato, excecoesMap).status;
      if (STATUS_CONFIG[st]?.ativo) {
        retornoUtilISO = candidato;
        break;
      }
    }

    const turnoObj = TURNOS.find((t) => t.id === analista.turno);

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

// Retorna o bloco de férias ativo para um analista em uma data específica
export function obterFeriasNoDia(analista, dateStr, excecoesMap) {
  const blocos = extrairBlocosFeriasAnalista(analista, excecoesMap);
  return blocos.find((b) => b.inicioISO <= dateStr && b.fimISO >= dateStr) || null;
}

// Consolida quem já está de férias e quem são os próximos a sair
export function consolidarPainelFerias(equipe, excecoesMap, dataReferenciaISO) {
  const emAndamento = [];
  const proximas = [];
  const recentes = [];

  equipe.forEach((analista) => {
    const blocos = extrairBlocosFeriasAnalista(analista, excecoesMap);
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

export function avaliarCoberturaTurno(turnoId, analistasDoTurno, dateStr, excecoesMap) {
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
      const feriasInfo = info.status === 'Férias' ? obterFeriasNoDia(a, dateStr, excecoesMap) : null;
      ausentesLista.push({ ...a, status: info.status, obs: info.obs, feriasInfo });
    }
  });

  const ativos = ativosLista.length;
  const total = analistasDoTurno.length;
  const nivel =
    turnoId === 'comercial'
      ? ativos >= 1 ? 'verde' : 'amarelo'
      : ativos >= 3 ? 'verde' : ativos === 2 ? 'amarelo' : 'vermelho';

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

export function avaliarDiaPorFiltro(equipe, dateStr, excecoesMap, filtroTurno = 'todos') {
  const turnosAlvo =
    filtroTurno === 'todos'
      ? ['manha', 'tarde', 'noite']
      : [filtroTurno];

  let temCritico = false;
  let temAtencao = false;
  let menorAtivos = Infinity;
  let totalTurnoMenor = 4;

  turnosAlvo.forEach((tid) => {
    const membros = equipe.filter((a) => a.turno === tid);
    const cov = avaliarCoberturaTurno(tid, membros, dateStr, excecoesMap);
    if (cov.nivel === 'vermelho') temCritico = true;
    if (cov.nivel === 'amarelo') temAtencao = true;
    if (cov.ativos < menorAtivos) {
      menorAtivos = cov.ativos;
      totalTurnoMenor = cov.total || (tid === 'comercial' ? 2 : 4);
    }
  });

  const nivel = temCritico ? 'vermelho' : temAtencao ? 'amarelo' : 'verde';
  return {
    nivel,
    menorAtivos: menorAtivos === Infinity ? 0 : menorAtivos,
    totalTurnoMenor,
  };
}

export function calcularKPIsMes(diasDoMes, equipe, excecoesMap) {
  let diasCritico = 0;
  let diasAtencao = 0;
  let totalAtivosPresencial = 0;
  let totalAtivosHome = 0;
  let totalFerias = 0;
  let totalCompensando = 0;
  let somaAtivosTurnos = 0;
  let contagemTurnos = 0;

  diasDoMes.forEach((d) => {
    const resumoDia = avaliarDiaPorFiltro(equipe, d.iso, excecoesMap, 'todos');
    if (resumoDia.nivel === 'vermelho') diasCritico++;
    else if (resumoDia.nivel === 'amarelo') diasAtencao++;

    ['manha', 'tarde', 'noite'].forEach((tid) => {
      const membros = equipe.filter((a) => a.turno === tid);
      const cov = avaliarCoberturaTurno(tid, membros, d.iso, excecoesMap);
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
  { id: 'marcos-gregorio', nome: 'Marcos Gregorio', email: '', cargo: 'Analista NOC', turno: 'manha', escala: '4x2', ordem: 1, dataBase: '2026-11-30', ativo: true },
  { id: 'paula-fernandes', nome: 'Paula Fernandes', email: '', cargo: 'Analista NOC', turno: 'manha', escala: '4x2', ordem: 2, dataBase: '2026-11-29', ativo: true },
  { id: 'eric-fagundes', nome: 'Eric Fagundes', email: '', cargo: 'Analista NOC', turno: 'manha', escala: '4x2', ordem: 3, dataBase: '2026-11-27', ativo: true },
  { id: 'fernanda-gomes', nome: 'Fernanda Gomes', email: '', cargo: 'Analista NOC', turno: 'manha', escala: '4x2', ordem: 4, dataBase: '2026-12-02', ativo: true },

  { id: 'caique-virginio', nome: 'Caique Virginio', email: '', cargo: 'Analista NOC', turno: 'tarde', escala: '4x2', ordem: 1, dataBase: '2026-12-01', ativo: true },
  { id: 'tiago-monteiro', nome: 'Tiago Monteiro', email: '', cargo: 'Analista NOC', turno: 'tarde', escala: '4x2', ordem: 2, dataBase: '2026-11-30', ativo: true },
  { id: 'marcelo-manzano', nome: 'Marcelo Manzano', email: '', cargo: 'Analista NOC', turno: 'tarde', escala: '4x2', ordem: 3, dataBase: '2026-11-27', ativo: true },
  { id: 'elizabeth-sproccatti', nome: 'Elizabeth Sproccatti', email: '', cargo: 'Analista NOC', turno: 'tarde', escala: '4x2', ordem: 4, dataBase: '2026-12-02', ativo: true },

  { id: 'joice-silva', nome: 'Joice T Silva', email: '', cargo: 'Analista NOC', turno: 'noite', escala: '4x2', ordem: 1, dataBase: '2026-12-01', ativo: true },
  { id: 'renan-clemente', nome: 'Renan Clemente', email: '', cargo: 'Analista NOC', turno: 'noite', escala: '4x2', ordem: 2, dataBase: '2026-11-28', ativo: true },
  { id: 'vitor-soares', nome: 'Vitor Soares', email: '', cargo: 'Analista NOC', turno: 'noite', escala: '4x2', ordem: 3, dataBase: '2026-12-03', ativo: true },
  { id: 'paulo-henrique', nome: 'Paulo Henrique', email: '', cargo: 'Analista NOC', turno: 'noite', escala: '4x2', ordem: 4, dataBase: '2026-12-02', ativo: true },

  { id: 'danilo-freitas', nome: 'Danilo Freitas', email: '', cargo: 'Monitoramento', turno: 'comercial', escala: '5x2', ordem: 1, dataBase: '2026-12-01', ativo: true },
  { id: 'lucas-vicentini', nome: 'Lucas Vicentini', email: '', cargo: 'Observabilidade', turno: 'comercial', escala: '5x2', ordem: 2, dataBase: '2026-12-01', ativo: true },
];