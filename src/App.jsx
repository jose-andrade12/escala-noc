import React, { useState, useEffect, useMemo, useRef } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  ChevronLeft, ChevronRight, LogIn, LogOut, CalendarPlus, Users,
  Download, Upload, Trash2, RefreshCw, Search, Shield, AlertTriangle,
  Laptop, Palmtree, Activity, Database
} from 'lucide-react';
import { auth, googleProvider, ADMIN_EMAILS } from './services/firebase';
import { useEscala } from './hooks/useEscala';
import {
  TURNOS, STATUS_CONFIG, calcularStatusDia, formatDateISO,
  avaliarDiaGeral, calcularKPIsMes
} from './utils/scheduleEngine';
import CoveragePanel from './components/CoveragePanel';
import EditModal from './components/EditModal';
import TeamModal from './components/TeamModal';

const DIAS_SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export default function App() {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [mesAtual, setMesAtual] = useState(() => {
    const hoje = new Date();
    return { ano: hoje.getFullYear(), mes: hoje.getMonth() };
  });
  const [dataInspecao, setDataInspecao] = useState(() => formatDateISO(new Date()));
  const [filtroTurno, setFiltroTurno] = useState('todos');
  const [buscaAnalista, setBuscaAnalista] = useState('');
  const [apenasAlertas, setApenasAlertas] = useState(false);
  const [modalEdicao, setModalEdicao] = useState(null);
  const [modalEquipe, setModalEquipe] = useState(false);
  const [atualizando, setAtualizando] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
  }, []);

  const isAdmin = Boolean(user && ADMIN_EMAILS.includes(user.email));
  const {
    equipe, excecoesMap, loading, erroFirebase,
    salvarExcecao, removerExcecao, lancarPeriodo, limparExcecoesMes,
    salvarMembroEquipe, removerMembroEquipe, popularEquipeInicial, restaurarBackupJSON
  } = useEscala(user);

  const diasDoMes = useMemo(() => {
    const total = new Date(mesAtual.ano, mesAtual.mes + 1, 0).getDate();
    return Array.from({ length: total }, (_, i) => {
      const d = new Date(mesAtual.ano, mesAtual.mes, i + 1);
      const iso = formatDateISO(d);
      const resumo = avaliarDiaGeral(equipe, iso, excecoesMap);
      return {
        dia: i + 1,
        semana: DIAS_SEMANA[d.getDay()],
        fimDeSemana: d.getDay() === 0 || d.getDay() === 6,
        iso,
        cobertura: resumo,
      };
    });
  }, [mesAtual, equipe, excecoesMap]);

  const diasFiltrados = useMemo(() => {
    if (!apenasAlertas) return diasDoMes;
    return diasDoMes.filter((d) => d.cobertura.nivel !== 'verde');
  }, [diasDoMes, apenasAlertas]);

  const kpis = useMemo(() => calcularKPIsMes(diasDoMes, equipe, excecoesMap), [diasDoMes, equipe, excecoesMap]);

  const gruposTurnos = useMemo(() => {
    const turnosBase = filtroTurno === 'todos' ? TURNOS : TURNOS.filter((t) => t.id === filtroTurno);
    return turnosBase
      .map((t) => {
        const membros = equipe.filter(
          (a) =>
            a.turno === t.id &&
            a.nome.toLowerCase().includes(buscaAnalista.trim().toLowerCase())
        );
        return { ...t, membros };
      })
      .filter((g) => g.membros.length > 0);
  }, [equipe, filtroTurno, buscaAnalista]);

  const analistasVisiveis = useMemo(() => gruposTurnos.flatMap((g) => g.membros), [gruposTurnos]);

  const exportarCSV = () => {
    const cabecalho = ['Dia', 'Semana', 'Cobertura_Min', ...analistasVisiveis.map((a) => a.nome)];
    const linhas = diasDoMes.map((d) => [
      d.dia,
      d.semana,
      `${d.cobertura.menorAtivos}/${d.cobertura.totalTurnoMenor}`,
      ...analistasVisiveis.map((a) => calcularStatusDia(a, d.iso, excecoesMap).status),
    ]);
    const csv = [cabecalho, ...linhas].map((l) => l.join(';')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `escala-noc-${mesAtual.ano}-${String(mesAtual.mes + 1).padStart(2, '0')}.csv`;
    link.click();
  };

  const exportarJSON = () => {
    const payload = {
      exportadoEm: new Date().toISOString(),
      equipe,
      excecoes: excecoesMap,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `backup-escala-noc-${formatDateISO(new Date())}.json`;
    link.click();
  };

  const handleImportarJSON = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const dados = JSON.parse(ev.target.result);
        await restaurarBackupJSON(dados);
        alert('Backup restaurado com sucesso!');
      } catch {
        alert('Arquivo JSON inválido.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleAtualizarTela = () => {
    setAtualizando(true);
    setDataInspecao(formatDateISO(new Date()));
    setTimeout(() => setAtualizando(false), 500);
  };

  if (!authReady) {
    return <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center">Carregando...</div>;
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 max-w-sm w-full text-center shadow-2xl">
          <Shield className="w-12 h-12 text-indigo-400 mx-auto mb-4" />
          <h1 className="text-xl font-bold text-white mb-2">Gestão de Escala 4x2 • NOC 24x7</h1>
          <p className="text-sm text-slate-400 mb-6">
            Entre com sua conta Google corporativa para acessar ou gerenciar os turnos.
          </p>
          <button
            onClick={() => signInWithPopup(auth, googleProvider)}
            className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white font-medium py-2.5 px-4 rounded-xl transition"
          >
            <LogIn className="w-4 h-4" /> Entrar com Google
          </button>
        </div>
      </div>
    );
  }

  const nomeMes = new Date(mesAtual.ano, mesAtual.mes, 1).toLocaleDateString('pt-BR', { month: 'long' });

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-3 md:p-5">
      {/* Barra Superior */}
      <header className="flex flex-wrap items-center justify-between gap-3 mb-5 bg-slate-900/90 border border-slate-800 rounded-2xl px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600/20 border border-indigo-500/40 flex items-center justify-center">
            <Shield className="w-5 h-5 text-indigo-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base md:text-lg font-bold text-white">Gestão de Escala 4x2</h1>
              <span className="text-[10px] font-bold bg-indigo-600 text-white px-2 py-0.5 rounded-full">NOC 24×7</span>
            </div>
            <p className="text-[11px] text-slate-400">
              Monitoramento & Observabilidade • {isAdmin ? 'Gestor (Edição)' : 'Visualização'}
            </p>
          </div>
        </div>

        {/* Seletor de Mês e Ano */}
        <div className="flex items-center gap-1.5 bg-slate-950 border border-slate-800 rounded-xl px-2 py-1">
          <button
            onClick={() => setMesAtual((m) => (m.mes === 0 ? { ano: m.ano - 1, mes: 11 } : { ...m, mes: m.mes - 1 }))}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-xs font-semibold capitalize px-3 min-w-[125px] text-center">
            {nomeMes} {mesAtual.ano}
          </span>
          <button
            onClick={() => setMesAtual((m) => (m.mes === 11 ? { ano: m.ano + 1, mes: 0 } : { ...m, mes: m.mes + 1 }))}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Botões de Ação */}
        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && equipe.length === 0 && !loading && (
            <button
              onClick={popularEquipeInicial}
              className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium px-3 py-2 rounded-xl"
            >
              <Database className="w-3.5 h-3.5" /> Importar Padrão (14)
            </button>
          )}

          {isAdmin && (
            <>
              <button
                onClick={() => setModalEdicao({ modo: 'lote', data: dataInspecao })}
                className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium px-3 py-2 rounded-xl"
              >
                <CalendarPlus className="w-3.5 h-3.5" /> Lançar Férias/Ausência
              </button>

              <button
                onClick={() => setModalEquipe(true)}
                className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium px-3 py-2 rounded-xl border border-slate-700"
              >
                <Users className="w-3.5 h-3.5" /> Gerenciar Equipe
              </button>

              <button
                onClick={() => {
                  if (confirm(`Limpar todas as alterações manuais de ${nomeMes}/${mesAtual.ano} e voltar ao ciclo automático 4x2?`)) {
                    limparExcecoesMes(mesAtual.ano, mesAtual.mes);
                  }
                }}
                title="Limpar exceções manuais do mês"
                className="flex items-center gap-1.5 bg-slate-800 hover:bg-rose-950/60 hover:text-rose-300 hover:border-rose-800 text-slate-300 text-xs font-medium px-3 py-2 rounded-xl border border-slate-700 transition"
              >
                <Trash2 className="w-3.5 h-3.5" /> Limpar Mês
              </button>
            </>
          )}

          <button
            onClick={handleAtualizarTela}
            title="Atualizar visão para hoje"
            className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium px-3 py-2 rounded-xl border border-slate-700"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-indigo-400 ${atualizando ? 'animate-spin' : ''}`} /> Atualizar
          </button>

          <button
            onClick={exportarCSV}
            className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium px-3 py-2 rounded-xl border border-slate-700"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>

          <button
            onClick={exportarJSON}
            title="Baixar Backup JSON"
            className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium px-3 py-2 rounded-xl border border-slate-700"
          >
            <Database className="w-3.5 h-3.5" /> Backup
          </button>

          {isAdmin && (
            <>
              <input ref={fileInputRef} type="file" accept=".json" onChange={handleImportarJSON} className="hidden" />
              <button
                onClick={() => fileInputRef.current?.click()}
                title="Restaurar Backup JSON"
                className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl border border-slate-700"
              >
                <Upload className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          <button
            onClick={() => signOut(auth)}
            title="Sair"
            className="p-2 bg-slate-950 hover:bg-slate-800 text-slate-400 rounded-xl border border-slate-800"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {erroFirebase && (
        <div className="mb-4 p-3 rounded-xl bg-rose-950/60 border border-rose-500/50 text-rose-200 text-xs">
          {erroFirebase}
        </div>
      )}

      {/* Visão Agora */}
      <CoveragePanel dataSelecionada={dataInspecao} equipe={equipe} excecoesMap={excecoesMap} />

      {/* 4 Cards de KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 mb-5">
        <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Dias c/ Alerta (24×7)</p>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-bold text-white">{kpis.diasAlertaTotal}</span>
              <span className="text-xs text-slate-400">
                <strong className="text-rose-400">{kpis.diasCritico} crítico</strong> • {kpis.diasAtencao} atenção
              </span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center">
            <AlertTriangle className="w-5 h-5 text-amber-400" />
          </div>
        </div>

        <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Presencial vs. Home</p>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-2xl font-bold text-white">{kpis.percHome}%</span>
                <span className="text-xs text-purple-400 font-medium">Home Office</span>
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-center">
              <Laptop className="w-5 h-5 text-purple-400" />
            </div>
          </div>
          <div className="w-full h-1.5 bg-emerald-500/40 rounded-full mt-2.5 overflow-hidden flex justify-end">
            <div className="bg-purple-400 h-full" style={{ width: `${kpis.percHome}%` }} />
          </div>
        </div>

        <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Férias & Compensações</p>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-bold text-white">{kpis.totalAusenciasEsp}</span>
              <span className="text-xs text-slate-400">
                {kpis.totalFerias} férias • {kpis.totalCompensando} comp.
              </span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-pink-500/10 border border-pink-500/30 flex items-center justify-center">
            <Palmtree className="w-5 h-5 text-pink-400" />
          </div>
        </div>

        <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Média Ativos / Turno</p>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-bold text-white">{kpis.mediaAtivos}</span>
              <span className="text-xs text-emerald-400 font-medium">analistas/dia</span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center">
            <Activity className="w-5 h-5 text-emerald-400" />
          </div>
        </div>
      </section>

      {/* Barra de Filtros, Busca e Legenda */}
      <section className="bg-slate-900/70 border border-slate-800 rounded-2xl p-3.5 mb-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'todos', label: 'Todos' },
              { id: 'manha', label: 'Manhã (06h-15h)' },
              { id: 'tarde', label: 'Tarde (14h-23h)' },
              { id: 'noite', label: 'Noite (22h-07h)' },
              { id: 'comercial', label: 'Comercial (08h-17h)' },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setFiltroTurno(t.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition ${
                  filtroTurno === t.id
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-800/90 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar analista..."
                value={buscaAnalista}
                onChange={(e) => setBuscaAnalista(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-slate-500"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={apenasAlertas}
                onChange={(e) => setApenasAlertas(e.target.checked)}
                className="rounded border-slate-700 bg-slate-950 text-indigo-600"
              />
              Apenas dias c/ alerta
            </label>
          </div>
        </div>

        {/* Legenda de Status e Cobertura */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80 text-[11px]">
          <div className="flex flex-wrap items-center gap-1.5">
            {Object.entries(STATUS_CONFIG).map(([nome, cfg]) => (
              <span key={nome} className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border ${cfg.badge}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
                {nome}
              </span>
            ))}
          </div>

          <div className="flex items-center gap-3 text-slate-400">
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-400" /> 3-4 ativos</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-400" /> 2 ativos</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-rose-400" /> 0-1 ativo</span>
          </div>
        </div>
      </section>

      {/* Grade Mensal Agrupada por Turno */}
      <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/50">
        <table className="w-full text-xs border-collapse">
          <thead>
            {/* Linha 1: Cabeçalhos Agrupados de Turno */}
            <tr className="border-b border-slate-800">
              <th rowSpan={2} className="sticky left-0 z-20 bg-slate-950 px-3 py-3 text-left text-[11px] font-bold text-slate-400 min-w-[85px] border-r border-slate-800">
                DIA / SEM
              </th>
              <th rowSpan={2} className="bg-slate-950 px-2.5 py-3 text-center text-[11px] font-bold text-slate-400 min-w-[72px] border-r border-slate-800">
                COBERT.
              </th>
              {gruposTurnos.map((g) => (
                <th
                  key={g.id}
                  colSpan={g.membros.length}
                  className={`px-3 py-2 text-center text-[11px] font-bold tracking-wider border-r border-slate-800 ${g.corHeader}`}
                >
                  {g.header}
                </th>
              ))}
            </tr>

            {/* Linha 2: Nomes dos Analistas */}
            <tr className="bg-slate-950 border-b border-slate-800">
              {analistasVisiveis.map((a) => (
                <th key={a.id} className="px-2 py-2.5 text-center border-r border-slate-800/80 min-w-[110px]">
                  <div className="font-bold text-slate-100 truncate">{a.nome}</div>
                  <div className="text-[10px] text-slate-400 font-normal">
                    {a.escala} • {a.cargo || 'Analista NOC'}
                  </div>
                </th>
              ))}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-800/60">
            {diasFiltrados.map((d) => {
              const selecionado = d.iso === dataInspecao;
              const dotCobertura =
                d.cobertura.nivel === 'verde'
                  ? 'bg-emerald-400'
                  : d.cobertura.nivel === 'amarelo'
                  ? 'bg-amber-400'
                  : 'bg-rose-400';

              return (
                <tr
                  key={d.iso}
                  className={`${selecionado ? 'bg-indigo-950/35' : d.fimDeSemana ? 'bg-slate-900/60' : 'hover:bg-slate-900/40'}`}
                >
                  <td
                    onClick={() => setDataInspecao(d.iso)}
                    className={`sticky left-0 z-10 px-3 py-2 font-medium cursor-pointer border-r border-slate-800 ${
                      selecionado ? 'bg-indigo-900/90 text-white' : 'bg-slate-950 text-slate-300'
                    }`}
                  >
                    <span className="font-bold">{String(d.dia).padStart(2, '0')}</span>{' '}
                    <span className={d.fimDeSemana ? 'text-amber-400' : 'text-slate-500'}>{d.semana}</span>
                  </td>

                  <td
                    onClick={() => setDataInspecao(d.iso)}
                    className="px-2 py-2 text-center border-r border-slate-800 cursor-pointer font-mono text-[11px]"
                  >
                    <span className="inline-flex items-center gap-1.5 text-slate-300">
                      <span className={`w-2 h-2 rounded-full ${dotCobertura}`} />
                      {d.cobertura.menorAtivos}/{d.cobertura.totalTurnoMenor}
                    </span>
                  </td>

                  {analistasVisiveis.map((a) => {
                    const info = calcularStatusDia(a, d.iso, excecoesMap);
                    const cfg = STATUS_CONFIG[info.status] || STATUS_CONFIG.Trabalhando;
                    return (
                      <td
                        key={a.id}
                        onClick={() =>
                          isAdmin &&
                          setModalEdicao({
                            modo: 'unico',
                            analista: a,
                            data: d.iso,
                            statusAtual: info.status,
                            obsAtual: info.obs,
                            manual: info.manual,
                          })
                        }
                        title={info.obs || info.status}
                        className={`px-1.5 py-1.5 text-center border-r border-slate-800/50 ${
                          isAdmin ? 'cursor-pointer hover:brightness-125' : ''
                        }`}
                      >
                        <span className={`inline-block w-full py-1 px-1.5 rounded-lg border text-[11px] font-medium relative ${cfg.badge}`}>
                          {info.status}
                          {info.manual && (
                            <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-white" />
                          )}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {modalEdicao && (
        <EditModal
          alvo={modalEdicao}
          equipe={equipe}
          onClose={() => setModalEdicao(null)}
          onSaveSingle={salvarExcecao}
          onRestore={removerExcecao}
          onSaveRange={lancarPeriodo}
        />
      )}

      {modalEquipe && (
        <TeamModal
          equipe={equipe}
          onClose={() => setModalEquipe(false)}
          onSaveMember={salvarMembroEquipe}
          onDeleteMember={removerMembroEquipe}
          onLoadDefault={popularEquipeInicial}
        />
      )}
    </div>
  );
}