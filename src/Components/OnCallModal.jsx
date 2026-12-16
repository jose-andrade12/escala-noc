import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  ChevronLeft,
  ChevronRight,
  Save,
  Download,
  Calendar,
  Users,
  ShieldCheck,
  FileSpreadsheet,
  Plus,
  Trash2,
  Edit3,
  Check,
  AlertCircle,
  Lock,
  Eye,
} from 'lucide-react';

const DIAS_SEMANA_CURTO = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const DIAS_SEMANA_LONGO = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
];
const MESES_NOMES = [
  'JANEIRO',
  'FEVEREIRO',
  'MARÇO',
  'ABRIL',
  'MAIO',
  'JUNHO',
  'JULHO',
  'AGOSTO',
  'SETEMBRO',
  'OUTUBRO',
  'NOVEMBRO',
  'DEZEMBRO',
];

const TITULO_INICIAL = 'ESCALA DE PLANTONISTAS';
const LEGENDA_INICIAL = 'P = PLANTÃO // INÍCIO ÀS 18:00 DE SEXTA ATÉ ÀS 07:00 DE SEGUNDA';

function pad2(num) {
  return String(num).padStart(2, '0');
}

function formatarAnoMes(ano, mesIndex) {
  return `${ano}-${pad2(mesIndex + 1)}`;
}

function criarSlug(texto) {
  return String(texto || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 65);
}

function gerarDiasDoMes(ano, mesIndex) {
  const total = new Date(ano, mesIndex + 1, 0).getDate();
  return Array.from({ length: total }, (_, idx) => {
    const dia = idx + 1;
    const dataObj = new Date(ano, mesIndex, dia);
    const diaSemanaIdx = dataObj.getDay();
    return {
      dia,
      diaPad: pad2(dia),
      diaSemanaIdx,
      semanaCurto: DIAS_SEMANA_CURTO[diaSemanaIdx],
      semanaLongo: DIAS_SEMANA_LONGO[diaSemanaIdx],
      fimDeSemana: diaSemanaIdx === 0 || diaSemanaIdx === 6,
      sextaOuSegunda: diaSemanaIdx === 5 || diaSemanaIdx === 1,
    };
  });
}

