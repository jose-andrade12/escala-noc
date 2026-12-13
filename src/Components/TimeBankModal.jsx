import React, { useState, useMemo } from 'react';
import {
  X, Clock, Calendar, Eye, EyeOff, Plus, Trash2,
  Download, Upload, Gift, Pencil, Search, CalendarPlus,
  MessageSquare, Check, BookOpen, CheckCircle2, Info
} from 'lucide-react';
import { TURNOS, formatDateBR, formatDateShortBR } from '../utils/scheduleEngine';
import HelpTip from './HelpTip';

const DIAS_SEMANA_COMPLETO = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

const FERIADOS_PADRAO_2026 = [
  { id: 'fer-2026-01-01', data: '2026-01-01', descricao: 'Confraternização Universal' },
  { id: 'fer-2026-01-25', data: '2026-01-25', descricao: 'Aniversário de São Paulo' },
  { id: 'fer-2026-04-03', data: '2026-04-03', descricao: 'Sexta-feira Santa' },
  { id: 'fer-2026-04-21', data: '2026-04-21', descricao: 'Tiradentes' },
  { id: 'fer-2026-05-01', data: '2026-05-01', descricao: 'Dia do Trabalho' },
  { id: 'fer-2026-06-04', data: '2026-06-04', descricao: 'Corpus Christi' },
  { id: 'fer-2026-07-09', data: '2026-07-09', descricao: 'Revolução Constitucionalista' },
  { id: 'fer-2026-09-07', data: '2026-09-07', descricao: 'Independência do Brasil' },
  { id: 'fer-2026-10-12', data: '2026-10-12', descricao: 'Nossa Senhora Aparecida' },
  { id: 'fer-2026-11-02', data: '2026-11-02', descricao: 'Finados' },
  { id: 'fer-2026-11-15', data: '2026-11-15', descricao: 'Proclamação da República' },
  { id: 'fer-2026-11-20', data: '2026-11-20', descricao: 'Consciência Negra' },
  { id: 'fer-2026-12-25', data: '2026-12-25', descricao: 'Natal' },
];

function formatarMinutosHHMM(minutos) {
  const sinal = minutos < 0 ? '-' : '';
  const abs = Math.abs(Math.round(minutos || 0));
  const h = String(Math.floor(abs / 60)).padStart(2, '0');
  const m = String(abs % 60).padStart(2, '0');
  return `${sinal}${h}:${m}`;
}

function obterDiaSemanaLabel(dateStr) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return DIAS_SEMANA_COMPLETO[dt.getDay()] || '';
}

function sanitizarCelulaCSV(valor) {
  const norm = String(valor ?? '').replace(/\r?\n/g, ' ');
  const prot = /^[=+\-@\t\r]/.test(norm) ? `'${norm}` : norm;
  return `"${prot.replace(/"/g, '""')}"`;
}

