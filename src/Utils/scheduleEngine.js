// src/utils/scheduleEngine.js

export const TURNOS = [
  { id: 'manha', label: 'Turno 1 — Manhã', horario: '06:00 às 15:00', minAtivos: 3 },
  { id: 'tarde', label: 'Turno 2 — Tarde', horario: '14:00 às 23:00', minAtivos: 3 },
  { id: 'noite', label: 'Turno 3 — Noite', horario: '22:00 às 07:00', minAtivos: 3 },
  { id: 'comercial', label: 'Apoio / Observabilidade', horario: '08:00 às 17:00', minAtivos: 1 },
];

export const STATUS_CONFIG = {
  Trabalhando: { bg: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30', ativo: true, sigla: 'TRAB' },
  Presencial:  { bg: 'bg-teal-500/15 text-teal-300 border-teal-500/30', ativo: true, sigla: 'PRES' },
  Home:        { bg: 'bg-purple-500/20 text-purple-300 border-purple-500/40', ativo: true, sigla: 'HOME' },
  Folga:       { bg: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30', ativo: false, sigla: 'FOLGA' },
  DSR:         { bg: 'bg-sky-500/15 text-sky-300 border-sky-500/30', ativo: false, sigla: 'DSR' },
  Férias:      { bg: 'bg-pink-500/20 text-pink-300 border-pink-500/40', ativo: false, sigla: 'FÉRIAS' },
  Compensando: { bg: 'bg-amber-500/20 text-amber-300 border-amber-500/40', ativo: false, sigla: 'COMP' },
  'Em Processo': { bg: 'bg-rose-500/20 text-rose-300 border-rose-500/40', ativo: false, sigla: 'PROC' },
};

// Evita deslocamento de 1 dia causado por conversão UTC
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
  const dataBase = parseLocalDate(analista.dataBase);
  const diffDias = Math.round((dataAlvo - dataBase) / (1000 * 60 * 60 * 24));

  if (analista.escala === '5x2') {
    const diaSemana = dataAlvo.getDay(); // 0 = Dom, 6 = Sáb
    if (diaSemana === 6) return { status: 'Folga', obs: '', manual: false };
    if (diaSemana === 0) return { status: 'DSR', obs: '', manual: false };
    return { status: 'Trabalhando', obs: '', manual: false };
  }

  // Ciclo 4x2: 4 dias trabalhando (0,1,2,3), 1 Folga (4), 1 DSR (5)
  const ciclo = ((diffDias % 6) + 6) % 6;
  if (ciclo < 4) return { status: 'Trabalhando', obs: '', manual: false };
  if (ciclo === 4) return { status: 'Folga', obs: '', manual: false };
  return { status: 'DSR', obs: '', manual: false };
}

export function avaliarCoberturaTurno(turnoId, analistasDoTurno, dateStr, excecoesMap) {
  let ativos = 0;
  let home = 0;
  let ausentes = [];

  analistasDoTurno.forEach((a) => {
    const info = calcularStatusDia(a, dateStr, excecoesMap);
    const cfg = STATUS_CONFIG[info.status] || STATUS_CONFIG.Trabalhando;
    if (cfg.ativo) {
      ativos++;
      if (info.status === 'Home') home++;
    } else {
      ausentes.push({ nome: a.nome, status: info.status });
    }
  });

  const nivel =
    turnoId === 'comercial'
      ? ativos >= 1 ? 'verde' : 'amarelo'
      : ativos >= 3 ? 'verde' : ativos === 2 ? 'amarelo' : 'vermelho';

  return { ativos, presencial: ativos - home, home, ausentes, nivel };
}

// Carga inicial baseada na equipe de 12 analistas + 2 apoios
export const EQUIPE_INICIAL = [
  { id: 'marcos-gregorio', nome: 'Marcos Gregorio', turno: 'manha', escala: '4x2', dataBase: '2026-11-30', ativo: true },
  { id: 'paula-fernandes', nome: 'Paula Fernandes', turno: 'manha', escala: '4x2', dataBase: '2026-11-29', ativo: true },
  { id: 'eric-fagundes', nome: 'Eric Fagundes', turno: 'manha', escala: '4x2', dataBase: '2026-11-27', ativo: true },
  { id: 'fernanda-gomes', nome: 'Fernanda Gomes', turno: 'manha', escala: '4x2', dataBase: '2026-12-02', ativo: true },

  { id: 'caique-virginio', nome: 'Caique Virginio', turno: 'tarde', escala: '4x2', dataBase: '2026-12-01', ativo: true },
  { id: 'tiago-monteiro', nome: 'Tiago Monteiro', turno: 'tarde', escala: '4x2', dataBase: '2026-11-30', ativo: true },
  { id: 'marcelo-manzano', nome: 'Marcelo Manzano', turno: 'tarde', escala: '4x2', dataBase: '2026-11-27', ativo: true },
  { id: 'elizabeth-sproccatti', nome: 'Elizabeth Sproccatti', turno: 'tarde', escala: '4x2', dataBase: '2026-12-02', ativo: true },

  { id: 'joice-silva', nome: 'Joice T Silva', turno: 'noite', escala: '4x2', dataBase: '2026-12-01', ativo: true },
  { id: 'renan-clemente', nome: 'Renan Clemente', turno: 'noite', escala: '4x2', dataBase: '2026-11-28', ativo: true },
  { id: 'vitor-soares', nome: 'Vitor Soares', turno: 'noite', escala: '4x2', dataBase: '2026-12-03', ativo: true },
  { id: 'paulo-henrique', nome: 'Paulo Henrique', turno: 'noite', escala: '4x2', dataBase: '2026-12-02', ativo: true },

  { id: 'danilo-freitas', nome: 'Danilo Freitas', turno: 'comercial', escala: '5x2', dataBase: '2026-12-01', ativo: true },
  { id: 'lucas-vicentini', nome: 'Lucas Vicentini', turno: 'comercial', escala: '5x2', dataBase: '2026-12-01', ativo: true },
];