export default function OnCallModal({
  areaAtual,
  mesAtual,
  isMasterAdmin = false,
  podeEditar = false,
  usuariosAutorizados = [],
  plantonistasPermissoes = {},
  plantonistasEquipe = { titulo: TITULO_INICIAL, legenda: LEGENDA_INICIAL, membros: [] },
  plantonistasMeses = {},
  carregando = false,
  onLoadDados,
  onSaveEscalaMes,
  onSaveEquipeConfig,
  onSavePermissoes,
  onClose,
}) {
  const [abaAtiva, setAbaAtiva] = useState('grade');
  const [competencia, setCompetencia] = useState(() => ({
    ano: mesAtual?.ano || new Date().getFullYear(),
    mes: typeof mesAtual?.mes === 'number' ? mesAtual.mes : new Date().getMonth(),
  }));

  const [mapaPlantoes, setMapaPlantoes] = useState({});
  const [pendenteSalvarGrade, setPendenteSalvarGrade] = useState(false);

  // Estados da Ficha + Calendário
  const [fichaColabId, setFichaColabId] = useState('');
  const [fichaDia, setFichaDia] = useState(1);
  const [fichaStatus, setFichaStatus] = useState('P');

  // Estados da Equipe & Cabeçalho
  const [tituloForm, setTituloForm] = useState(plantonistasEquipe?.titulo || TITULO_INICIAL);
  const [legendaForm, setLegendaForm] = useState(plantonistasEquipe?.legenda || LEGENDA_INICIAL);
  const [membrosForm, setMembrosForm] = useState(plantonistasEquipe?.membros || []);
  const [novoNome, setNovoNome] = useState('');
  const [novoCargo, setNovoCargo] = useState('');
  const [editandoId, setEditandoId] = useState(null);

  // Estados das Permissões Individuais
  const [permsForm, setPermsForm] = useState({});

  const [salvando, setSalvando] = useState(false);
  const [erroMsg, setErroMsg] = useState('');
  const [sucessoMsg, setSucessoMsg] = useState('');

  const anoMesAtual = useMemo(
    () => formatarAnoMes(competencia.ano, competencia.mes),
    [competencia.ano, competencia.mes]
  );

  const diasMes = useMemo(
    () => gerarDiasDoMes(competencia.ano, competencia.mes),
    [competencia.ano, competencia.mes]
  );

  useEffect(() => {
    if (onLoadDados) {
      onLoadDados(anoMesAtual, false);
    }
  }, [anoMesAtual, onLoadDados]);

  useEffect(() => {
    const dadosMes = plantonistasMeses[anoMesAtual] || {};
    setMapaPlantoes({ ...dadosMes });
    setPendenteSalvarGrade(false);
  }, [plantonistasMeses, anoMesAtual]);

  useEffect(() => {
    setTituloForm(plantonistasEquipe?.titulo || TITULO_INICIAL);
    setLegendaForm(plantonistasEquipe?.legenda || LEGENDA_INICIAL);
    const lista = Array.isArray(plantonistasEquipe?.membros) ? plantonistasEquipe.membros : [];
    setMembrosForm(lista);
    if (lista.length > 0 && !lista.some((m) => m.id === fichaColabId)) {
      setFichaColabId(lista[0].id);
    }
  }, [plantonistasEquipe, fichaColabId]);

  useEffect(() => {
    setPermsForm({ ...(plantonistasPermissoes || {}) });
  }, [plantonistasPermissoes]);

  useEffect(() => {
    if (fichaDia > diasMes.length) {
      setFichaDia(diasMes.length);
    }
  }, [diasMes.length, fichaDia]);

  const notificarSucesso = (texto) => {
    setErroMsg('');
    setSucessoMsg(texto);
    setTimeout(() => setSucessoMsg(''), 3500);
  };

  const alterarCompetencia = (deltaMes) => {
    if (pendenteSalvarGrade) {
      const ok = confirm('Existem alterações não salvas neste mês. Deseja trocar de mês mesmo assim?');
      if (!ok) return;
    }
    setCompetencia((prev) => {
      const total = prev.ano * 12 + prev.mes + deltaMes;
      return { ano: Math.floor(total / 12), mes: ((total % 12) + 12) % 12 };
    });
  };

  const alternarCelula = (membroId, diaNum) => {
    if (!podeEditar) return;
    const chave = `${membroId}_${pad2(diaNum)}`;
    setMapaPlantoes((prev) => {
      const proximo = { ...prev };
      if (proximo[chave] === 'P') {
        delete proximo[chave];
      } else {
        proximo[chave] = 'P';
      }
      return proximo;
    });
    setPendenteSalvarGrade(true);
  };

  const colaboradorFicha = useMemo(
    () => membrosForm.find((m) => m.id === fichaColabId) || null,
    [membrosForm, fichaColabId]
  );

  const infoDiaFicha = useMemo(
    () => diasMes.find((d) => d.dia === Number(fichaDia)) || diasMes[0],
    [diasMes, fichaDia]
  );

  const aplicarLancamentoFicha = (e) => {
    e.preventDefault();
    if (!podeEditar || !fichaColabId || !infoDiaFicha) return;
    const chave = `${fichaColabId}_${infoDiaFicha.diaPad}`;
    setMapaPlantoes((prev) => {
      const proximo = { ...prev };
      if (fichaStatus === 'P') {
        proximo[chave] = 'P';
      } else {
        delete proximo[chave];
      }
      return proximo;
    });
    setPendenteSalvarGrade(true);
    notificarSucesso(
      `Dia ${infoDiaFicha.diaPad}/${pad2(competencia.mes + 1)} atualizado na grade. Clique em "Salvar Escala" para gravar.`
    );
  };

  const aplicarBlocoFimDeSemana = () => {
    if (!podeEditar || !fichaColabId || !infoDiaFicha) return;
    setMapaPlantoes((prev) => {
      const proximo = { ...prev };
      for (let offset = 0; offset < 4; offset += 1) {
        const diaAlvo = infoDiaFicha.dia + offset;
        if (diaAlvo <= diasMes.length) {
          proximo[`${fichaColabId}_${pad2(diaAlvo)}`] = 'P';
        }
      }
      return proximo;
    });
    setPendenteSalvarGrade(true);
    notificarSucesso('Bloco de 4 dias de plantão aplicado na grade.');
  };

  const handleSalvarGrade = async () => {
    if (!podeEditar || salvando) return;
    setErroMsg('');
    setSalvando(true);
    try {
      await onSaveEscalaMes(anoMesAtual, mapaPlantoes);
      setPendenteSalvarGrade(false);
      notificarSucesso('Escala de plantonistas salva com sucesso!');
    } catch (err) {
      setErroMsg(err?.message || 'Erro ao salvar escala de plantonistas.');
    } finally {
      setSalvando(false);
    }
  };

  const handleSalvarMembroForm = (e) => {
    e.preventDefault();
    if (!podeEditar) return;
    const nomeLimpo = novoNome.trim();
    const cargoLimpo = novoCargo.trim() || 'Geral';
    if (!nomeLimpo) return;

    if (editandoId) {
      setMembrosForm((prev) =>
        prev.map((m) => (m.id === editandoId ? { ...m, nome: nomeLimpo, cargo: cargoLimpo } : m))
      );
      setEditandoId(null);
    } else {
      const baseSlug = criarSlug(nomeLimpo) || `colab-${Date.now()}`;
      const idUnico = membrosForm.some((m) => m.id === baseSlug)
        ? `${baseSlug}-${membrosForm.length + 1}`
        : baseSlug;
      setMembrosForm((prev) => [...prev, { id: idUnico, nome: nomeLimpo, cargo: cargoLimpo }]);
      if (!fichaColabId) setFichaColabId(idUnico);
    }
    setNovoNome('');
    setNovoCargo('');
  };

  const handlePersistirEquipe = async () => {
    if (!podeEditar || salvando) return;
    setErroMsg('');
    setSalvando(true);
    try {
      await onSaveEquipeConfig({
        titulo: tituloForm,
        legenda: legendaForm,
        membros: membrosForm,
      });
      notificarSucesso('Equipe e cabeçalho atualizados!');
    } catch (err) {
      setErroMsg(err?.message || 'Erro ao salvar equipe de plantonistas.');
    } finally {
      setSalvando(false);
    }
  };

  const handleSalvarPermissoes = async () => {
    if (!isMasterAdmin || salvando) return;
    setErroMsg('');
    setSalvando(true);
    try {
      await onSavePermissoes(permsForm);
      notificarSucesso('Permissões individuais atualizadas!');
    } catch (err) {
      setErroMsg(err?.message || 'Erro ao salvar permissões.');
    } finally {
      setSalvando(false);
    }
  };

  const exportarCSV = () => {
    const cabecalhoDias = diasMes.map((d) => `"${d.diaPad} (${d.semanaCurto})"`);
    const linhas = [
      ['"Cargo"', '"Colaborador"', ...cabecalhoDias].join(';'),
      ...membrosForm.map((m) => {
        const cols = diasMes.map((d) => `"${mapaPlantoes[`${m.id}_${d.diaPad}`] || ''}"`);
        return [`"${m.cargo}"`, `"${m.nome}"`, ...cols].join(';');
      }),
    ];
    const blob = new Blob(['\uFEFF' + linhas.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `plantonistas-${areaAtual?.id || 'operacao'}-${anoMesAtual}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
      <div className="bg-[#0b1736] border border-blue-800/80 rounded-2xl w-full max-w-[96vw] xl:max-w-7xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Cabeçalho Superior */}
        <div className="px-4 sm:px-6 py-3.5 bg-[#071128] border-b border-blue-900/70 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5 text-amber-300"/>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-bold text-white">Painel de Plantonistas</h2>
                <span className="text-[10px] font-bold bg-blue-600 text-white px-2 py-0.5 rounded-full">
                  {areaAtual?.nome || 'Operação'}
                </span>
                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                    podeEditar
                      ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                      : 'bg-slate-700/40 border-slate-500/40 text-slate-300'
                  }`}
                >
                  {podeEditar ? 'Gestão / Edição' : 'Visualizador'}
                </span>
              </div>
              <p className="text-[11px] text-blue-300/70">
                Controle mensal de sobreaviso e escala de fim de semana
              </p>
            </div>
          </div>

          {/* Seletor de Mês/Ano + Exportar + Fechar */}
          <div className="flex items-center gap-2">
            <div className="flex items-center bg-[#060d1f] border border-blue-800/80 rounded-xl px-1.5 py-1">
              <button
                type="button"
                onClick={() => alterarCompetencia(-1)}
                className="p-1.5 rounded-lg hover:bg-blue-950 text-blue-200"
              >
                <ChevronLeft className="w-4 h-4"/>
              </button>
              <span className="text-xs font-bold text-white px-3 min-w-[130px] text-center">
                {MESES_NOMES[competencia.mes]} / {competencia.ano}
              </span>
              <button
                type="button"
                onClick={() => alterarCompetencia(1)}
                className="p-1.5 rounded-lg hover:bg-blue-950 text-blue-200"
              >
                <ChevronRight className="w-4 h-4"/>
              </button>
            </div>

            <button
              type="button"
              onClick={exportarCSV}
              className="flex items-center gap-1.5 bg-[#0f2046] hover:bg-blue-900/70 border border-blue-800/70 text-blue-100 text-xs font-medium px-3 py-2 rounded-xl"
            >
              <Download className="w-3.5 h-3.5"/> <span className="hidden sm:inline">CSV</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-[#0f2046] hover:bg-rose-950/70 text-blue-200 hover:text-rose-200 border border-blue-800/70"
            >
              <X className="w-4 h-4"/>
            </button>
          </div>
        </div>

        {/* Navegação de Abas */}
        <div className="px-4 sm:px-6 pt-2.5 bg-[#08132e] border-b border-blue-900/60 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setAbaAtiva('grade')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-t-xl text-xs font-semibold border-b-2 transition ${
              abaAtiva === 'grade'
                ? 'bg-[#0b1736] text-amber-300 border-amber-400'
                : 'text-blue-300/70 border-transparent hover:text-white'
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5"/> Grade Mensal
          </button>

          {podeEditar && (
            <>
              <button
                type="button"
                onClick={() => setAbaAtiva('ficha')}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-t-xl text-xs font-semibold border-b-2 transition ${
                  abaAtiva === 'ficha'
                    ? 'bg-[#0b1736] text-cyan-300 border-cyan-400'
                    : 'text-blue-300/70 border-transparent hover:text-white'
                }`}
              >
                <Calendar className="w-3.5 h-3.5"/> Ficha & Calendário
              </button>

              <button
                type="button"
                onClick={() => setAbaAtiva('equipe')}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-t-xl text-xs font-semibold border-b-2 transition ${
                  abaAtiva === 'equipe'
                    ? 'bg-[#0b1736] text-emerald-300 border-emerald-400'
                    : 'text-blue-300/70 border-transparent hover:text-white'
                }`}
              >
                <Users className="w-3.5 h-3.5"/> Equipe & Cabeçalho
              </button>
            </>
          )}

          {isMasterAdmin && (
            <button
              type="button"
              onClick={() => setAbaAtiva('permissoes')}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-t-xl text-xs font-semibold border-b-2 transition ${
                abaAtiva === 'permissoes'
                  ? 'bg-[#0b1736] text-purple-300 border-purple-400'
                  : 'text-blue-300/70 border-transparent hover:text-white'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5"/> Liberação Individual
            </button>
          )}
        </div>

        {/* Alertas de Feedback */}
        {erroMsg && (
          <div className="mx-5 mt-3 p-3 rounded-xl bg-rose-950/80 border border-rose-500/50 text-rose-200 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0"/>
            <span>{erroMsg}</span>
          </div>
        )}
        {sucessoMsg && (
          <div className="mx-5 mt-3 p-3 rounded-xl bg-emerald-950/80 border border-emerald-500/50 text-emerald-200 text-xs flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-400 shrink-0"/>
            <span>{sucessoMsg}</span>
          </div>
        )}

        {/* Corpo Principal */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-4">
          {abaAtiva === 'grade' && (
            <div className="space-y-3">
              {/* Título Estilo Planilha */}
              <div className="text-center py-2 bg-[#071128] border border-blue-900/60 rounded-xl">
                <h3 className="text-sm sm:text-base font-extrabold italic tracking-wide text-white uppercase">
                  {tituloForm}
                </h3>
                <p className="text-xs font-semibold italic text-amber-300 mt-0.5">
                  {MESES_NOMES[competencia.mes]} / {competencia.ano}
                </p>
              </div>

              {carregando ? (
                <div className="py-10 text-center text-xs text-blue-300/70">
                  Carregando escala de plantonistas...
                </div>
              ) : membrosForm.length === 0 ? (
                <div className="py-10 text-center bg-[#071128] border border-blue-900/60 rounded-xl space-y-2">
                  <p className="text-xs text-blue-200">
                    Nenhum plantonista cadastrado nesta área.
                  </p>
                  {podeEditar && (
                    <button
                      type="button"
                      onClick={() => setAbaAtiva('equipe')}
                      className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold px-3.5 py-2 rounded-xl"
                    >
                      <Plus className="w-3.5 h-3.5"/> Cadastrar Plantonistas
                    </button>
                  )}
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-slate-400/40 shadow-lg">
                  <table className="w-full border-collapse text-xs">
                    <thead>
                      <tr>
                        <th
                          rowSpan={2}
                          className="sticky left-0 z-20 bg-[#071128] text-blue-200 font-bold px-3 py-2 border border-slate-500/40 min-w-[95px] text-center"
                        >
                          Cargo
                        </th>
                        <th
                          rowSpan={2}
                          className="sticky left-[95px] z-20 bg-[#071128] text-white font-bold px-3 py-2 border border-slate-500/40 min-w-[190px] text-left"
                        >
                          Colaborador
                        </th>
                        {diasMes.map((d) => (
                          <th
                            key={d.diaPad}
                            className="bg-[#facc15] text-slate-950 font-extrabold px-1.5 py-1.5 border border-slate-600/60 min-w-[32px] text-center"
                          >
                            {d.diaPad}
                          </th>
                        ))}
                      </tr>
                      <tr>
                        {diasMes.map((d) => (
                          <th
                            key={`sem-${d.diaPad}`}
                            className={`px-1 py-1 border border-slate-600/50 text-[10px] font-semibold text-center ${
                              d.fimDeSemana
                                ? 'bg-[#fef08a] text-slate-900'
                                : 'bg-[#fef9c3] text-slate-800'
                            }`}
                          >
                            {d.semanaCurto}
                          </th>
                        ))}
                      </tr>
                    </thead>

                    <tbody>
                      {membrosForm.map((membro) => (
                        <tr key={membro.id} className="bg-white text-slate-900 hover:bg-slate-100">
                          <td className="sticky left-0 z-10 bg-slate-100 font-semibold text-slate-800 px-3 py-2 border border-slate-400/70 text-center">
                            {membro.cargo}
                          </td>
                          <td className="sticky left-[95px] z-10 bg-white font-semibold text-slate-900 px-3 py-2 border border-slate-400/70 whitespace-nowrap">
                            {membro.nome}
                          </td>
                          {diasMes.map((d) => {
                            const marcado = mapaPlantoes[`${membro.id}_${d.diaPad}`] === 'P';
                            return (
                              <td
                                key={`${membro.id}-${d.diaPad}`}
                                onClick={() => alternarCelula(membro.id, d.dia)}
                                title={
                                  podeEditar
                                    ? `Clique para alternar plantão de ${membro.nome} no dia ${d.diaPad}`
                                    : `${membro.nome} - Dia ${d.diaPad}`
                                }
                                className={`border border-slate-400/70 text-center font-extrabold text-xs py-2 select-none ${
                                  podeEditar ? 'cursor-pointer hover:bg-amber-200/70' : ''
                                } ${marcado ? 'bg-amber-100 text-slate-950' : ''}`}
                              >
                                {marcado ? 'P' : ''}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Legenda Inferior Estilo Planilha */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#071128] border border-blue-900/60 rounded-xl text-[11px] font-bold text-amber-300">
                <span>{legendaForm}</span>
                {podeEditar && (
                  <span className="text-[11px] font-normal text-blue-200/75">
                    Dica: clique diretamente nas células da grade para marcar ou remover &ldquo;P&rdquo;.
                  </span>
                )}
              </div>
            </div>
          )}

          {/* === FIM DA PARTE 1 — COLE A PARTE 2 LOGO ABAIXO === */}
{/* ABA 2: FICHA DE LANÇAMENTO + CALENDÁRIO INTERATIVO */}
          {abaAtiva === 'ficha' && podeEditar && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Ficha de Registro */}
              <form
                onSubmit={aplicarLancamentoFicha}
                className="lg:col-span-5 bg-[#071128] border border-blue-900/70 rounded-2xl p-4 sm:p-5 space-y-4"
              >
                <div className="flex items-center justify-between border-b border-blue-900/60 pb-2.5">
                  <h4 className="text-xs sm:text-sm font-bold text-cyan-300 uppercase tracking-wide">
                    Ficha de Lançamento de Plantão
                  </h4>
                  <span className="text-[11px] text-blue-300/70">
                    {pad2(competencia.mes + 1)}/{competencia.ano}
                  </span>
                </div>

                {membrosForm.length === 0 ? (
                  <p className="text-xs text-amber-300">
                    Cadastre ao menos um colaborador na aba &ldquo;Equipe &amp; Cabeçalho&rdquo; antes de lançar.
                  </p>
                ) : (
                  <>
                    <div>
                      <label className="block text-[11px] font-semibold text-blue-200 mb-1">
                        Colaborador
                      </label>
                      <select
                        value={fichaColabId}
                        onChange={(e) => setFichaColabId(e.target.value)}
                        className="w-full bg-[#0b1736] border border-blue-800/80 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
                      >
                        {membrosForm.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.nome}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-blue-200 mb-1">
                        Cargo / Especialidade
                      </label>
                      <div className="w-full bg-[#060d1f] border border-blue-900/70 rounded-xl px-3 py-2 text-xs font-semibold text-amber-300">
                        {colaboradorFicha?.cargo || '—'}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-semibold text-blue-200 mb-1">
                          Dia
                        </label>
                        <select
                          value={fichaDia}
                          onChange={(e) => setFichaDia(Number(e.target.value))}
                          className="w-full bg-[#0b1736] border border-blue-800/80 rounded-xl px-2.5 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
                        >
                          {diasMes.map((d) => (
                            <option key={d.dia} value={d.dia}>
                              {d.diaPad}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-blue-200 mb-1">
                          Mês
                        </label>
                        <select
                          value={competencia.mes}
                          onChange={(e) => {
                            const novoMes = Number(e.target.value);
                            if (pendenteSalvarGrade && !confirm('Trocar o mês descartará alterações não salvas. Continuar?')) {
                              return;
                            }
                            setCompetencia((prev) => ({ ...prev, mes: novoMes }));
                          }}
                          className="w-full bg-[#0b1736] border border-blue-800/80 rounded-xl px-2.5 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
                        >
                          {MESES_NOMES.map((nomeMes, idx) => (
                            <option key={nomeMes} value={idx}>
                              {nomeMes}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-blue-200 mb-1">
                          Ano
                        </label>
                        <input
                          type="number"
                          min={2024}
                          max={2035}
                          value={competencia.ano}
                          onChange={(e) => {
                            const novoAno = Number(e.target.value);
                            if (novoAno >= 2024 && novoAno <= 2035) {
                              setCompetencia((prev) => ({ ...prev, ano: novoAno }));
                            }
                          }}
                          className="w-full bg-[#0b1736] border border-blue-800/80 rounded-xl px-2.5 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-blue-200 mb-1">
                        Dia da Semana
                      </label>
                      <div className="w-full bg-[#060d1f] border border-blue-900/70 rounded-xl px-3 py-2 text-xs font-semibold text-cyan-300">
                        {infoDiaFicha?.semanaLongo || '—'}
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-blue-200 mb-1">
                        Situação no Dia
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setFichaStatus('P')}
                          className={`py-2 px-3 rounded-xl text-xs font-bold border transition ${
                            fichaStatus === 'P'
                              ? 'bg-amber-400 text-slate-950 border-amber-300'
                              : 'bg-[#0b1736] text-blue-200 border-blue-800/80 hover:border-amber-400/50'
                          }`}
                        >
                          De Plantão (P)
                        </button>
                        <button
                          type="button"
                          onClick={() => setFichaStatus('')}
                          className={`py-2 px-3 rounded-xl text-xs font-bold border transition ${
                            fichaStatus === ''
                              ? 'bg-slate-600 text-white border-slate-400'
                              : 'bg-[#0b1736] text-blue-200 border-blue-800/80 hover:border-slate-500'
                          }`}
                        >
                          Sem Plantão
                        </button>
                      </div>
                    </div>

                    <div className="pt-2 flex flex-col sm:flex-row gap-2">
                      <button
                        type="submit"
                        className="flex-1 flex items-center justify-center gap-1.5 bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold py-2.5 px-3 rounded-xl"
                      >
                        <Check className="w-3.5 h-3.5"/> Aplicar Dia na Grade
                      </button>
                      <button
                        type="button"
                        onClick={aplicarBlocoFimDeSemana}
                        title="Marca 4 dias seguidos a partir do dia selecionado (ex.: Sex a Seg)"
                        className="flex items-center justify-center gap-1.5 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 text-xs font-semibold py-2.5 px-3 rounded-xl"
                      >
                        + Bloco 4 dias
                      </button>
                    </div>
                  </>
                )}
              </form>

              {/* Calendário Interativo */}
              <div className="lg:col-span-7 bg-[#071128] border border-blue-900/70 rounded-2xl p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-blue-900/60 pb-2.5">
                  <div>
                    <h4 className="text-xs sm:text-sm font-bold text-white">
                      Calendário — {MESES_NOMES[competencia.mes]} {competencia.ano}
                    </h4>
                    <p className="text-[11px] text-blue-300/70">
                      Clique em qualquer dia para selecionar na ficha ao lado
                    </p>
                  </div>
                  {colaboradorFicha && (
                    <span className="text-[11px] font-semibold bg-amber-500/15 border border-amber-400/40 text-amber-200 px-2.5 py-1 rounded-lg">
                      Visualizando: {colaboradorFicha.nome}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-7 gap-1.5 text-center">
                  {DIAS_SEMANA_CURTO.map((diaSem) => (
                    <div
                      key={diaSem}
                      className="text-[11px] font-bold text-blue-300/80 py-1 uppercase"
                    >
                      {diaSem}
                    </div>
                  ))}

                  {Array.from({
                    length: new Date(competencia.ano, competencia.mes, 1).getDay(),
                  }).map((_, idx) => (
                    <div key={`vazio-${idx}`} className="h-12 rounded-xl bg-[#050b1a]/50"/>
                  ))}

                  {diasMes.map((d) => {
                    const selecionado = Number(fichaDia) === d.dia;
                    const dePlantaoColab =
                      fichaColabId && mapaPlantoes[`${fichaColabId}_${d.diaPad}`] === 'P';
                    const totalDia = membrosForm.filter(
                      (m) => mapaPlantoes[`${m.id}_${d.diaPad}`] === 'P'
                    ).length;

                    return (
                      <button
                        key={`cal-${d.diaPad}`}
                        type="button"
                        onClick={() => {
                          setFichaDia(d.dia);
                          setFichaStatus(dePlantaoColab ? '' : 'P');
                        }}
                        className={`h-12 rounded-xl border flex flex-col items-center justify-center relative transition ${
                          selecionado
                            ? 'ring-2 ring-cyan-400 border-cyan-400 bg-cyan-950/60'
                            : dePlantaoColab
                            ? 'bg-amber-400/20 border-amber-400/70 text-amber-200'
                            : 'bg-[#0b1736] border-blue-900/70 text-blue-100 hover:border-blue-600'
                        }`}
                      >
                        <span className="text-xs font-bold">{d.diaPad}</span>
                        {dePlantaoColab ? (
                          <span className="text-[10px] font-extrabold text-amber-300">P</span>
                        ) : totalDia > 0 ? (
                          <span className="text-[9px] text-blue-300/70">{totalDia} plat.</span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>

                {/* Resumo dos Plantonistas do Dia Selecionado */}
                {infoDiaFicha && (
                  <div className="p-3 rounded-xl bg-[#0b1736] border border-blue-900/70 text-xs">
                    <p className="font-semibold text-blue-200 mb-1.5">
                      Escalados em {infoDiaFicha.diaPad}/{pad2(competencia.mes + 1)} ({infoDiaFicha.semanaLongo}):
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {membrosForm.filter((m) => mapaPlantoes[`${m.id}_${infoDiaFicha.diaPad}`] === 'P')
                        .length === 0 ? (
                        <span className="text-blue-300/60 text-[11px]">
                          Nenhum colaborador marcado neste dia.
                        </span>
                      ) : (
                        membrosForm
                          .filter((m) => mapaPlantoes[`${m.id}_${infoDiaFicha.diaPad}`] === 'P')
                          .map((m) => (
                            <span
                              key={`resumo-${m.id}`}
                              className="inline-flex items-center gap-1 bg-amber-400/20 border border-amber-400/40 text-amber-200 px-2.5 py-0.5 rounded-full text-[11px] font-semibold"
                            >
                              {m.nome} ({m.cargo})
                            </span>
                          ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ABA 3: EQUIPE & CABEÇALHO */}
          {abaAtiva === 'equipe' && podeEditar && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Configuração de Título e Legenda */}
              <div className="lg:col-span-5 bg-[#071128] border border-blue-900/70 rounded-2xl p-4 sm:p-5 space-y-4">
                <h4 className="text-xs sm:text-sm font-bold text-emerald-300 uppercase tracking-wide border-b border-blue-900/60 pb-2.5">
                  Cabeçalho &amp; Legenda da Planilha
                </h4>

                <div>
                  <label className="block text-[11px] font-semibold text-blue-200 mb-1">
                    Título do Quadro
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={tituloForm}
                    onChange={(e) => setTituloForm(e.target.value)}
                    className="w-full bg-[#0b1736] border border-blue-800/80 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-400"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-blue-200 mb-1">
                    Legenda de Horário (Rodapé)
                  </label>
                  <textarea
                    rows={3}
                    maxLength={200}
                    value={legendaForm}
                    onChange={(e) => setLegendaForm(e.target.value)}
                    className="w-full bg-[#0b1736] border border-blue-800/80 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-400"
                  />
                </div>

                <button
                  type="button"
                  onClick={handlePersistirEquipe}
                  disabled={salvando}
                  className="w-full flex items-center justify-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold py-2.5 px-4 rounded-xl"
                >
                  <Save className="w-3.5 h-3.5"/>
                  {salvando ? 'Salvando...' : 'Salvar Equipe e Cabeçalho'}
                </button>
              </div>

              {/* Cadastro de Plantonistas */}
              <div className="lg:col-span-7 bg-[#071128] border border-blue-900/70 rounded-2xl p-4 sm:p-5 space-y-4">
                <h4 className="text-xs sm:text-sm font-bold text-white uppercase tracking-wide border-b border-blue-900/60 pb-2.5">
                  Colaboradores da Escala de Plantão ({membrosForm.length})
                </h4>

                <form onSubmit={handleSalvarMembroForm} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <input
                    type="text"
                    placeholder="Nome completo do colaborador"
                    value={novoNome}
                    onChange={(e) => setNovoNome(e.target.value)}
                    className="sm:col-span-6 bg-[#0b1736] border border-blue-800/80 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-400"
                  />
                  <input
                    type="text"
                    placeholder="Cargo / Frente (ex.: Rede, Infra)"
                    value={novoCargo}
                    onChange={(e) => setNovoCargo(e.target.value)}
                    className="sm:col-span-4 bg-[#0b1736] border border-blue-800/80 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-400"
                  />
                  <button
                    type="submit"
                    className="sm:col-span-2 flex items-center justify-center gap-1 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold py-2 px-3 rounded-xl"
                  >
                    {editandoId ? <Check className="w-3.5 h-3.5"/> : <Plus className="w-3.5 h-3.5"/>}
                    {editandoId ? 'OK' : 'Add'}
                  </button>
                </form>

                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {membrosForm.length === 0 ? (
                    <p className="text-xs text-blue-300/60 py-4 text-center">
                      Nenhum colaborador adicionado ainda.
                    </p>
                  ) : (
                    membrosForm.map((m) => (
                      <div
                        key={m.id}
                        className="flex items-center justify-between gap-2 bg-[#0b1736] border border-blue-900/70 rounded-xl px-3 py-2"
                      >
                        <div>
                          <p className="text-xs font-bold text-white">{m.nome}</p>
                          <p className="text-[11px] text-amber-300">{m.cargo}</p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditandoId(m.id);
                              setNovoNome(m.nome);
                              setNovoCargo(m.cargo);
                            }}
                            className="p-1.5 rounded-lg bg-blue-950 hover:bg-blue-800 text-blue-200"
                            title="Editar"
                          >
                            <Edit3 className="w-3.5 h-3.5"/>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setMembrosForm((prev) => prev.filter((item) => item.id !== m.id))
                            }
                            className="p-1.5 rounded-lg bg-rose-950/70 hover:bg-rose-800 text-rose-200"
                            title="Remover"
                          >
                            <Trash2 className="w-3.5 h-3.5"/>
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ABA 4: LIBERAÇÃO INDIVIDUAL (EXCLUSIVO MASTER) */}
          {abaAtiva === 'permissoes' && isMasterAdmin && (
            <div className="bg-[#071128] border border-blue-900/70 rounded-2xl p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-blue-900/60 pb-3">
                <div>
                  <h4 className="text-xs sm:text-sm font-bold text-purple-300 uppercase tracking-wide">
                    Controle Individual de Acesso — {areaAtual?.nome || 'Operação'}
                  </h4>
                  <p className="text-[11px] text-blue-300/70">
                    Defina individualmente quem pode visualizar ou editar o painel de Plantonistas.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleSalvarPermissoes}
                  disabled={salvando}
                  className="flex items-center gap-1.5 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white text-xs font-bold px-4 py-2 rounded-xl"
                >
                  <Save className="w-3.5 h-3.5"/>
                  {salvando ? 'Salvando...' : 'Salvar Permissões'}
                </button>
              </div>

              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {usuariosAutorizados.filter((u) => u.role !== 'admin').length === 0 ? (
                  <p className="text-xs text-blue-300/60 py-6 text-center">
                    Nenhum usuário cadastrado na gestão de acessos.
                  </p>
                ) : (
                  usuariosAutorizados
                    .filter((u) => u.role !== 'admin')
                    .map((u) => {
                      const nivelAtual = permsForm[u.email] || 'nenhum';
                      return (
                        <div
                          key={u.email}
                          className="flex flex-wrap items-center justify-between gap-3 bg-[#0b1736] border border-blue-900/70 rounded-xl px-3.5 py-2.5"
                        >
                          <div>
                            <p className="text-xs font-bold text-white">{u.nome || u.email}</p>
                            <p className="text-[11px] text-blue-300/70">
                              {u.email} • Perfil base: {u.role}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setPermsForm((prev) => ({ ...prev, [u.email]: 'nenhum' }))
                              }
                              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border ${
                                nivelAtual === 'nenhum'
                                  ? 'bg-rose-600 text-white border-rose-400'
                                  : 'bg-[#071128] text-blue-300/70 border-blue-900/70'
                              }`}
                            >
                              <Lock className="w-3 h-3"/> Bloqueado
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                setPermsForm((prev) => ({ ...prev, [u.email]: 'visualizar' }))
                              }
                              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border ${
                                nivelAtual === 'visualizar'
                                  ? 'bg-cyan-600 text-white border-cyan-400'
                                  : 'bg-[#071128] text-blue-300/70 border-blue-900/70'
                              }`}
                            >
                              <Eye className="w-3 h-3"/> Visualizador
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                setPermsForm((prev) => ({ ...prev, [u.email]: 'editar' }))
                              }
                              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border ${
                                nivelAtual === 'editar'
                                  ? 'bg-emerald-600 text-white border-emerald-400'
                                  : 'bg-[#071128] text-blue-300/70 border-blue-900/70'
                              }`}
                            >
                              <Edit3 className="w-3 h-3"/> Gestão / Edição
                            </button>
                          </div>
                        </div>
                      );
                    })
                )}
              </div>
            </div>
          )}
        </div>

        {/* Rodapé de Ações */}
        <div className="px-4 sm:px-6 py-3 bg-[#071128] border-t border-blue-900/70 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-blue-300/75">
            {pendenteSalvarGrade ? (
              <span className="text-amber-300 font-semibold">
                ● Há alterações pendentes na grade deste mês.
              </span>
            ) : (
              <span>Escala sincronizada com o banco de dados.</span>
            )}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-[#0f2046] hover:bg-blue-900/60 border border-blue-800/70 text-blue-200 text-xs font-semibold"
            >
              Fechar
            </button>

            {podeEditar && (
              <button
                type="button"
                onClick={handleSalvarGrade}
                disabled={salvando}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold shadow-lg"
              >
                <Save className="w-3.5 h-3.5"/>
                {salvando ? 'Salvando...' : 'Salvar Escala do Mês'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}