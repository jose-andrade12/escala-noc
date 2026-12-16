import React, { useState, useMemo } from 'react';
import {
  X, ChevronLeft, ChevronRight, Calendar as CalendarIcon,
  UserPlus, Trash2, Pencil, Check, Download, Shield, Eye,
  Clock, Sparkles, Save
} from 'lucide-react';

const DIAS_SEMANA_CURTO = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const DIAS_SEMANA_LONGO = [
  'Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira',
  'Quinta-feira', 'Sexta-feira', 'Sábado',
];
const MESES_LABEL = [
  'JANEIRO', 'FEVEREIRO', 'MARÇO', 'ABRIL', 'MAIO', 'JUNHO',
  'JULHO', 'AGOSTO', 'SETEMBRO', 'OUTUBRO', 'NOVEMBRO', 'DEZEMBRO',
];

const CARGOS_PLANTAO_SUGESTAO = [
  'Rede',
  'Microsoft',
  'Linux / Unix',
  'Banco de Dados',
  'Cloud / Azure',
  'Segurança',
  'Observabilidade',
];

const STATUS_PLANTAO = [
  { id: 'P', sigla: 'P', label: 'P — Plantão', badge: 'bg-amber-400/20 text-amber-200 border-amber-400/50' },
  { id: 'S', sigla: 'S', label: 'S — Sobreaviso', badge: 'bg-cyan-500/20 text-cyan-200 border-cyan-400/50' },
  { id: 'C', sigla: 'C', label: 'C — Cobertura / Troca', badge: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50' },
];

function formatarISO(ano, mesIndex, dia) {
  return `${ano}-${String(mesIndex + 1).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

function parseISO(iso) {
  const [y, m, d] = String(iso || '').split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function sanitizarCSV(val) {
  const s = String(val ?? '').replace(/\r?\n/g, ' ');
  const seguro = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${seguro.replace(/"/g, '""')}"`;
}

export default function PlantonistasPanel({
  mesInicial,
  areaAtual,
  podeEditar,
  plantonistas = [],
  registrosMap = {},
  configPlantonistas = {},
  onClose,
  onSavePlantonista,
  onDeletePlantonista,
  onSaveRegistro,
  onDeleteRegistro,
  onSaveConfig,
}) {
  const [periodo, setPeriodo] = useState(() => ({
    ano: mesInicial?.ano ?? new Date().getFullYear(),
    mes: mesInicial?.mes ?? new Date().getMonth(),
  }));

  const [abaAtiva, setAbaAtiva] = useState('grade'); // 'grade' | 'ficha' | 'cadastro'

  // Configurações do cabeçalho/legenda do modelo Excel
  const [editandoCabecalho, setEditandoCabecalho] = useState(false);
  const [tituloPainel, setTituloPainel] = useState(
    configPlantonistas?.titulo || 'PLANTONISTAS MICROSOFT CA'
  );
  const [legendaPainel, setLegendaPainel] = useState(
    configPlantonistas?.legenda ||
      'P = PLANTÃO // O PLANTÃO INICIA ÀS 18:00 DE SEX E VAI ATÉ ÀS 07:00 DE SEG'
  );

  // Estado do cadastro de plantonistas
  const [editPlantonistaId, setEditPlantonistaId] = useState(null);
  const [cadNome, setCadNome] = useState('');
  const [cadCargo, setCadCargo] = useState('Microsoft');
  const [cadOrdem, setCadOrdem] = useState(plantonistas.length + 1);

  // Estado da ficha integrada ao calendário
  const [selectedPlantonistaId, setSelectedPlantonistaId] = useState(plantonistas[0]?.id || '');
  const [dataSelecionadaISO, setDataSelecionadaISO] = useState(() =>
    formatarISO(
      mesInicial?.ano ?? new Date().getFullYear(),
      mesInicial?.mes ?? new Date().getMonth(),
      1
    )
  );
  const [statusPlantao, setStatusPlantao] = useState('P');
  const [modoBlocoSexSeg, setModoBlocoSexSeg] = useState(false);
  const [obsPlantao, setObsPlantao] = useState('');
  const [salvando, setSalvando] = useState(false);

  const plantonistaAtual = useMemo(
    () => plantonistas.find((p) => p.id === selectedPlantonistaId) || plantonistas[0] || null,
    [plantonistas, selectedPlantonistaId]
  );

  // Dias do mês selecionado (01..31)
  const diasDoMes = useMemo(() => {
    const total = new Date(periodo.ano, periodo.mes + 1, 0).getDate();
    return Array.from({ length: total }, (_, idx) => {
      const dia = idx + 1;
      const dt = new Date(periodo.ano, periodo.mes, dia);
      const dow = dt.getDay();
      return {
        dia,
        diaStr: String(dia).padStart(2, '0'),
        semanaCurta: DIAS_SEMANA_CURTO[dow],
        semanaLonga: DIAS_SEMANA_LONGO[dow],
        dow,
        fimDeSemana: dow === 0 || dow === 6,
        iso: formatarISO(periodo.ano, periodo.mes, dia),
      };
    });
  }, [periodo]);

  // Offset do calendário mensal (domingo = 0)
  const celulasCalendario = useMemo(() => {
    const primeiroDow = new Date(periodo.ano, periodo.mes, 1).getDay();
    const vazios = Array.from({ length: primeiroDow }, (_, i) => ({ vazio: true, key: `v-${i}` }));
    return [...vazios, ...diasDoMes.map((d) => ({ ...d, vazio: false, key: d.iso }))];
  }, [periodo, diasDoMes]);

  // Campos decompostos da data selecionada (Dia, Mês, Ano, Dia da semana)
  const detalhesData = useMemo(() => {
    const dt = parseISO(dataSelecionadaISO);
    const dia = dt.getDate();
    const mesIndex = dt.getMonth();
    const ano = dt.getFullYear();
    const dow = dt.getDay();
    return {
      dia: String(dia).padStart(2, '0'),
      mesNum: String(mesIndex + 1).padStart(2, '0'),
      mesNome: MESES_LABEL[mesIndex] || '',
      ano: String(ano),
      diaSemana: DIAS_SEMANA_LONGO[dow] || '',
      diaSemanaCurto: DIAS_SEMANA_CURTO[dow] || '',
    };
  }, [dataSelecionadaISO]);

  // Datas que serão afetadas (dia único ou bloco Sex -> Seg de 4 dias)
  const datasAlvo = useMemo(() => {
    const base = parseISO(dataSelecionadaISO);
    const qtd = modoBlocoSexSeg ? 4 : 1;
    const lista = [];
    for (let i = 0; i < qtd; i++) {
      const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
      lista.push({
        iso: formatarISO(d.getFullYear(), d.getMonth(), d.getDate()),
        dia: d.getDate(),
        mes: d.getMonth() + 1,
        ano: d.getFullYear(),
        diaSemana: DIAS_SEMANA_LONGO[d.getDay()],
        diaSemanaCurto: DIAS_SEMANA_CURTO[d.getDay()],
      });
    }
    return lista;
  }, [dataSelecionadaISO, modoBlocoSexSeg]);

  const navegarMes = (delta) => {
    setPeriodo((prev) => {
      const novo = new Date(prev.ano, prev.mes + delta, 1);
      const next = { ano: novo.getFullYear(), mes: novo.getMonth() };
      setDataSelecionadaISO(formatarISO(next.ano, next.mes, 1));
      return next;
    });
  };

  const abrirCelulaNaFicha = (plantonista, iso) => {
    setSelectedPlantonistaId(plantonista.id);
    setDataSelecionadaISO(iso);
    const reg = registrosMap[`${plantonista.id}_${iso}`];
    setStatusPlantao(reg?.status || 'P');
    setObsPlantao(reg?.obs || '');
    setModoBlocoSexSeg(false);
    if (podeEditar) {
      setAbaAtiva('ficha');
    }
  };

  const handleSalvarPlantao = async (e) => {
    e.preventDefault();
    if (!podeEditar || !plantonistaAtual) return;
    setSalvando(true);
    try {
      await onSaveRegistro({
        plantonistaId: plantonistaAtual.id,
        colaborador: plantonistaAtual.nome,
        cargo: plantonistaAtual.cargo,
        status: statusPlantao,
        obs: obsPlantao.trim(),
        datas: datasAlvo,
      });
      setObsPlantao('');
    } finally {
      setSalvando(false);
    }
  };

  const handleRemoverPlantao = async () => {
    if (!podeEditar || !plantonistaAtual) return;
    setSalvando(true);
    try {
      await onDeleteRegistro(
        plantonistaAtual.id,
        datasAlvo.map((d) => d.iso)
      );
    } finally {
      setSalvando(false);
    }
  };

  const handleSalvarCadastro = async (e) => {
    e.preventDefault();
    if (!podeEditar || !cadNome.trim()) return;
    setSalvando(true);
    try {
      await onSavePlantonista({
        id: editPlantonistaId,
        nome: cadNome.trim(),
        cargo: cadCargo.trim() || 'Microsoft',
        ordem: Number(cadOrdem) || plantonistas.length + 1,
      });
      setEditPlantonistaId(null);
      setCadNome('');
      setCadCargo('Microsoft');
      setCadOrdem(plantonistas.length + 2);
    } finally {
      setSalvando(false);
    }
  };

  const handleSalvarCabecalho = async () => {
    if (!podeEditar) return;
    setSalvando(true);
    try {
      await onSaveConfig({
        titulo: tituloPainel.trim() || 'PLANTONISTAS MICROSOFT CA',
        legenda:
          legendaPainel.trim() ||
          'P = PLANTÃO // O PLANTÃO INICIA ÀS 18:00 DE SEX E VAI ATÉ ÀS 07:00 DE SEG',
      });
      setEditandoCabecalho(false);
    } finally {
      setSalvando(false);
    }
  };

  const exportarCSVPlantonistas = () => {
    const cabecalhoDias = [
      '"Cargo/Area"',
      '"Colaborador"',
      ...diasDoMes.map((d) => sanitizarCSV(`${d.diaStr} (${d.semanaCurta})`)),
    ];
    const linhas = plantonistas.map((p) => [
      sanitizarCSV(p.cargo),
      sanitizarCSV(p.nome),
      ...diasDoMes.map((d) => {
        const reg = registrosMap[`${p.id}_${d.iso}`];
        return sanitizarCSV(reg?.status || '');
      }),
    ]);
    const csv = [cabecalhoDias, ...linhas].map((l) => l.join(';')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `plantonistas-${areaAtual?.id || 'noc'}-${periodo.ano}-${String(
      periodo.mes + 1
    ).padStart(2, '0')}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const registroExistenteDia = plantonistaAtual
    ? registrosMap[`${plantonistaAtual.id}_${dataSelecionadaISO}`]
    : null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
      <div className="bg-[#0b1736] border border-blue-800/70 rounded-2xl w-full max-w-[96vw] xl:max-w-[1440px] max-h-[94vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Cabeçalho Superior */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-[#071128] border-b border-blue-900/60">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5 text-amber-300"/>
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-white">
                  Painel de Plantonistas
                </h2>
                {podeEditar ? (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-amber-500/20 border border-amber-400/50 text-amber-200 px-2 py-0.5 rounded-full">
                    <Shield className="w-3 h-3"/> Gestão / Edição
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 px-2 py-0.5 rounded-full">
                    <Eye className="w-3 h-3"/> Somente Visualização
                  </span>
                )}
              </div>
              <p className="text-[11px] text-blue-200/70">
                {areaAtual?.nome || 'NOC 24×7'} • Escala de sobreaviso e plantão mensal
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Navegador de Mês/Ano */}
            <div className="flex items-center gap-1 bg-[#060d1f] border border-blue-900/70 rounded-xl px-1.5 py-1">
              <button
                type="button"
                onClick={() => navegarMes(-1)}
                className="p-1.5 rounded-lg hover:bg-blue-950 text-blue-200"
              >
                <ChevronLeft className="w-4 h-4"/>
              </button>
              <span className="text-xs font-bold text-white px-2 min-w-[135px] text-center">
                {MESES_LABEL[periodo.mes]} / {periodo.ano}
              </span>
              <button
                type="button"
                onClick={() => navegarMes(1)}
                className="p-1.5 rounded-lg hover:bg-blue-950 text-blue-200"
              >
                <ChevronRight className="w-4 h-4"/>
              </button>
            </div>

            <button
              type="button"
              onClick={exportarCSVPlantonistas}
              className="flex items-center gap-1.5 bg-[#0f2046] hover:bg-blue-900/70 text-blue-100 text-xs font-medium px-3 py-2 rounded-xl border border-blue-800/70"
            >
              <Download className="w-3.5 h-3.5"/> CSV
            </button>

            <button
              type="button"
              onClick={onClose}
              className="text-blue-300/70 hover:text-white p-1.5 rounded-lg hover:bg-blue-900/40"
            >
              <X className="w-5 h-5"/>
            </button>
          </div>
        </div>

        {/* Barra de Abas Internas */}
        <div className="px-5 py-2.5 bg-[#08132e] border-b border-blue-900/60 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setAbaAtiva('grade')}
              className={`px-3.5 py-1.5 rounded-xl font-semibold transition ${
                abaAtiva === 'grade'
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-[#060d1f] text-blue-200/80 hover:text-white border border-blue-900/60'
              }`}
            >
              Grade Mensal (Modelo Excel)
            </button>

            {podeEditar && (
              <>
                <button
                  type="button"
                  onClick={() => setAbaAtiva('ficha')}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl font-semibold transition ${
                    abaAtiva === 'ficha'
                      ? 'bg-blue-600 text-white'
                      : 'bg-[#060d1f] text-blue-200/80 hover:text-white border border-blue-900/60'
                  }`}
                >
                  <CalendarIcon className="w-3.5 h-3.5"/> Registrar Plantão (Calendário)
                </button>

                <button
                  type="button"
                  onClick={() => setAbaAtiva('cadastro')}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl font-semibold transition ${
                    abaAtiva === 'cadastro'
                      ? 'bg-cyan-600 text-slate-950'
                      : 'bg-[#060d1f] text-blue-200/80 hover:text-white border border-blue-900/60'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5"/> Plantonistas ({plantonistas.length})
                </button>
              </>
            )}
          </div>

          {podeEditar && abaAtiva === 'grade' && (
            <button
              type="button"
              onClick={() => setEditandoCabecalho((v) => !v)}
              className="text-[11px] text-cyan-300 hover:text-cyan-200 underline"
            >
              {editandoCabecalho ? 'Fechar edição de título' : 'Editar título / legenda'}
            </button>
          )}
        </div>

        {/* Conteúdo Principal */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4">
          {/* =============================================================== */}
          {/* ABA 1: GRADE MENSAL (MODELO EXCEL DA IMAGEM 2)                  */}
          {/* =============================================================== */}
          {abaAtiva === 'grade' && (
            <div className="space-y-4">
              {podeEditar && editandoCabecalho && (
                <div className="bg-[#060d1f] border border-cyan-500/40 rounded-xl p-3.5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                  <div className="md:col-span-4">
                    <label className="block text-[11px] text-blue-200/80 mb-1">Título da Planilha</label>
                    <input
                      type="text"
                      value={tituloPainel}
                      onChange={(e) => setTituloPainel(e.target.value)}
                      className="w-full bg-[#0b1736] border border-blue-800 rounded-lg px-3 py-1.5 text-xs text-white"
                    />
                  </div>
                  <div className="md:col-span-6">
                    <label className="block text-[11px] text-blue-200/80 mb-1">Legenda Inferior</label>
                    <input
                      type="text"
                      value={legendaPainel}
                      onChange={(e) => setLegendaPainel(e.target.value)}
                      className="w-full bg-[#0b1736] border border-blue-800 rounded-lg px-3 py-1.5 text-xs text-white"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <button
                      type="button"
                      disabled={salvando}
                      onClick={handleSalvarCabecalho}
                      className="w-full flex items-center justify-center gap-1.5 bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-bold text-xs py-2 rounded-lg"
                    >
                      <Save className="w-3.5 h-3.5"/> Salvar
                    </button>
                  </div>
                </div>
              )}

              {/* Cabeçalho centralizado igual ao Excel */}
              <div className="text-center py-2">
                <h3 className="text-base sm:text-xl font-extrabold italic tracking-wide text-white uppercase">
                  {configPlantonistas?.titulo || tituloPainel}
                </h3>
                <p className="text-xs sm:text-sm italic text-amber-300 font-semibold mt-0.5">
                  {MESES_LABEL[periodo.mes]} / {periodo.ano}
                </p>
              </div>

              {plantonistas.length === 0 ? (
                <div className="bg-[#060d1f] border border-blue-900/60 rounded-2xl p-8 text-center space-y-3">
                  <p className="text-sm text-blue-100 font-semibold">
                    Nenhum plantonista cadastrado ainda.
                  </p>
                  {podeEditar && (
                    <button
                      type="button"
                      onClick={() => setAbaAtiva('cadastro')}
                      className="inline-flex items-center gap-1.5 bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-bold text-xs px-4 py-2 rounded-xl"
                    >
                      <UserPlus className="w-4 h-4"/> Cadastrar Plantonistas
                    </button>
                  )}
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-blue-900/70 bg-[#060d1f] shadow-lg">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      {/* Linha 1: Dias 01..31 em amarelo (referência do Excel) */}
                      <tr>
                        <th
                          rowSpan={2}
                          className="sticky left-0 z-20 bg-[#071128] px-3 py-2 text-center text-[11px] font-bold text-blue-200 border border-blue-900/70 min-w-[100px]"
                        >
                          CARGO / ÁREA
                        </th>
                        <th
                          rowSpan={2}
                          className="sticky left-[100px] z-20 bg-[#071128] px-3 py-2 text-left text-[11px] font-bold text-blue-200 border border-blue-900/70 min-w-[190px]"
                        >
                          COLABORADOR
                        </th>
                        {diasDoMes.map((d) => (
                          <th
                            key={`d-${d.iso}`}
                            className="bg-amber-300 text-slate-950 font-extrabold text-[11px] px-1.5 py-1.5 text-center border border-slate-700/60 min-w-[34px]"
                          >
                            {d.diaStr}
                          </th>
                        ))}
                      </tr>

                      {/* Linha 2: Dias da semana (Ter, Qua, Qui, Sex, Sáb, Dom, Seg) */}
                      <tr>
                        {diasDoMes.map((d) => (
                          <th
                            key={`s-${d.iso}`}
                            className={`text-[10px] font-bold px-1 py-1 text-center border border-slate-700/60 ${
                              d.fimDeSemana
                                ? 'bg-amber-200 text-slate-950'
                                : 'bg-amber-100/90 text-slate-800'
                            }`}
                          >
                            {d.semanaCurta}
                          </th>
                        ))}
                      </tr>
                    </thead>

                    <tbody>
                      {plantonistas.map((p) => (
                        <tr key={p.id} className="hover:bg-blue-950/40">
                          <td className="sticky left-0 z-10 bg-[#0b1736] px-3 py-2 text-center font-semibold text-cyan-200 border border-blue-900/70 whitespace-nowrap">
                            {p.cargo}
                          </td>
                          <td className="sticky left-[100px] z-10 bg-[#0b1736] px-3 py-2 text-left font-medium text-white border border-blue-900/70 whitespace-nowrap">
                            {p.nome}
                          </td>
                          {diasDoMes.map((d) => {
                            const reg = registrosMap[`${p.id}_${d.iso}`];
                            const sigla = reg?.status || '';
                            const cfg = STATUS_PLANTAO.find((s) => s.id === sigla);

                            return (
                              <td
                                key={`${p.id}_${d.iso}`}
                                onClick={() => podeEditar && abrirCelulaNaFicha(p, d.iso)}
                                title={
                                  reg
                                    ? `${p.nome} (${p.cargo}) — ${d.diaStr}/${String(
                                        periodo.mes + 1
                                      ).padStart(2, '0')}/${periodo.ano} (${d.semanaLonga}): ${
                                        cfg?.label || sigla
                                      }${reg.obs ? ` • ${reg.obs}` : ''}`
                                    : podeEditar
                                    ? `Clique para lançar plantão em ${d.diaStr}/${String(
                                        periodo.mes + 1
                                      ).padStart(2, '0')}`
                                    : ''
                                }
                                className={`text-center border border-blue-900/60 p-1 ${
                                  d.fimDeSemana ? 'bg-[#091533]' : 'bg-[#060d1f]'
                                } ${podeEditar ? 'cursor-pointer hover:bg-blue-900/50' : ''}`}
                              >
                                {sigla ? (
                                  <span
                                    className={`inline-flex items-center justify-center w-6 h-6 rounded font-extrabold text-xs border ${
                                      cfg?.badge || 'bg-amber-400/20 text-amber-200 border-amber-400/50'
                                    }`}
                                  >
                                    {sigla}
                                  </span>
                                ) : (
                                  <span className="inline-block w-6 h-6" />
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Legenda Inferior */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px]">
                <p className="font-bold text-amber-200 tracking-wide">
                  {configPlantonistas?.legenda || legendaPainel}
                </p>
                {podeEditar && plantonistas.length > 0 && (
                  <span className="text-blue-300/75">
                    Dica: clique em qualquer célula da grade para editar na ficha de plantão.
                  </span>
                )}
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* ABA 2: FICHA DE REGISTRO INTEGRADA AO CALENDÁRIO (GESTÃO)       */}
          {/* =============================================================== */}
          {podeEditar && abaAtiva === 'ficha' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Calendário Interativo (Esquerda) */}
              <div className="lg:col-span-7 bg-[#060d1f] border border-blue-900/70 rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-bold text-white flex items-center gap-1.5">
                      <CalendarIcon className="w-4 h-4 text-amber-300"/>
                      Calendário — {MESES_LABEL[periodo.mes]} / {periodo.ano}
                    </h4>
                    <p className="text-[11px] text-blue-300/70">
                      Clique em uma data para preencher automaticamente Dia, Mês, Ano e Dia da semana
                    </p>
                  </div>

                  <label className="inline-flex items-center gap-2 bg-[#0b1736] border border-amber-400/40 rounded-xl px-3 py-1.5 text-[11px] text-amber-200 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={modoBlocoSexSeg}
                      onChange={(e) => setModoBlocoSexSeg(e.target.checked)}
                      className="rounded border-amber-400 text-amber-500"
                    />
                    <Sparkles className="w-3.5 h-3.5 text-amber-300"/>
                    <span>Marcar bloco 4 dias (Sex → Seg)</span>
                  </label>
                </div>

                {/* Cabeçalho dias da semana */}
                <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-bold text-blue-300/80 pt-1">
                  {DIAS_SEMANA_CURTO.map((ds) => (
                    <div key={ds} className="py-1">
                      {ds}
                    </div>
                  ))}
                </div>

                {/* Grade do Calendário */}
                <div className="grid grid-cols-7 gap-1.5">
                  {celulasCalendario.map((cell) => {
                    if (cell.vazio) {
                      return <div key={cell.key} className="h-14 rounded-xl bg-[#071128]/40" />;
                    }

                    const regDia = plantonistaAtual
                      ? registrosMap[`${plantonistaAtual.id}_${cell.iso}`]
                      : null;
                    const noAlvo = datasAlvo.some((d) => d.iso === cell.iso);

                    return (
                      <button
                        type="button"
                        key={cell.iso}
                        onClick={() => {
                          setDataSelecionadaISO(cell.iso);
                          if (regDia?.status) setStatusPlantao(regDia.status);
                          setObsPlantao(regDia?.obs || '');
                        }}
                        className={`h-14 rounded-xl border p-1.5 flex flex-col justify-between text-left transition ${
                          noAlvo
                            ? 'bg-blue-600/35 border-cyan-400 ring-1 ring-cyan-400/70'
                            : cell.fimDeSemana
                            ? 'bg-[#0b1736] border-blue-900/70 hover:border-blue-600'
                            : 'bg-[#08132e] border-blue-900/50 hover:border-blue-600'
                        }`}
                      >
                        <div className="flex items-center justify-between w-full">
                          <span
                            className={`text-xs font-bold ${
                              noAlvo ? 'text-white' : cell.fimDeSemana ? 'text-amber-300' : 'text-blue-100'
                            }`}
                          >
                            {cell.diaStr}
                          </span>
                          {regDia?.status && (
                            <span className="text-[10px] font-extrabold bg-amber-400 text-slate-950 px-1.5 rounded">
                              {regDia.status}
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-blue-300/65">{cell.semanaCurta}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Ficha de Registro de Plantão (Direita) */}
              <form
                onSubmit={handleSalvarPlantao}
                className="lg:col-span-5 bg-[#060d1f] border border-blue-900/70 rounded-2xl p-4 space-y-3.5"
              >
                <h4 className="text-sm font-bold text-white border-b border-blue-900/60 pb-2">
                  Ficha de Registro de Plantão
                </h4>

                {plantonistas.length === 0 ? (
                  <p className="text-xs text-amber-200">
                    Cadastre pelo menos um plantonista na aba &ldquo;Plantonistas&rdquo; antes de lançar.
                  </p>
                ) : (
                  <>
                    <div>
                      <label className="block text-[11px] text-blue-200/80 mb-1">Colaborador</label>
                      <select
                        required
                        value={plantonistaAtual?.id || ''}
                        onChange={(e) => setSelectedPlantonistaId(e.target.value)}
                        className="w-full bg-[#0b1736] border border-blue-800 rounded-xl px-3 py-2 text-xs text-white"
                      >
                        {plantonistas.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.nome}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] text-blue-200/80 mb-1">Cargo / Área</label>
                      <input
                        type="text"
                        readOnly
                        value={plantonistaAtual?.cargo || ''}
                        className="w-full bg-[#071128] border border-blue-900/70 rounded-xl px-3 py-2 text-xs text-cyan-200 font-semibold"
                      />
                    </div>

                    {/* Campos automáticos preenchidos pelo calendário */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <div>
                        <label className="block text-[10px] text-blue-300/75 mb-1">Dia</label>
                        <input
                          type="text"
                          readOnly
                          value={detalhesData.dia}
                          className="w-full bg-[#071128] border border-blue-900/70 rounded-xl px-2.5 py-2 text-xs text-center font-bold text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-blue-300/75 mb-1">Mês</label>
                        <input
                          type="text"
                          readOnly
                          value={`${detalhesData.mesNum}`}
                          title={detalhesData.mesNome}
                          className="w-full bg-[#071128] border border-blue-900/70 rounded-xl px-2.5 py-2 text-xs text-center font-bold text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-blue-300/75 mb-1">Ano</label>
                        <input
                          type="text"
                          readOnly
                          value={detalhesData.ano}
                          className="w-full bg-[#071128] border border-blue-900/70 rounded-xl px-2.5 py-2 text-xs text-center font-bold text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-blue-300/75 mb-1">Dia da Semana</label>
                        <input
                          type="text"
                          readOnly
                          value={detalhesData.diaSemanaCurto}
                          title={detalhesData.diaSemana}
                          className="w-full bg-[#071128] border border-blue-900/70 rounded-xl px-2.5 py-2 text-xs text-center font-bold text-amber-300"
                        />
                      </div>
                    </div>

                    {modoBlocoSexSeg && (
                      <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-400/35 text-[11px] text-amber-100">
                        <strong>Datas selecionadas (4 dias):</strong>{' '}
                        {datasAlvo.map((d) => `${String(d.dia).padStart(2, '0')}/${String(d.mes).padStart(2, '0')} (${d.diaSemanaCurto})`).join(' • ')}
                      </div>
                    )}

                    <div>
                      <label className="block text-[11px] text-blue-200/80 mb-1">Status de Plantão</label>
                      <select
                        value={statusPlantao}
                        onChange={(e) => setStatusPlantao(e.target.value)}
                        className="w-full bg-[#0b1736] border border-blue-800 rounded-xl px-3 py-2 text-xs text-white"
                      >
                        {STATUS_PLANTAO.map((st) => (
                          <option key={st.id} value={st.id}>
                            {st.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] text-blue-200/80 mb-1">Observação (opcional)</label>
                      <input
                        type="text"
                        maxLength={160}
                        placeholder="Ex: Plantão 18h Sex até 07h Seg"
                        value={obsPlantao}
                        onChange={(e) => setObsPlantao(e.target.value)}
                        className="w-full bg-[#0b1736] border border-blue-800 rounded-xl px-3 py-2 text-xs text-white"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                      {(registroExistenteDia || modoBlocoSexSeg) && (
                        <button
                          type="button"
                          disabled={salvando}
                          onClick={handleRemoverPlantao}
                          className="flex items-center gap-1.5 bg-rose-950/70 hover:bg-rose-900 border border-rose-500/40 text-rose-200 text-xs font-medium px-3 py-2 rounded-xl"
                        >
                          <Trash2 className="w-3.5 h-3.5"/>
                          {modoBlocoSexSeg ? 'Limpar 4 dias' : 'Remover Plantão'}
                        </button>
                      )}

                      <button
                        type="submit"
                        disabled={salvando}
                        className="ml-auto flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold px-4 py-2 rounded-xl"
                      >
                        <Check className="w-4 h-4"/>
                        {salvando
                          ? 'Salvando...'
                          : modoBlocoSexSeg
                          ? 'Salvar Bloco (4 dias)'
                          : 'Salvar Plantão'}
                      </button>
                    </div>
                  </>
                )}
              </form>
            </div>
          )}

          {/* =============================================================== */}
          {/* ABA 3: CADASTRO DE PLANTONISTAS (GESTÃO)                        */}
          {/* =============================================================== */}
          {podeEditar && abaAtiva === 'cadastro' && (
            <div className="space-y-4">
              <form
                onSubmit={handleSalvarCadastro}
                className="bg-[#060d1f] border border-blue-900/70 rounded-2xl p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
              >
                <div className="md:col-span-5">
                  <label className="block text-[11px] text-blue-200/80 mb-1">Nome do Colaborador</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Wiberg de Araujo Cardoso"
                    value={cadNome}
                    onChange={(e) => setCadNome(e.target.value)}
                    className="w-full bg-[#0b1736] border border-blue-800 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>

                <div className="md:col-span-4">
                  <label className="block text-[11px] text-blue-200/80 mb-1">Cargo / Área</label>
                  <input
                    type="text"
                    required
                    list="cargos-plantao-sugestao"
                    placeholder="Ex: Rede ou Microsoft"
                    value={cadCargo}
                    onChange={(e) => setCadCargo(e.target.value)}
                    className="w-full bg-[#0b1736] border border-blue-800 rounded-xl px-3 py-2 text-xs text-white"
                  />
                  <datalist id="cargos-plantao-sugestao">
                    {CARGOS_PLANTAO_SUGESTAO.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>

                <div className="md:col-span-1">
                  <label className="block text-[11px] text-blue-200/80 mb-1">Ordem</label>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={cadOrdem}
                    onChange={(e) => setCadOrdem(e.target.value)}
                    className="w-full bg-[#0b1736] border border-blue-800 rounded-xl px-2 py-2 text-xs text-white"
                  />
                </div>

                <div className="md:col-span-2 flex gap-1.5">
                  {editPlantonistaId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditPlantonistaId(null);
                        setCadNome('');
                        setCadCargo('Microsoft');
                      }}
                      className="px-2.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs"
                    >
                      Cancelar
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={salvando}
                    className="flex-1 flex items-center justify-center gap-1.5 bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-bold text-xs py-2 px-3 rounded-xl"
                  >
                    {editPlantonistaId ? <Check className="w-4 h-4"/> : <UserPlus className="w-4 h-4"/>}
                    {editPlantonistaId ? 'Salvar' : 'Adicionar'}
                  </button>
                </div>
              </form>

              <div className="divide-y divide-blue-900/50 border border-blue-900/60 rounded-xl overflow-hidden">
                {plantonistas.length === 0 ? (
                  <div className="p-6 text-center text-xs text-blue-300/70 bg-[#060d1f]">
                    Nenhum plantonista cadastrado ainda. Use o formulário acima para incluir.
                  </div>
                ) : (
                  plantonistas.map((p, idx) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-3 px-4 py-2.5 bg-[#08132e] hover:bg-[#0d1d42]"
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-[11px] font-mono text-amber-300">#{idx + 1}</span>
                        <span className="text-[11px] font-bold bg-blue-900/80 text-cyan-200 border border-blue-700/60 px-2.5 py-0.5 rounded-md">
                          {p.cargo}
                        </span>
                        <span className="text-sm font-semibold text-white">{p.nome}</span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditPlantonistaId(p.id);
                            setCadNome(p.nome);
                            setCadCargo(p.cargo);
                            setCadOrdem(p.ordem || idx + 1);
                          }}
                          className="p-1.5 text-blue-300 hover:text-white rounded-lg hover:bg-blue-900/50"
                        >
                          <Pencil className="w-4 h-4"/>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (confirm(`Remover ${p.nome} e seus plantões registrados?`)) {
                              onDeletePlantonista(p.id);
                            }
                          }}
                          className="p-1.5 text-blue-300 hover:text-rose-400 rounded-lg hover:bg-blue-900/50"
                        >
                          <Trash2 className="w-4 h-4"/>
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}