function construirImportacaoPlanilha2026(equipe) {
  const encontrarId = (nomesPossiveis) => {
    for (const candidato of nomesPossiveis) {
      const norm = candidato.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const encontrado = equipe.find((m) =>
        m.nome.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(norm)
      );
      if (encontrado) return encontrado.id;
    }
    return null;
  };

  const f = (iso) => `fer-${iso}`;
  const tComp = { tipo: 'trabalhado', minutos: 480, compensado: true, obs: 'Feriado trabalhado e compensado' };
  const tPend = { tipo: 'trabalhado', minutos: 480, compensado: false, obs: 'Feriado trabalhado (disponível)' };
  const folga = { tipo: 'folga', minutos: 0, compensado: false, obs: 'Folga escala' };
  const ferias = { tipo: 'ferias', minutos: 0, compensado: false, obs: 'Férias' };
  const atest = { tipo: 'atestado', minutos: 0, compensado: false, obs: 'Atestado' };

  const planilha = [
    {
      nomes: ['Marcos Gregorio'],
      dayOffData: '01/jun',
      dayOffStatus: 'utilizado',
      dayOffDataUso: '2026-06-25',
      atuacoes: {
        [f('2026-01-01')]: tComp,
        [f('2026-01-25')]: tComp,
        [f('2026-04-03')]: folga,
        [f('2026-05-01')]: tComp,
        [f('2026-06-04')]: tComp,
        [f('2026-07-09')]: folga,
        [f('2026-09-07')]: folga,
        [f('2026-10-12')]: folga,
      },
      compensacoes: [
        { id: 'c-mg-1', data: '2026-02-01', minutos: 480, tipo: 'banco', status: 'realizado', obs: 'Ref. 01/01' },
        { id: 'c-mg-2', data: '2026-02-16', minutos: 480, tipo: 'banco', status: 'realizado', obs: 'Ref. 25/01' },
        { id: 'c-mg-3', data: '2026-05-11', minutos: 480, tipo: 'banco', status: 'realizado', obs: 'Ref. 01/05' },
        { id: 'c-mg-4', data: '2026-06-07', minutos: 480, tipo: 'banco', status: 'realizado', obs: 'Ref. 04/06' },
        { id: 'c-mg-5', data: '2026-06-25', minutos: 480, tipo: 'dayoff', status: 'realizado', obs: 'Day Off Aniversário' },
      ],
    },
    {
      nomes: ['Paula Fernandes', 'Paula Jesus'],
      dayOffData: '01/fev',
      dayOffStatus: 'pendente',
      atuacoes: {
        [f('2026-09-07')]: tComp,
        [f('2026-10-12')]: tComp,
        [f('2026-11-02')]: tComp,
        [f('2026-11-20')]: tPend,
      },
      compensacoes: [
        { id: 'c-pf-1', data: '2026-09-26', minutos: 480, tipo: 'banco', status: 'realizado', obs: 'Ref. 07/09' },
        { id: 'c-pf-2', data: '2026-10-18', minutos: 480, tipo: 'banco', status: 'realizado', obs: 'Ref. 12/10' },
        { id: 'c-pf-3', data: '2026-11-12', minutos: 480, tipo: 'banco', status: 'realizado', obs: 'Ref. 02/11' },
        { id: 'c-pf-4', data: '2026-12-13', minutos: 480, tipo: 'banco', status: 'programado', obs: 'Ref. 20/11' },
      ],
    },
    {
      nomes: ['Danilo Freitas'],
      dayOffData: '26/mai',
      dayOffStatus: 'pendente',
      atuacoes: {
        [f('2026-01-25')]: tComp,
        [f('2026-04-03')]: ferias,
        [f('2026-05-01')]: tComp,
        [f('2026-07-09')]: tComp,
        [f('2026-09-07')]: tComp,
        [f('2026-10-12')]: tComp,
        [f('2026-11-15')]: tComp,
      },
      compensacoes: [
        { id: 'c-df-1', data: '2026-01-28', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
        { id: 'c-df-2', data: '2026-05-10', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
        { id: 'c-df-3', data: '2026-07-13', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
        { id: 'c-df-4', data: '2026-09-13', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
        { id: 'c-df-5', data: '2026-10-25', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
        { id: 'c-df-6', data: '2026-11-29', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
      ],
    },
    {
      nomes: ['Fernanda Gomes'],
      dayOffData: '25/ago',
      dayOffStatus: 'utilizado',
      dayOffDataUso: '2026-08-26',
      atuacoes: {
        [f('2026-01-01')]: tComp,
        [f('2026-04-03')]: atest,
        [f('2026-04-21')]: tComp,
        [f('2026-05-01')]: folga,
        [f('2026-06-04')]: tComp,
        [f('2026-07-09')]: tComp,
        [f('2026-09-07')]: tComp,
        [f('2026-10-12')]: tComp,
      },
      compensacoes: [
        { id: 'c-fg-1', data: '2026-01-02', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
        { id: 'c-fg-2', data: '2026-06-09', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
        { id: 'c-fg-3', data: '2026-07-01', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
        { id: 'c-fg-4', data: '2026-08-26', minutos: 480, tipo: 'dayoff', status: 'realizado', obs: 'Day Off' },
        { id: 'c-fg-5', data: '2026-09-25', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
        { id: 'c-fg-6', data: '2026-11-05', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
      ],
    },
    {
      nomes: ['Tiago Monteiro'],
      dayOffData: '06/fev',
      dayOffStatus: 'utilizado',
      dayOffDataUso: '2026-03-05',
      atuacoes: {
        [f('2026-01-25')]: tComp,
        [f('2026-04-03')]: folga,
        [f('2026-05-01')]: tComp,
        [f('2026-06-04')]: tComp,
        [f('2026-07-09')]: tComp,
        [f('2026-09-07')]: tComp,
        [f('2026-10-12')]: folga,
        [f('2026-11-02')]: tComp,
        [f('2026-11-20')]: tComp,
      },
      compensacoes: [
        { id: 'c-tm-1', data: '2026-02-01', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
        { id: 'c-tm-2', data: '2026-03-05', minutos: 480, tipo: 'dayoff', status: 'realizado', obs: 'Day Off' },
        { id: 'c-tm-3', data: '2026-05-02', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
        { id: 'c-tm-4', data: '2026-06-08', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
        { id: 'c-tm-5', data: '2026-07-26', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
        { id: 'c-tm-6', data: '2026-09-12', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
        { id: 'c-tm-7', data: '2026-11-11', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
        { id: 'c-tm-8', data: '2026-11-29', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
      ],
    },
    {
      nomes: ['Paulo Henrique'],
      dayOffData: '02/ago',
      dayOffStatus: 'utilizado',
      dayOffDataUso: '2026-08-02',
      atuacoes: {
        [f('2026-04-03')]: tComp,
        [f('2026-04-21')]: tComp,
        [f('2026-05-01')]: folga,
        [f('2026-06-04')]: tComp,
        [f('2026-07-09')]: tComp,
        [f('2026-09-07')]: tComp,
        [f('2026-10-12')]: folga,
      },
      compensacoes: [
        { id: 'c-ph-1', data: '2026-04-15', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
        { id: 'c-ph-2', data: '2026-05-03', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
        { id: 'c-ph-3', data: '2026-05-09', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
        { id: 'c-ph-4', data: '2026-06-13', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
        { id: 'c-ph-5', data: '2026-08-02', minutos: 480, tipo: 'dayoff', status: 'realizado', obs: 'Day Off' },
        { id: 'c-ph-6', data: '2026-08-08', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
        { id: 'c-ph-7', data: '2026-09-06', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
      ],
    },
    {
      nomes: ['Marcelo Manzano'],
      dayOffData: '08/abr',
      dayOffStatus: 'utilizado',
      dayOffDataUso: '2026-04-22',
      atuacoes: {
        [f('2026-01-01')]: tComp,
        [f('2026-04-03')]: tComp,
        [f('2026-04-21')]: tComp,
        [f('2026-05-01')]: tComp,
        [f('2026-07-09')]: tComp,
        [f('2026-09-07')]: tComp,
        [f('2026-10-12')]: tComp,
        [f('2026-11-15')]: tPend,
      },
      compensacoes: [
        { id: 'c-mm-1', data: '2026-03-05', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
        { id: 'c-mm-2', data: '2026-04-16', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
        { id: 'c-mm-3', data: '2026-04-22', minutos: 480, tipo: 'dayoff', status: 'realizado', obs: 'Day Off' },
        { id: 'c-mm-4', data: '2026-05-10', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
        { id: 'c-mm-5', data: '2026-05-16', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
        { id: 'c-mm-6', data: '2026-08-26', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
        { id: 'c-mm-7', data: '2026-09-13', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
        { id: 'c-mm-8', data: '2026-11-06', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
        { id: 'c-mm-9', data: '2026-12-06', minutos: 480, tipo: 'banco', status: 'programado', obs: 'Ref. 15/11' },
      ],
    },
    {
      nomes: ['Joice T Silva', 'Joice Teixeira'],
      dayOffData: '27/abr',
      dayOffStatus: 'utilizado',
      dayOffDataUso: '2026-04-29',
      atuacoes: {
        [f('2026-04-03')]: tComp,
        [f('2026-04-21')]: tComp,
        [f('2026-05-01')]: folga,
        [f('2026-06-04')]: tComp,
        [f('2026-07-09')]: folga,
        [f('2026-09-07')]: folga,
        [f('2026-10-12')]: folga,
        [f('2026-11-02')]: tPend,
        [f('2026-11-15')]: tPend,
        [f('2026-11-20')]: tPend,
      },
      compensacoes: [
        { id: 'c-js-1', data: '2026-04-05', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
        { id: 'c-js-2', data: '2026-04-23', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
        { id: 'c-js-3', data: '2026-04-29', minutos: 480, tipo: 'dayoff', status: 'realizado', obs: 'Day Off' },
        { id: 'c-js-4', data: '2026-06-25', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
        { id: 'c-js-5', data: '2026-12-03', minutos: 480, tipo: 'banco', status: 'programado', obs: '' },
        { id: 'c-js-6', data: '2026-12-07', minutos: 480, tipo: 'banco', status: 'programado', obs: '' },
        { id: 'c-js-7', data: '2026-12-13', minutos: 480, tipo: 'banco', status: 'programado', obs: '' },
      ],
    },
    {
      nomes: ['Caique Virginio'],
      dayOffData: '14/mai',
      dayOffStatus: 'pendente',
      atuacoes: {
        [f('2026-10-12')]: tComp,
        [f('2026-11-02')]: tComp,
        [f('2026-11-15')]: tComp,
        [f('2026-11-20')]: tPend,
      },
      compensacoes: [
        { id: 'c-cv-1', data: '2026-10-11', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
        { id: 'c-cv-2', data: '2026-11-01', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
        { id: 'c-cv-3', data: '2026-11-21', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
        { id: 'c-cv-4', data: '2026-11-28', minutos: 480, tipo: 'banco', status: 'programado', obs: '' },
      ],
    },
    {
      nomes: ['Elizabeth Sproccatti'],
      dayOffData: '16/ago',
      dayOffStatus: 'pendente',
      atuacoes: {
        [f('2026-09-07')]: tComp,
        [f('2026-10-12')]: tComp,
        [f('2026-11-02')]: tComp,
      },
      compensacoes: [
        { id: 'c-es-1', data: '2026-07-31', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
        { id: 'c-es-2', data: '2026-09-19', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
        { id: 'c-es-3', data: '2026-10-08', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
      ],
    },
    {
      nomes: ['Renan Clemente'],
      dayOffData: '14/nov',
      dayOffStatus: 'pendente',
      atuacoes: {
        [f('2026-01-25')]: tComp,
        [f('2026-04-03')]: tComp,
        [f('2026-04-21')]: tComp,
        [f('2026-05-01')]: tComp,
        [f('2026-07-09')]: tComp,
        [f('2026-09-07')]: tComp,
        [f('2026-10-12')]: tComp,
      },
      compensacoes: [
        { id: 'c-rc-1', data: '2026-01-31', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
        { id: 'c-rc-2', data: '2026-04-10', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
        { id: 'c-rc-3', data: '2026-05-04', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
        { id: 'c-rc-4', data: '2026-05-31', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
        { id: 'c-rc-5', data: '2026-07-13', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
        { id: 'c-rc-6', data: '2026-09-12', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
        { id: 'c-rc-7', data: '2026-10-25', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
      ],
    },
    {
      nomes: ['Vitor Soares'],
      dayOffData: '15/out',
      dayOffStatus: 'utilizado',
      dayOffDataUso: '2026-10-15',
      atuacoes: {
        [f('2026-04-03')]: tComp,
        [f('2026-04-21')]: tComp,
        [f('2026-05-01')]: folga,
        [f('2026-06-04')]: tComp,
        [f('2026-07-09')]: folga,
        [f('2026-09-07')]: folga,
        [f('2026-10-12')]: tComp,
        [f('2026-11-02')]: tComp,
        [f('2026-11-20')]: tPend,
      },
      compensacoes: [
        { id: 'c-vs-1', data: '2026-05-27', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
        { id: 'c-vs-2', data: '2026-06-08', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
        { id: 'c-vs-3', data: '2026-10-15', minutos: 480, tipo: 'dayoff', status: 'realizado', obs: 'Day Off' },
        { id: 'c-vs-4', data: '2026-10-19', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
        { id: 'c-vs-5', data: '2026-11-18', minutos: 480, tipo: 'banco', status: 'realizado', obs: '' },
        { id: 'c-vs-6', data: '2026-12-06', minutos: 480, tipo: 'banco', status: 'programado', obs: 'Ref. 20/11' },
      ],
    },
  ];

  const registrosMapeados = [];
  planilha.forEach((item) => {
    const analistaId = encontrarId(item.nomes);
    if (analistaId) {
      const { nomes, ...resto } = item;
      registrosMapeados.push({
        analistaId,
        saldoAnteriorMinutos: 0,
        ...resto,
      });
    }
  });

  return registrosMapeados;
}

export default function TimeBankModal({
  equipe,
  feriadosBanco,
  registrosBancoHoras,
  bancoHorasVisivel,
  podeEditar,
  onClose,
  onToggleVisibilidade,
  onSaveFeriado,
  onDeleteFeriado,
  onSaveRegistro,
  onImportar2026,
}) {
  const [anoSelecionado, setAnoSelecionado] = useState(2026);
  const [abaAtiva, setAbaAtiva] = useState('resumo');
  const [filtroTurno, setFiltroTurno] = useState('todos');
  const [busca, setBusca] = useState('');
  const [autoAjudaAberta, setAutoAjudaAberta] = useState(false);

  // Modal de edição individual do colaborador
  const [analistaEditando, setAnalistaEditando] = useState(null);
  const [formDayOffData, setFormDayOffData] = useState('');
  const [formDayOffStatus, setFormDayOffStatus] = useState('pendente');
  const [formDayOffDataUso, setFormDayOffDataUso] = useState('');
  const [formSaldoAnterior, setFormSaldoAnterior] = useState('00:00');
  const [formAtuacoes, setFormAtuacoes] = useState({});
  const [formCompensacoes, setFormCompensacoes] = useState([]);
  const [novaCompData, setNovaCompData] = useState('');
  const [novaCompHoras, setNovaCompHoras] = useState('08:00');
  const [novaCompTipo, setNovaCompTipo] = useState('banco');
  const [novaCompStatus, setNovaCompStatus] = useState('programado');
  const [novaCompObs, setNovaCompObs] = useState('');
  const [espelharNaEscala, setEspelharNaEscala] = useState(true);
  const [datasParaEspelhar, setDatasParaEspelhar] = useState([]);

  // Modal de gerenciamento de feriados do ano
  const [gerenciarFeriadosAberto, setGerenciarFeriadosAberto] = useState(false);
  const [novoFeriadoData, setNovoFeriadoData] = useState('');
  const [novoFeriadoDesc, setNovoFeriadoDesc] = useState('');
  const [salvando, setSalvando] = useState(false);

  const feriadosDoAno = useMemo(
    () =>
      feriadosBanco
        .filter((f) => Number(f.ano) === anoSelecionado || String(f.data || '').startsWith(`${anoSelecionado}-`))
        .sort((a, b) => a.data.localeCompare(b.data)),
    [feriadosBanco, anoSelecionado]
  );

  const linhasEquipe = useMemo(() => {
    const termo = busca.trim().toLowerCase();

    return equipe
      .filter((a) => {
        const matchTurno = filtroTurno === 'todos' || a.turno === filtroTurno;
        const matchBusca = !termo || a.nome.toLowerCase().includes(termo);
        return matchTurno && matchBusca;
      })
      .map((analista) => {
        const reg = registrosBancoHoras[`${analista.id}_${anoSelecionado}`] || {
          dayOffData: '',
          dayOffStatus: 'pendente',
          dayOffDataUso: '',
          saldoAnteriorMinutos: 0,
          atuacoes: {},
          compensacoes: [],
        };

        const atuacoes = reg.atuacoes || {};
        const compensacoes = Array.isArray(reg.compensacoes) ? reg.compensacoes : [];

        let minutosFeriadosTrabalhados = 0;
        let qtdFeriadosTrabalhados = 0;
        let qtdFeriadosPendentes = 0;

        feriadosDoAno.forEach((f) => {
          const item = atuacoes[f.id];
          if (item?.tipo === 'trabalhado') {
            const min = Number(item.minutos) || 480;
            minutosFeriadosTrabalhados += min;
            qtdFeriadosTrabalhados++;
            if (!item.compensado) qtdFeriadosPendentes++;
          }
        });

        let minutosCompensadosRealizados = 0;
        let minutosCompensadosProgramados = 0;

        compensacoes.forEach((c) => {
          if (c.tipo === 'dayoff') return;
          const min = Number(c.minutos) || 480;
          if (c.status === 'programado') {
            minutosCompensadosProgramados += min;
          } else {
            minutosCompensadosRealizados += min;
          }
        });

        const saldoAnterior = Number(reg.saldoAnteriorMinutos) || 0;
        const saldoAtualMinutos = saldoAnterior + minutosFeriadosTrabalhados - minutosCompensadosRealizados;
        const saldoLivreMinutos = saldoAtualMinutos - minutosCompensadosProgramados;
        const turnoObj = TURNOS.find((t) => t.id === analista.turno);

        return {
          analista,
          turnoLabel: turnoObj?.label || analista.turno,
          reg,
          atuacoes,
          compensacoes: [...compensacoes].sort((a, b) => a.data.localeCompare(b.data)),
          qtdFeriadosTrabalhados,
          qtdFeriadosPendentes,
          minutosFeriadosTrabalhados,
          minutosCompensadosRealizados,
          minutosCompensadosProgramados,
          saldoAtualMinutos,
          saldoLivreMinutos,
        };
      });
  }, [equipe, registrosBancoHoras, anoSelecionado, feriadosDoAno, filtroTurno, busca]);

  const kpis = useMemo(() => {
    let totalCreditosMin = 0;
    let totalCompensadosMin = 0;
    let totalSaldoPendenteMin = 0;
    let dayOffPendentes = 0;
    let dayOffConcluidos = 0;

    linhasEquipe.forEach((l) => {
      totalCreditosMin += l.minutosFeriadosTrabalhados;
      totalCompensadosMin += l.minutosCompensadosRealizados;
      if (l.saldoAtualMinutos > 0) totalSaldoPendenteMin += l.saldoAtualMinutos;
      if (l.reg.dayOffStatus === 'utilizado') dayOffConcluidos++;
      else dayOffPendentes++;
    });

    return {
      totalCreditosMin,
      totalCompensadosMin,
      totalSaldoPendenteMin,
      dayOffPendentes,
      dayOffConcluidos,
    };
  }, [linhasEquipe]);

  const abrirEditorColaborador = (linha) => {
    if (!podeEditar) return;
    setAnalistaEditando(linha.analista);
    setFormDayOffData(linha.reg.dayOffData || '');
    setFormDayOffStatus(linha.reg.dayOffStatus || 'pendente');
    setFormDayOffDataUso(linha.reg.dayOffDataUso || '');
    setFormSaldoAnterior(formatarMinutosHHMM(linha.reg.saldoAnteriorMinutos || 0));
    setFormAtuacoes(JSON.parse(JSON.stringify(linha.atuacoes || {})));
    setFormCompensacoes(JSON.parse(JSON.stringify(linha.compensacoes || [])));
    setNovaCompData('');
    setNovaCompHoras('08:00');
    setNovaCompTipo('banco');
    setNovaCompStatus('programado');
    setNovaCompObs('');
    setEspelharNaEscala(true);
    setDatasParaEspelhar([]);
  };

  const converterHHMMParaMinutos = (str) => {
    const match = String(str || '').trim().match(/^(-?)(\d{1,3}):(\d{2})$/);
    if (!match) return 0;
    const sinal = match[1] === '-' ? -1 : 1;
    return sinal * (Number(match[2]) * 60 + Number(match[3]));
  };

  const adicionarCompensacaoNoForm = () => {
    if (!novaCompData) return;
    const minutos = converterHHMMParaMinutos(novaCompHoras) || 480;
    const novoItem = {
      id: `comp-${Date.now()}`,
      data: novaCompData,
      minutos,
      tipo: novaCompTipo,
      status: novaCompStatus,
      obs: novaCompObs.trim(),
    };
    setFormCompensacoes((prev) => [...prev, novoItem]);
    if (novaCompTipo === 'dayoff') {
      setFormDayOffStatus(novaCompStatus === 'realizado' ? 'utilizado' : 'agendado');
      setFormDayOffDataUso(novaCompData);
    }
    if (espelharNaEscala) {
      setDatasParaEspelhar((prev) => Array.from(new Set([...prev, novaCompData])));
    }
    setNovaCompData('');
    setNovaCompObs('');
  };

  const handleSalvarEditorColaborador = async (e) => {
    e.preventDefault();
    if (!analistaEditando || !podeEditar) return;
    setSalvando(true);
    try {
      await onSaveRegistro(
        analistaEditando.id,
        anoSelecionado,
        {
          dayOffData: formDayOffData,
          dayOffStatus: formDayOffStatus,
          dayOffDataUso: formDayOffDataUso,
          saldoAnteriorMinutos: converterHHMMParaMinutos(formSaldoAnterior),
          atuacoes: formAtuacoes,
          compensacoes: formCompensacoes,
        },
        datasParaEspelhar
      );
      setAnalistaEditando(null);
    } finally {
      setSalvando(false);
    }
  };

  const handleAdicionarFeriado = async (e) => {
    e.preventDefault();
    if (!novoFeriadoData || !podeEditar) return;
    setSalvando(true);
    try {
      await onSaveFeriado({
        data: novoFeriadoData,
        descricao: novoFeriadoDesc.trim() || 'Feriado',
      });
      setNovoFeriadoData('');
      setNovoFeriadoDesc('');
    } finally {
      setSalvando(false);
    }
  };

  const handleImportarPlanilha2026 = async () => {
    if (!podeEditar) return;
    const registros = construirImportacaoPlanilha2026(equipe);
    if (
      !confirm(
        `Importar os 13 feriados de 2026, Day Offs e registros de banco de horas para ${registros.length} colaboradores da equipe?`
      )
    ) {
      return;
    }
    setSalvando(true);
    try {
      await onImportar2026(FERIADOS_PADRAO_2026, registros);
      alert('Dados do Banco de Horas 2026 importados com sucesso!');
    } finally {
      setSalvando(false);
    }
  };

  const exportarCSVBanco = () => {
    const cabecalho = [
      '"Colaborador"',
      '"Turno"',
      '"Day_Off_Ref"',
      '"Day_Off_Status"',
      '"Feriados_Trabalhados"',
      '"Horas_Creditadas"',
      '"Horas_Compensadas"',
      '"Saldo_Atual"',
      '"Datas_Compensacao"',
    ];
    const linhas = linhasEquipe.map((l) => [
      sanitizarCelulaCSV(l.analista.nome),
      sanitizarCelulaCSV(l.turnoLabel),
      sanitizarCelulaCSV(l.reg.dayOffData || '-'),
      sanitizarCelulaCSV(l.reg.dayOffStatus || 'pendente'),
      `"${l.qtdFeriadosTrabalhados}"`,
      `"${formatarMinutosHHMM(l.minutosFeriadosTrabalhados)}"`,
      `"${formatarMinutosHHMM(l.minutosCompensadosRealizados)}"`,
      `"${formatarMinutosHHMM(l.saldoAtualMinutos)}"`,
      sanitizarCelulaCSV(
        l.compensacoes.map((c) => `${formatDateBR(c.data)} (${c.status})`).join(' | ')
      ),
    ]);
    const csv = [cabecalho, ...linhas].map((row) => row.join(';')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `banco-horas-noc-${anoSelecionado}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
      <div className="bg-[#0b1736] border border-blue-800/80 rounded-2xl w-full max-w-7xl max-h-[94vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Cabeçalho Principal */}
        <div className="px-4 sm:px-6 py-4 bg-[#071128] border-b border-blue-900/70 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5 text-cyan-300" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-white">
                  Controle de Banco de Horas & Day Off
                </h2>
                <span
                  className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                    podeEditar
                      ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/40'
                      : 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40'
                  }`}
                >
                  {podeEditar ? 'Modo Gestão (Edição Total)' : 'Visão Equipe (Somente Leitura)'}
                </span>
              </div>
              <p className="text-xs text-blue-200/70">
                Atuação em feriados, compensações programadas e saldo individual por colaborador
              </p>
            </div>
          </div>

          {/* Controles do Topo */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Botão Autoajuda */}
            <button
              type="button"
              onClick={() => setAutoAjudaAberta((v) => !v)}
              className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl border transition ${
                autoAjudaAberta
                  ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                  : 'bg-cyan-500/15 hover:bg-cyan-500/25 border-cyan-400/50 text-cyan-200'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" /> Autoajuda
            </button>

            {/* Seletor de Ano */}
            <select
              value={anoSelecionado}
              onChange={(e) => setAnoSelecionado(Number(e.target.value))}
              className="bg-[#060d1f] border border-blue-800 rounded-xl px-3 py-2 text-xs font-bold text-white"
            >
              {[2025, 2026, 2027, 2028].map((ano) => (
                <option key={ano} value={ano}>
                  Ano {ano}
                </option>
              ))}
            </select>

            {/* Interruptor de Visibilidade para Equipe (Somente Gestor) */}
            {podeEditar && (
              <button
                type="button"
                onClick={() => onToggleVisibilidade(!bancoHorasVisivel)}
                title="Controla se os analistas podem visualizar o painel de Banco de Horas"
                className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl border transition ${
                  bancoHorasVisivel
                    ? 'bg-emerald-600/25 border-emerald-400/60 text-emerald-200 hover:bg-emerald-600/35'
                    : 'bg-amber-600/20 border-amber-400/50 text-amber-200 hover:bg-amber-600/30'
                }`}
              >
                {bancoHorasVisivel ? (
                  <>
                    <Eye className="w-3.5 h-3.5 text-emerald-300" /> Liberado p/ Equipe
                  </>
                ) : (
                  <>
                    <EyeOff className="w-3.5 h-3.5 text-amber-300" /> Oculto p/ Equipe
                  </>
                )}
              </button>
            )}

            {podeEditar && (
              <button
                type="button"
                onClick={() => setGerenciarFeriadosAberto((v) => !v)}
                className="flex items-center gap-1.5 bg-[#0f2046] hover:bg-blue-900/70 border border-blue-800 text-blue-100 text-xs font-medium px-3 py-2 rounded-xl"
              >
                <Calendar className="w-3.5 h-3.5 text-cyan-400" /> Feriados ({feriadosDoAno.length})
              </button>
            )}

            {podeEditar && anoSelecionado === 2026 && feriadosDoAno.length === 0 && (
              <button
                type="button"
                disabled={salvando}
                onClick={handleImportarPlanilha2026}
                className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-3 py-2 rounded-xl"
              >
                <Upload className="w-3.5 h-3.5" /> Importar Planilha 2026
              </button>
            )}

            <button
              type="button"
              onClick={exportarCSVBanco}
              className="flex items-center gap-1.5 bg-[#0f2046] hover:bg-blue-900/70 border border-blue-800 text-blue-100 text-xs font-medium px-3 py-2 rounded-xl"
            >
              <Download className="w-3.5 h-3.5" /> CSV
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-2 bg-[#060d1f] hover:bg-rose-950/60 text-blue-300 hover:text-rose-300 rounded-xl border border-blue-900/70"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* PAINEL DE AUTOAJUDA & GUIA DE PREENCHIMENTO */}
        {autoAjudaAberta && (
          <div className="px-4 sm:px-6 py-4 bg-[#060d1f] border-b border-cyan-500/40 max-h-[55vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-cyan-300 font-bold text-xs uppercase tracking-wider">
                <Info className="w-4 h-4" />
                <span>Guia Completo: Como funciona cada painel e como preencher</span>
              </div>
              <button
                type="button"
                onClick={() => setAutoAjudaAberta(false)}
                className="text-xs text-blue-300/75 hover:text-white underline"
              >
                Fechar guia
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 text-xs">
              {/* Coluna 1: Painéis de Resumo (KPIs) */}
              <div className="bg-[#0b1736] border border-blue-900/70 rounded-xl p-3.5 space-y-2">
                <h4 className="font-bold text-cyan-300 text-xs uppercase">1. Indicadores do Topo (KPIs)</h4>
                <ul className="space-y-1.5 text-[11px] text-blue-100/90">
                  <li>
                    <strong className="text-cyan-300">Créditos em Feriados:</strong> soma todas as horas lançadas como <em>Trabalhado</em> nos feriados do ano selecionado.
                  </li>
                  <li>
                    <strong className="text-emerald-300">Horas Compensadas:</strong> soma apenas as compensações com situação <em>Realizado (Baixado)</em>. Datas programadas ainda não abatem este total.
                  </li>
                  <li>
                    <strong className="text-amber-300">Saldo a Compensar:</strong> diferença líquida (Saldo Anterior + Créditos - Compensações Realizadas) dos colaboradores com saldo positivo.
                  </li>
                  <li>
                    <strong className="text-white">Controle de Day Off:</strong> quantos colaboradores já usufruíram do Day Off anual (ex.: 6/13) versus quantos ainda estão pendentes.
                  </li>
                </ul>
              </div>

              {/* Coluna 2: As 3 Abas de Visualização */}
              <div className="bg-[#0b1736] border border-blue-900/70 rounded-xl p-3.5 space-y-2">
                <h4 className="font-bold text-cyan-300 text-xs uppercase">2. Como usar as 3 Abas</h4>
                <ul className="space-y-1.5 text-[11px] text-blue-100/90">
                  <li>
                    <strong className="text-white">Saldos & Day Off:</strong> visão consolidada por analista com o status do Day Off, total creditado, compensado, programado e o saldo atual (positivo em âmbar, zerado em verde, negativo em vermelho).
                  </li>
                  <li>
                    <strong className="text-white">Matriz de Feriados:</strong> tabela cruzando toda a equipe pelos feriados do ano. Azul = 08:00 compensado; Âmbar = 08:00 pendente; ponto vermelho = observação cadastrada.
                  </li>
                  <li>
                    <strong className="text-white">Programação de Compensações:</strong> linha do tempo com todas as datas de folga compensatória e Day Off de cada colaborador.
                  </li>
                </ul>
              </div>

              {/* Coluna 3: Passo a Passo de Preenchimento */}
              <div className="bg-[#0b1736] border border-blue-900/70 rounded-xl p-3.5 space-y-2">
                <h4 className="font-bold text-emerald-300 text-xs uppercase">3. Passo a Passo: Como Preencher</h4>
                <ol className="space-y-1.5 text-[11px] text-blue-100/90 list-decimal list-inside">
                  <li>
                    <strong>Cadastrar Feriados:</strong> clique no botão <em>Feriados</em> no topo para incluir novos feriados nacionais, estaduais ou municipais.
                  </li>
                  <li>
                    <strong>Abrir Edição do Analista:</strong> clique em <em>Ajustar</em> na linha do colaborador (ou clique direto na linha dele na Matriz de Feriados).
                  </li>
                  <li>
                    <strong>Lançar Feriados Trabalhados:</strong> em <em>Atuação nos Feriados</em>, mude o status para <em>Trabalhado (Crédito)</em>, escolha a carga (ex.: 08:00) e marque se já foi compensado.
                  </li>
                  <li>
                    <strong>Programar ou Baixar Folga:</strong> em <em>Datas de Compensação</em>, escolha a data, carga, tipo (<em>Banco de Horas</em> ou <em>Day Off</em>) e situação (<em>Programado</em> ou <em>Realizado</em>). Mantenha marcada a opção de espelhar na Escala 4×2.
                  </li>
                  <li>
                    <strong>Liberar para Equipe:</strong> quando finalizar os ajustes, clique em <em>Oculto p/ Equipe</em> no topo para alternar para <em>Liberado p/ Equipe</em>.
                  </li>
                </ol>
              </div>
            </div>
          </div>
        )}

        {/* Painel Retrátil para Gerenciar Feriados do Ano */}
        {podeEditar && gerenciarFeriadosAberto && (
          <div className="px-4 sm:px-6 py-3.5 bg-[#060d1f] border-b border-blue-900/70 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                Feriados Cadastrados em {anoSelecionado}
              </span>
              <form onSubmit={handleAdicionarFeriado} className="flex flex-wrap items-center gap-2">
                <input
                  type="date"
                  required
                  value={novoFeriadoData}
                  onChange={(e) => setNovoFeriadoData(e.target.value)}
                  className="bg-[#0b1736] border border-blue-800 rounded-lg px-2.5 py-1.5 text-xs text-white"
                />
                <input
                  type="text"
                  required
                  placeholder="Descrição (ex: Corpus Christi)"
                  value={novoFeriadoDesc}
                  onChange={(e) => setNovoFeriadoDesc(e.target.value)}
                  className="bg-[#0b1736] border border-blue-800 rounded-lg px-2.5 py-1.5 text-xs text-white min-w-[200px]"
                />
                <button
                  type="submit"
                  disabled={salvando}
                  className="flex items-center gap-1 bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium px-3 py-1.5 rounded-lg"
                >
                  <Plus className="w-3.5 h-3.5" /> Adicionar Feriado
                </button>
              </form>
            </div>

            {feriadosDoAno.length === 0 ? (
              <p className="text-xs text-blue-200/60 italic">
                Nenhum feriado cadastrado para {anoSelecionado}. Adicione acima ou clique em &ldquo;Importar Planilha 2026&rdquo;.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                {feriadosDoAno.map((f) => (
                  <span
                    key={f.id}
                    className="inline-flex items-center gap-2 bg-[#0b1736] border border-blue-800/80 rounded-lg px-2.5 py-1 text-[11px] text-blue-100"
                  >
                    <strong className="text-cyan-300">{formatDateShortBR(f.data)}</strong>
                    <span className="text-blue-300/70">({obterDiaSemanaLabel(f.data).slice(0, 3)})</span>
                    <span>{f.descricao}</span>
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm(`Remover o feriado ${formatDateBR(f.data)} (${f.descricao})?`)) {
                          onDeleteFeriado(f.id);
                        }
                      }}
                      className="text-blue-400/70 hover:text-rose-400"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* KPIs do Banco de Horas com botões ? individuais */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 p-4 sm:px-6 bg-[#08132e] border-b border-blue-900/60">
          <div className="bg-[#0b1736] border border-blue-900/60 rounded-xl p-3">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-blue-300/70">
                Créditos em Feriados
              </span>
              <HelpTip
                title="Créditos em Feriados"
                text="Soma total das horas acumuladas por toda a equipe ao trabalhar em dias de feriado no ano selecionado. Cada feriado marcado como Trabalhado adiciona sua carga horária (ex.: 08:00) aqui."
              />
            </div>
            <div className="text-lg sm:text-xl font-bold text-cyan-300 mt-0.5">
              {formatarMinutosHHMM(kpis.totalCreditosMin)}h
            </div>
            <span className="text-[10px] text-blue-200/65">Total acumulado em {anoSelecionado}</span>
          </div>

          <div className="bg-[#0b1736] border border-blue-900/60 rounded-xl p-3">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-blue-300/70">
                Horas Compensadas
              </span>
              <HelpTip
                title="Horas Compensadas"
                text="Total de horas já efetivamente folgadas (situação Realizado/Baixado). Compensações com status Programado ainda não são abatidas até que a data ocorra."
              />
            </div>
            <div className="text-lg sm:text-xl font-bold text-emerald-400 mt-0.5">
              {formatarMinutosHHMM(kpis.totalCompensadosMin)}h
            </div>
            <span className="text-[10px] text-blue-200/65">Folgas já baixadas</span>
          </div>

          <div className="bg-[#0b1736] border border-blue-900/60 rounded-xl p-3">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-blue-300/70">
                Saldo a Compensar
              </span>
              <HelpTip
                title="Saldo a Compensar"
                text="Horas positivas que a equipe ainda tem direito a folgar (Saldo Anterior + Créditos em Feriados menos Horas Compensadas Realizadas). Mostra também o equivalente em turnos de 8 horas."
              />
            </div>
            <div className="text-lg sm:text-xl font-bold text-amber-300 mt-0.5">
              {formatarMinutosHHMM(kpis.totalSaldoPendenteMin)}h
            </div>
            <span className="text-[10px] text-blue-200/65">
              ~{Math.round(kpis.totalSaldoPendenteMin / 480)} turnos de 8h pendentes
            </span>
          </div>

          <div className="bg-[#0b1736] border border-blue-900/60 rounded-xl p-3">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-blue-300/70">
                Controle de Day Off
              </span>
              <HelpTip
                title="Controle de Day Off Anual"
                text="Acompanha a folga anual de aniversário de cada colaborador. O usufruto do Day Off não desconta horas do banco de feriados."
              />
            </div>
            <div className="text-lg sm:text-xl font-bold text-white mt-0.5">
              {kpis.dayOffConcluidos}/{linhasEquipe.length}
            </div>
            <span className="text-[10px] text-emerald-300/80">
              {kpis.dayOffPendentes} pendentes de usufruto
            </span>
          </div>
        </div>

        {/* Barra de Abas (com ? explicativo em cada aba) e Filtros */}
        <div className="px-4 sm:px-6 py-3 bg-[#0b1736] border-b border-blue-900/60 flex flex-wrap items-center justify-between gap-3">
          {/* Abas */}
          <div className="flex flex-wrap items-center gap-1.5 bg-[#060d1f] p-1 rounded-xl border border-blue-900/60 text-xs">
            <div className="inline-flex items-center">
              <button
                type="button"
                onClick={() => setAbaAtiva('resumo')}
                className={`px-3 py-1.5 rounded-lg font-medium transition ${
                  abaAtiva === 'resumo' ? 'bg-blue-600 text-white' : 'text-blue-200/75 hover:text-white'
                }`}
              >
                Saldos & Day Off
              </button>
              <HelpTip
                title="Aba: Saldos & Day Off"
                text="Mostra o resumo financeiro/horário de cada colaborador: data e status do Day Off, total de feriados trabalhados, horas creditadas, horas já compensadas, horas programadas e o saldo líquido atual."
              />
            </div>

            <div className="inline-flex items-center">
              <button
                type="button"
                onClick={() => setAbaAtiva('feriados')}
                className={`px-3 py-1.5 rounded-lg font-medium transition ${
                  abaAtiva === 'feriados' ? 'bg-blue-600 text-white' : 'text-blue-200/75 hover:text-white'
                }`}
              >
                Matriz de Feriados
              </button>
              <HelpTip
                title="Aba: Matriz de Feriados"
                text="Grade anual cruzando cada analista com todos os feriados cadastrados. Células azuis indicam feriado trabalhado já compensado; células âmbar indicam horas pendentes de folga. Clique na linha para editar."
              />
            </div>

            <div className="inline-flex items-center">
              <button
                type="button"
                onClick={() => setAbaAtiva('compensacoes')}
                className={`px-3 py-1.5 rounded-lg font-medium transition ${
                  abaAtiva === 'compensacoes' ? 'bg-blue-600 text-white' : 'text-blue-200/75 hover:text-white'
                }`}
              >
                Programação de Compensações
              </button>
              <HelpTip
                title="Aba: Programação de Compensações"
                text="Exibe todas as datas em que cada colaborador tirou ou vai tirar folga compensatória de banco de horas ou Day Off anual, diferenciando datas realizadas das programadas."
              />
            </div>
          </div>

          {/* Filtro por Turno e Busca */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filtroTurno}
              onChange={(e) => setFiltroTurno(e.target.value)}
              className="bg-[#060d1f] border border-blue-800/80 rounded-xl px-3 py-1.5 text-xs text-white"
            >
              <option value="todos">Todos os Turnos</option>
              {TURNOS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-blue-300/70 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar colaborador..."
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                className="bg-[#060d1f] border border-blue-800/80 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-blue-300/50"
              />
            </div>
          </div>
        </div>

        {/* Conteúdo das Abas */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1">
          {/* ABA 1: SALDOS & DAY OFF */}
          {abaAtiva === 'resumo' && (
            <div className="overflow-x-auto rounded-xl border border-blue-900/60">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-[#071128] border-b border-blue-900/60 text-blue-300/80 text-[11px] uppercase">
                    <th className="px-3 py-3 text-left">Colaborador</th>
                    <th className="px-3 py-3 text-center">Day Off Anual</th>
                    <th className="px-3 py-3 text-center">Feriados Trab.</th>
                    <th className="px-3 py-3 text-center">Creditado</th>
                    <th className="px-3 py-3 text-center">Compensado</th>
                    <th className="px-3 py-3 text-center">Programado</th>
                    <th className="px-3 py-3 text-center">Saldo Atual</th>
                    {podeEditar && <th className="px-3 py-3 text-right">Ações</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-blue-900/40 bg-[#08132e]">
                  {linhasEquipe.map((l) => {
                    const saldoPositivo = l.saldoAtualMinutos > 0;
                    const saldoNegativo = l.saldoAtualMinutos < 0;

                    return (
                      <tr key={l.analista.id} className="hover:bg-[#0d1d42]/80 transition">
                        <td className="px-3 py-2.5">
                          <div className="font-bold text-white">{l.analista.nome}</div>
                          <div className="text-[10px] text-blue-300/70">
                            {l.turnoLabel} • {l.analista.cargo || 'Analista NOC'}
                          </div>
                        </td>

                        <td className="px-3 py-2.5 text-center">
                          <div className="inline-flex flex-col items-center">
                            <span className="font-semibold text-white flex items-center gap-1">
                              <Gift className="w-3 h-3 text-emerald-400" />
                              {l.reg.dayOffData || 'Não definido'}
                            </span>
                            <span
                              className={`text-[10px] px-2 py-0.2 rounded-full mt-0.5 font-medium ${
                                l.reg.dayOffStatus === 'utilizado'
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                  : l.reg.dayOffStatus === 'agendado'
                                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                                  : 'bg-slate-800 text-blue-200/70'
                              }`}
                            >
                              {l.reg.dayOffStatus === 'utilizado'
                                ? `Utilizado ${l.reg.dayOffDataUso ? formatDateShortBR(l.reg.dayOffDataUso) : ''}`
                                : l.reg.dayOffStatus === 'agendado'
                                ? `Agendado ${l.reg.dayOffDataUso ? formatDateShortBR(l.reg.dayOffDataUso) : ''}`
                                : 'Pendente'}
                            </span>
                          </div>
                        </td>

                        <td className="px-3 py-2.5 text-center font-semibold text-white">
                          {l.qtdFeriadosTrabalhados}{' '}
                          {l.qtdFeriadosPendentes > 0 && (
                            <span className="text-[10px] text-amber-300 block">
                              ({l.qtdFeriadosPendentes} p/ baixar)
                            </span>
                          )}
                        </td>

                        <td className="px-3 py-2.5 text-center font-mono text-cyan-300">
                          +{formatarMinutosHHMM(l.minutosFeriadosTrabalhados)}h
                        </td>

                        <td className="px-3 py-2.5 text-center font-mono text-emerald-300">
                          -{formatarMinutosHHMM(l.minutosCompensadosRealizados)}h
                        </td>

                        <td className="px-3 py-2.5 text-center font-mono text-indigo-300">
                          {l.minutosCompensadosProgramados > 0
                            ? `${formatarMinutosHHMM(l.minutosCompensadosProgramados)}h`
                            : '-'}
                        </td>

                        <td className="px-3 py-2.5 text-center">
                          <span
                            className={`inline-block font-mono font-bold px-2.5 py-1 rounded-lg border ${
                              saldoPositivo
                                ? 'bg-amber-500/20 text-amber-300 border-amber-400/50'
                                : saldoNegativo
                                ? 'bg-rose-500/20 text-rose-300 border-rose-400/50'
                                : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                            }`}
                          >
                            {formatarMinutosHHMM(l.saldoAtualMinutos)}h
                          </span>
                        </td>

                        {podeEditar && (
                          <td className="px-3 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => abrirEditorColaborador(l)}
                              className="inline-flex items-center gap-1 bg-blue-600/25 hover:bg-blue-600 border border-blue-500/50 text-cyan-200 hover:text-white text-[11px] font-medium px-2.5 py-1.5 rounded-lg transition"
                            >
                              <Pencil className="w-3 h-3" /> Ajustar
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* ABA 2: MATRIZ DE FERIADOS */}
          {abaAtiva === 'feriados' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3 text-[11px]">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 bg-sky-500/20 border border-sky-400/50 text-sky-200 px-2.5 py-0.5 rounded-md font-semibold">
                    08:00 • Compensado
                  </span>
                  <span className="inline-flex items-center gap-1.5 bg-amber-500/20 border border-amber-400/50 text-amber-200 px-2.5 py-0.5 rounded-md font-semibold">
                    08:00 • Pendente de Compensação
                  </span>
                  <span className="inline-flex items-center gap-1.5 bg-rose-500/15 border border-rose-400/40 text-rose-200 px-2.5 py-0.5 rounded-md">
                    Folga / Férias / Atestado
                  </span>
                </div>
                {podeEditar && (
                  <span className="text-blue-300/75">
                    Clique em qualquer colaborador para editar atuações, comentários e compensações
                  </span>
                )}
              </div>

              {feriadosDoAno.length === 0 ? (
                <div className="text-center py-10 bg-[#08132e] rounded-xl border border-blue-900/60 text-xs text-blue-200/70">
                  Nenhum feriado cadastrado para {anoSelecionado}.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-blue-900/60">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="bg-[#071128] border-b border-blue-900/60">
                        <th className="sticky left-0 z-20 bg-[#071128] px-3 py-2.5 text-left text-[11px] font-bold text-blue-200 min-w-[155px] border-r border-blue-900/60">
                          COLABORADOR
                        </th>
                        <th className="bg-[#071128] px-2.5 py-2.5 text-center text-[11px] font-bold text-emerald-300 min-w-[75px] border-r border-blue-900/60">
                          DAY OFF
                        </th>
                        {feriadosDoAno.map((f) => (
                          <th
                            key={f.id}
                            title={f.descricao}
                            className="px-2 py-2 text-center border-r border-blue-900/50 min-w-[88px]"
                          >
                            <div className="font-bold text-white">{formatDateShortBR(f.data)}</div>
                            <div className="text-[10px] font-normal text-blue-300/70">
                              {obterDiaSemanaLabel(f.data).slice(0, 3)}
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-blue-900/40 bg-[#08132e]">
                      {linhasEquipe.map((l) => (
                        <tr
                          key={l.analista.id}
                          onClick={() => podeEditar && abrirEditorColaborador(l)}
                          className={podeEditar ? 'cursor-pointer hover:bg-[#0d1d42]' : ''}
                        >
                          <td className="sticky left-0 z-10 bg-[#071128] px-3 py-2 font-semibold text-white border-r border-blue-900/60 truncate">
                            {l.analista.nome}
                          </td>
                          <td className="px-2 py-2 text-center bg-emerald-500/10 text-emerald-300 font-semibold border-r border-blue-900/60">
                            {l.reg.dayOffData || '-'}
                          </td>
                          {feriadosDoAno.map((f) => {
                            const item = l.atuacoes[f.id];
                            const tipo = item?.tipo || 'nenhum';
                            const horas = formatarMinutosHHMM(item?.minutos || 480);

                            let conteudo = '-';
                            let estilo = 'text-blue-300/40';

                            if (tipo === 'trabalhado') {
                              conteudo = horas;
                              estilo = item?.compensado
                                ? 'bg-sky-500/25 text-sky-200 border border-sky-400/50 font-bold'
                                : 'bg-amber-500/25 text-amber-200 border border-amber-400/50 font-bold';
                            } else if (tipo === 'folga') {
                              conteudo = 'Folga';
                              estilo = 'bg-rose-500/15 text-rose-200 border border-rose-400/30';
                            } else if (tipo === 'ferias') {
                              conteudo = 'Férias';
                              estilo = 'bg-fuchsia-500/20 text-fuchsia-200 border border-fuchsia-400/40';
                            } else if (tipo === 'atestado') {
                              conteudo = 'Atestado';
                              estilo = 'bg-orange-500/20 text-orange-200 border border-orange-400/40';
                            }

                            return (
                              <td
                                key={f.id}
                                title={item?.obs || f.descricao}
                                className="px-1.5 py-1.5 text-center border-r border-blue-900/40 relative"
                              >
                                <span className={`inline-block w-full py-1 px-1.5 rounded-md text-[11px] relative ${estilo}`}>
                                  {conteudo}
                                  {item?.obs && (
                                    <span
                                      title={item.obs}
                                      className="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-rose-400"
                                    />
                                  )}
                                </span>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}

          {/* ABA 3: PROGRAMAÇÃO DE COMPENSAÇÕES & DAY OFF */}
          {abaAtiva === 'compensacoes' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-[11px] mb-2">
                <span className="inline-flex items-center gap-1.5 bg-sky-500/25 border border-sky-400/50 text-sky-200 px-2.5 py-0.5 rounded-md font-semibold">
                  Compensação Realizada
                </span>
                <span className="inline-flex items-center gap-1.5 bg-emerald-500/25 border border-emerald-400/50 text-emerald-200 px-2.5 py-0.5 rounded-md font-semibold">
                  Day Off Anual
                </span>
                <span className="inline-flex items-center gap-1.5 bg-[#060d1f] border border-blue-700 text-blue-200 px-2.5 py-0.5 rounded-md">
                  Programado (Aguardando data)
                </span>
              </div>

              <div className="divide-y divide-blue-900/50 border border-blue-900/60 rounded-xl overflow-hidden bg-[#08132e]">
                {linhasEquipe.map((l) => (
                  <div
                    key={l.analista.id}
                    className="p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-[#0d1d42]/60"
                  >
                    <div className="min-w-[190px]">
                      <div className="font-bold text-sm text-white">{l.analista.nome}</div>
                      <div className="text-[11px] text-blue-300/75">
                        {l.turnoLabel} • Saldo: <strong>{formatarMinutosHHMM(l.saldoAtualMinutos)}h</strong>
                      </div>
                    </div>

                    <div className="flex-1 flex flex-wrap gap-1.5">
                      {l.compensacoes.length === 0 ? (
                        <span className="text-xs text-blue-300/50 italic">
                          Nenhuma compensação lançada em {anoSelecionado}
                        </span>
                      ) : (
                        l.compensacoes.map((c) => {
                          const isDayOff = c.tipo === 'dayoff';
                          const isProgramado = c.status === 'programado';
                          const badgeClass = isDayOff
                            ? 'bg-emerald-600/30 border-emerald-400/60 text-emerald-200'
                            : isProgramado
                            ? 'bg-[#060d1f] border-cyan-500/50 text-cyan-200'
                            : 'bg-sky-600/25 border-sky-400/50 text-sky-200';

                          return (
                            <span
                              key={c.id}
                              title={c.obs || (isDayOff ? 'Day Off Anual' : 'Compensação Banco de Horas')}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-medium ${badgeClass}`}
                            >
                              <strong>{formatDateBR(c.data)}</strong>
                              <span className="text-[10px] opacity-80">
                                ({isDayOff ? 'Day Off' : isProgramado ? 'Prog.' : `${formatarMinutosHHMM(c.minutos)}h`})
                              </span>
                            </span>
                          );
                        })
                      )}
                    </div>

                    {podeEditar && (
                      <button
                        type="button"
                        onClick={() => abrirEditorColaborador(l)}
                        className="shrink-0 self-start lg:self-center inline-flex items-center gap-1 bg-blue-600/25 hover:bg-blue-600 border border-blue-500/50 text-cyan-200 hover:text-white text-xs px-3 py-1.5 rounded-lg transition"
                      >
                        <CalendarPlus className="w-3.5 h-3.5" /> Lançar / Editar
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* SUB-MODAL DE EDIÇÃO COMPLETA DO COLABORADOR (SOMENTE GESTOR) */}
      {podeEditar && analistaEditando && (
        <div className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
          <form
            onSubmit={handleSalvarEditorColaborador}
            className="bg-[#0b1736] border border-cyan-500/50 rounded-2xl w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 bg-[#071128] border-b border-blue-900/70 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <span>Ajustar Banco de Horas — {analistaEditando.nome} ({anoSelecionado})</span>
                  <HelpTip
                    title="Como preencher este formulário"
                    text="1) Informe a data de referência e status do Day Off anual. 2) Marque cada feriado em que o analista trabalhou e a carga horária. 3) Adicione as datas de compensação abaixo e clique em Salvar Banco de Horas."
                  />
                </h3>
                <p className="text-[11px] text-blue-200/70">
                  Configure Day Off, atuação em feriados e datas de compensação
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAnalistaEditando(null)}
                className="text-blue-300/70 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto flex-1 space-y-5 text-xs">
              {/* Bloco 1: Day Off e Saldo Anterior */}
              <div>
                <div className="flex items-center gap-1.5 mb-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                    1. Day Off Anual & Saldo Anterior
                  </h4>
                  <HelpTip
                    title="Como preencher: Day Off e Saldo Anterior"
                    text="Em Data Ref. Day Off informe o dia/mês de referência (ex: 01/jun). Se houver horas remanescentes do ano anterior, digite no formato HH:MM (ex: 08:00 ou -04:00)."
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 bg-[#060d1f] p-3.5 rounded-xl border border-blue-900/60">
                  <div>
                    <label className="block text-[11px] text-blue-200/80 mb-1">Data Ref. Day Off (Aniv.)</label>
                    <input
                      type="text"
                      placeholder="Ex: 01/jun"
                      value={formDayOffData}
                      onChange={(e) => setFormDayOffData(e.target.value)}
                      className="w-full bg-[#0b1736] border border-blue-800 rounded-lg px-2.5 py-1.5 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-blue-200/80 mb-1">Status Day Off</label>
                    <select
                      value={formDayOffStatus}
                      onChange={(e) => setFormDayOffStatus(e.target.value)}
                      className="w-full bg-[#0b1736] border border-blue-800 rounded-lg px-2.5 py-1.5 text-white"
                    >
                      <option value="pendente">Pendente</option>
                      <option value="agendado">Agendado</option>
                      <option value="utilizado">Utilizado</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-blue-200/80 mb-1">Data de Uso Day Off</label>
                    <input
                      type="date"
                      value={formDayOffDataUso}
                      onChange={(e) => setFormDayOffDataUso(e.target.value)}
                      className="w-full bg-[#0b1736] border border-blue-800 rounded-lg px-2.5 py-1.5 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-blue-200/80 mb-1">Saldo Anterior (HH:MM)</label>
                    <input
                      type="text"
                      placeholder="00:00"
                      value={formSaldoAnterior}
                      onChange={(e) => setFormSaldoAnterior(e.target.value)}
                      className="w-full bg-[#0b1736] border border-blue-800 rounded-lg px-2.5 py-1.5 font-mono text-white"
                    />
                  </div>
                </div>
              </div>

              {/* Bloco 2: Atuação nos Feriados do Ano */}
              <div>
                <div className="flex items-center gap-1.5 mb-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                    2. Atuação nos Feriados ({anoSelecionado})
                  </h4>
                  <HelpTip
                    title="Como preencher: Atuação nos Feriados"
                    text="Selecione Trabalhado (Crédito) nos feriados em que o analista atuou, defina a carga horária (padrão 08:00) e marque Compensado quando a folga correspondente já tiver sido baixada."
                  />
                </div>
                <div className="divide-y divide-blue-900/50 border border-blue-900/60 rounded-xl overflow-hidden bg-[#060d1f]">
                  {feriadosDoAno.map((f) => {
                    const atual = formAtuacoes[f.id] || {
                      tipo: 'nenhum',
                      minutos: 480,
                      compensado: false,
                      obs: '',
                    };

                    const atualizarItem = (patch) => {
                      setFormAtuacoes((prev) => ({
                        ...prev,
                        [f.id]: { ...atual, ...patch },
                      }));
                    };

                    return (
                      <div
                        key={f.id}
                        className="p-2.5 flex flex-wrap items-center justify-between gap-2 hover:bg-[#0b1736]/80"
                      >
                        <div className="min-w-[180px]">
                          <span className="font-bold text-white">{formatDateBR(f.data)}</span>{' '}
                          <span className="text-blue-300/70">({obterDiaSemanaLabel(f.data).slice(0, 3)})</span>
                          <div className="text-[10px] text-blue-300/65">{f.descricao}</div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            value={atual.tipo}
                            onChange={(e) => atualizarItem({ tipo: e.target.value })}
                            className="bg-[#0b1736] border border-blue-800 rounded-lg px-2 py-1 text-white"
                          >
                            <option value="nenhum">- (Não atuou)</option>
                            <option value="trabalhado">Trabalhado (Crédito)</option>
                            <option value="folga">Folga</option>
                            <option value="ferias">Férias</option>
                            <option value="atestado">Atestado</option>
                          </select>

                          {atual.tipo === 'trabalhado' && (
                            <>
                              <select
                                value={atual.minutos || 480}
                                onChange={(e) => atualizarItem({ minutos: Number(e.target.value) })}
                                className="bg-[#0b1736] border border-blue-800 rounded-lg px-2 py-1 font-mono text-cyan-200"
                              >
                                <option value={240}>04:00</option>
                                <option value={360}>06:00</option>
                                <option value={480}>08:00</option>
                                <option value={540}>09:00</option>
                                <option value={720}>12:00</option>
                              </select>

                              <label className="inline-flex items-center gap-1.5 bg-[#0b1736] border border-blue-800 px-2.5 py-1 rounded-lg cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={Boolean(atual.compensado)}
                                  onChange={(e) => atualizarItem({ compensado: e.target.checked })}
                                />
                                <span className={atual.compensado ? 'text-sky-300 font-semibold' : 'text-amber-300'}>
                                  {atual.compensado ? 'Compensado' : 'Pendente'}
                                </span>
                              </label>
                            </>
                          )}

                          <div className="relative">
                            <MessageSquare className="w-3 h-3 text-blue-400/60 absolute left-2 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              placeholder="Observação..."
                              value={atual.obs || ''}
                              onChange={(e) => atualizarItem({ obs: e.target.value })}
                              className="bg-[#0b1736] border border-blue-800 rounded-lg pl-6 pr-2 py-1 text-white w-40"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Bloco 3: Datas de Compensação */}
              <div>
                <div className="flex items-center gap-1.5 mb-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                    3. Datas de Compensação & Usufruto
                  </h4>
                  <HelpTip
                    title="Como preencher: Datas de Compensação"
                    text="Escolha a data da folga, a carga horária, o tipo (Banco de Horas ou Day Off Anual) e clique em Incluir. Você pode alternar a situação clicando em Programado/Realizado na etiqueta gerada."
                  />
                </div>

                <div className="bg-[#060d1f] p-3 rounded-xl border border-blue-900/60 space-y-3">
                  <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-end">
                    <div>
                      <label className="block text-[10px] text-blue-300/75 mb-1">Data</label>
                      <input
                        type="date"
                        value={novaCompData}
                        onChange={(e) => setNovaCompData(e.target.value)}
                        className="w-full bg-[#0b1736] border border-blue-800 rounded-lg px-2 py-1.5 text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-blue-300/75 mb-1">Carga</label>
                      <select
                        value={novaCompHoras}
                        onChange={(e) => setNovaCompHoras(e.target.value)}
                        className="w-full bg-[#0b1736] border border-blue-800 rounded-lg px-2 py-1.5 text-white font-mono"
                      >
                        <option value="04:00">04:00</option>
                        <option value="06:00">06:00</option>
                        <option value="08:00">08:00</option>
                        <option value="09:00">09:00</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] text-blue-300/75 mb-1">Tipo</label>
                      <select
                        value={novaCompTipo}
                        onChange={(e) => setNovaCompTipo(e.target.value)}
                        className="w-full bg-[#0b1736] border border-blue-800 rounded-lg px-2 py-1.5 text-white"
                      >
                        <option value="banco">Banco de Horas</option>
                        <option value="dayoff">Day Off Anual</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] text-blue-300/75 mb-1">Situação</label>
                      <select
                        value={novaCompStatus}
                        onChange={(e) => setNovaCompStatus(e.target.value)}
                        className="w-full bg-[#0b1736] border border-blue-800 rounded-lg px-2 py-1.5 text-white"
                      >
                        <option value="programado">Programado</option>
                        <option value="realizado">Realizado (Baixado)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] text-blue-300/75 mb-1">Obs.</label>
                      <input
                        type="text"
                        placeholder="Ref. feriado..."
                        value={novaCompObs}
                        onChange={(e) => setNovaCompObs(e.target.value)}
                        className="w-full bg-[#0b1736] border border-blue-800 rounded-lg px-2 py-1.5 text-white"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={adicionarCompensacaoNoForm}
                      className="flex items-center justify-center gap-1 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold py-1.5 px-3 rounded-lg"
                    >
                      <Plus className="w-3.5 h-3.5" /> Incluir
                    </button>
                  </div>

                  <label className="inline-flex items-center gap-2 text-[11px] text-cyan-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={espelharNaEscala}
                      onChange={(e) => setEspelharNaEscala(e.target.checked)}
                    />
                    <span>Lançar novas datas incluídas também na Escala 4×2 como &ldquo;Compensando&rdquo;</span>
                  </label>

                  {/* Lista das datas já lançadas */}
                  <div className="flex flex-wrap gap-1.5 pt-2 border-t border-blue-900/50">
                    {formCompensacoes.length === 0 ? (
                      <span className="text-[11px] text-blue-300/50 italic">Nenhuma data lançada.</span>
                    ) : (
                      formCompensacoes.map((c) => (
                        <span
                          key={c.id}
                          className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-lg border text-[11px] ${
                            c.tipo === 'dayoff'
                              ? 'bg-emerald-600/25 border-emerald-400/50 text-emerald-200'
                              : c.status === 'programado'
                              ? 'bg-[#0b1736] border-cyan-500/50 text-cyan-200'
                              : 'bg-sky-600/25 border-sky-400/50 text-sky-200'
                          }`}
                        >
                          <strong>{formatDateBR(c.data)}</strong>
                          <span>({c.tipo === 'dayoff' ? 'Day Off' : formatarMinutosHHMM(c.minutos)})</span>
                          <button
                            type="button"
                            onClick={() =>
                              setFormCompensacoes((prev) =>
                                prev.map((item) =>
                                  item.id === c.id
                                    ? { ...item, status: item.status === 'programado' ? 'realizado' : 'programado' }
                                    : item
                                )
                              )
                            }
                            title="Alternar entre Programado e Realizado"
                            className="underline text-[10px]"
                          >
                            {c.status === 'programado' ? 'Programado' : 'Realizado'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setFormCompensacoes((prev) => prev.filter((item) => item.id !== c.id))
                            }
                            className="text-rose-300 hover:text-rose-200"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="px-5 py-3.5 bg-[#071128] border-t border-blue-900/70 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAnalistaEditando(null)}
                className="px-4 py-2 text-xs text-blue-200/75 hover:text-white"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={salvando}
                className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold px-4 py-2 rounded-xl"
              >
                <Check className="w-4 h-4" /> {salvando ? 'Salvando...' : 'Salvar Banco de Horas'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}