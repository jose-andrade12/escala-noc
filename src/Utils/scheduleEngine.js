export const TURNOS = [
  { id: 'manha', label: 'Turno Manhã', header: 'TURNO MANHÃ (06:00 ÀS 15:00)', horario: '06:00 às 15:00', corHeader: 'bg-cyan-950/90 text-cyan-200 border-cyan-800/60' },
  { id: 'tarde', label: 'Turno Tarde', header: 'TURNO TARDE (14:00 ÀS 23:00)', horario: '14:00 às 23:00', corHeader: 'bg-indigo-950/90 text-indigo-200 border-indigo-800/60' },
  { id: 'noite', label: 'Turno Noite', header: 'TURNO NOITE (22:00 ÀS 07:00)', horario: '22:00 às 07:00', corHeader: 'bg-slate-800/95 text-slate-200 border-slate-700/60' },
  { id: 'comercial', label: 'Apoio Comercial', header: 'APOIO COMERCIAL (08:00 ÀS 17:00)', horario: '08:00 às 17:00', corHeader: 'bg-emerald-950/90 text-emerald-200 border-emerald-800/60' },
];

export const STATUS_CONFIG = {
  Trabalhando:   { badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40', dot: 'bg-emerald-400', ativo: true },
  Presencial:    { badge: 'bg-blue-500/15 text-blue-300 border-blue-500/40', dot: 'bg-blue-400', ativo: true },
  Home:          { badge: 'bg-purple-500/20 text-purple-300 border-purple-500/40', dot: 'bg-purple-400', ativo: true },
  Folga:         { badge: 'bg-teal-500/15 text-teal-300 border-teal-500/40', dot: 'bg-teal-400', ativo: false },
  DSR:           { badge: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40', dot: 'bg-cyan-400', ativo: false },
  Férias:        { badge: 'bg-pink-500/20 text-pink-300 border-pink-500/40', dot: 'bg-pink-400', ativo: false },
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
      ausentesLista.push({ ...a, status: info.status, obs: info.obs });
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

export function avaliarDiaGeral(equipe, dateStr, excecoesMap) {
  const turnosOperacionais = ['manha', 'tarde', 'noite'];
  let temCritico = false;
  let temAtencao = false;
  let menorAtivos = Infinity;
  let totalTurnoMenor = 4;

  turnosOperacionais.forEach((tid) => {
    const membros = equipe.filter((a) => a.turno === tid);
    const cov = avaliarCoberturaTurno(tid, membros, dateStr, excecoesMap);
    if (cov.nivel === 'vermelho') temCritico = true;
    if (cov.nivel === 'amarelo') temAtencao = true;
    if (cov.ativos < menorAtivos) {
      menorAtivos = cov.ativos;
      totalTurnoMenor = cov.total || 4;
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
    const resumoDia = avaliarDiaGeral(equipe, d.iso, excecoesMap);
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

export const EQUIPE_INICIAL = [
  { id: 'marcos-gregorio', nome: 'Marcos Gregorio', cargo: 'Analista NOC', turno: 'manha', escala: '4x2', dataBase: '2026-11-30', ativo: true },
  { id: 'paula-fernandes', nome: 'Paula Fernandes', cargo: 'Analista NOC', turno: 'manha', escala: '4x2', dataBase: '2026-11-29', ativo: true },
  { id: 'eric-fagundes', nome: 'Eric Fagundes', cargo: 'Analista NOC', turno: 'manha', escala: '4x2', dataBase: '2026-11-27', ativo: true },
  { id: 'fernanda-gomes', nome: 'Fernanda Gomes', cargo: 'Analista NOC', turno: 'manha', escala: '4x2', dataBase: '2026-12-02', ativo: true },

  { id: 'caique-virginio', nome: 'Caique Virginio', cargo: 'Analista NOC', turno: 'tarde', escala: '4x2', dataBase: '2026-12-01', ativo: true },
  { id: 'tiago-monteiro', nome: 'Tiago Monteiro', cargo: 'Analista NOC', turno: 'tarde', escala: '4x2', dataBase: '2026-11-30', ativo: true },
  { id: 'marcelo-manzano', nome: 'Marcelo Manzano', cargo: 'Analista NOC', turno: 'tarde', escala: '4x2', dataBase: '2026-11-27', ativo: true },
  { id: 'elizabeth-sproccatti', nome: 'Elizabeth Sproccatti', cargo: 'Analista NOC', turno: 'tarde', escala: '4x2', dataBase: '2026-12-02', ativo: true },

  { id: 'joice-silva', nome: 'Joice T Silva', cargo: 'Analista NOC', turno: 'noite', escala: '4x2', dataBase: '2026-12-01', ativo: true },
  { id: 'renan-clemente', nome: 'Renan Clemente', cargo: 'Analista NOC', turno: 'noite', escala: '4x2', dataBase: '2026-11-28', ativo: true },
  { id: 'vitor-soares', nome: 'Vitor Soares', cargo: 'Analista NOC', turno: 'noite', escala: '4x2', dataBase: '2026-12-03', ativo: true },
  { id: 'paulo-henrique', nome: 'Paulo Henrique', cargo: 'Analista NOC', turno: 'noite', escala: '4x2', dataBase: '2026-12-02', ativo: true },

  { id: 'danilo-freitas', nome: 'Danilo Freitas', cargo: 'Monitoramento', turno: 'comercial', escala: '5x2', dataBase: '2026-12-01', ativo: true },
  { id: 'lucas-vicentini', nome: 'Lucas Vicentini', cargo: 'Observabilidade', turno: 'comercial', escala: '5x2', dataBase: '2026-12-01', ativo: true },
];