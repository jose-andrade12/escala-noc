// src/App.jsx
import React, { useState, useEffect, useMemo } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  ChevronLeft, ChevronRight, LogIn, LogOut, CalendarPlus,
  Download, Database, Shield
} from 'lucide-react';
import { auth, googleProvider, ADMIN_EMAILS } from './services/firebase';
import { useEscala } from './hooks/useEscala';
import { TURNOS, STATUS_CONFIG, calcularStatusDia, formatDateISO } from './utils/scheduleEngine';
import CoveragePanel from './components/CoveragePanel';
import EditModal from './components/EditModal';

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
  const [modalAlvo, setModalAlvo] = useState(null);

  useEffect(() => {
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
  }, []);

  const isAdmin = Boolean(user && ADMIN_EMAILS.includes(user.email));
  const {
    equipe, excecoesMap, loading,
    salvarExcecao, removerExcecao, lancarPeriodo, popularEquipeInicial
  } = useEscala(user);

  const diasDoMes = useMemo(() => {
    const total = new Date(mesAtual.ano, mesAtual.mes + 1, 0).getDate();
    return Array.from({ length: total }, (_, i) => {
      const d = new Date(mesAtual.ano, mesAtual.mes, i + 1);
      return {
        dia: i + 1,
        semana: DIAS_SEMANA[d.getDay()],
        fimDeSemana: d.getDay() === 0 || d.getDay() === 6,
        iso: formatDateISO(d),
      };
    });
  }, [mesAtual]);

  const turnosVisiveis = filtroTurno === 'todos'
    ? TURNOS
    : TURNOS.filter((t) => t.id === filtroTurno);

  const analistasOrdenados = useMemo(() => {
    return turnosVisiveis.flatMap((t) =>
      equipe.filter((a) => a.turno === t.id).map((a) => ({ ...a, turnoLabel: t.label }))
    );
  }, [equipe, turnosVisiveis]);

  const exportarCSV = () => {
    const cabecalho = ['Dia', 'Semana', ...analistasOrdenados.map((a) => a.nome)];
    const linhas = diasDoMes.map((d) => [
      d.dia,
      d.semana,
      ...analistasOrdenados.map((a) => calcularStatusDia(a, d.iso, excecoesMap).status),
    ]);
    const csv = [cabecalho, ...linhas].map((l) => l.join(';')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `escala-noc-${mesAtual.ano}-${String(mesAtual.mes + 1).padStart(2, '0')}.csv`;
    link.click();
  };

  if (!authReady) {
    return <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center">Carregando...</div>;
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 max-w-sm w-full text-center">
          <Shield className="w-12 h-12 text-indigo-400 mx-auto mb-4" />
          <h1 className="text-xl font-bold text-white mb-2">Escala NOC 24x7 (4x2)</h1>
          <p className="text-sm text-slate-400 mb-6">
            Faça login com sua conta Google corporativa para visualizar ou gerenciar os turnos.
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

  const nomeMes = new Date(mesAtual.ano, mesAtual.mes, 1).toLocaleDateString('pt-BR', {
    month: 'long', year: 'numeric',
  });

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 md:p-6">
      {/* Cabeçalho */}
      <header className="flex flex-wrap items-center justify-between gap-4 mb-6 pb-4 border-b border-slate-800">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Gestão de Escala NOC 24x7</h1>
          <p className="text-xs text-slate-400">
            Ciclo Automático 4x2 • Perfil: <strong className="text-indigo-400">{isAdmin ? 'Gestor (Edição)' : 'Visualização'}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && equipe.length === 0 && !loading && (
            <button
              onClick={popularEquipeInicial}
              className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium px-3 py-2 rounded-lg"
            >
              <Database className="w-4 h-4" /> Importar Equipe Padrão (14)
            </button>
          )}

          {isAdmin && (
            <button
              onClick={() => setModalAlvo({ modo: 'lote', data: dataInspecao })}
              className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium px-3 py-2 rounded-lg"
            >
              <CalendarPlus className="w-4 h-4" /> Lançar Férias / Período
            </button>
          )}

          <button
            onClick={exportarCSV}
            className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium px-3 py-2 rounded-lg border border-slate-700"
          >
            <Download className="w-4 h-4" /> Exportar CSV
          </button>

          <button
            onClick={() => signOut(auth)}
            title="Sair"
            className="p-2 bg-slate-900 hover:bg-slate-800 text-slate-400 rounded-lg border border-slate-800"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Painel de Cobertura do Dia Selecionado */}
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs text-slate-400">
          Inspecionando cobertura do dia: <strong className="text-white">{dataInspecao.split('-').reverse().join('/')}</strong> (clique em qualquer dia na grade para alternar)
        </span>
      </div>
      <CoveragePanel dataSelecionada={dataInspecao} equipe={equipe} excecoesMap={excecoesMap} />

      {/* Controles de Mês e Filtro */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4 bg-slate-900/70 p-3 rounded-xl border border-slate-800">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setMesAtual((m) => (m.mes === 0 ? { ano: m.ano - 1, mes: 11 } : { ...m, mes: m.mes - 1 }))}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="font-semibold capitalize min-w-[150px] text-center text-sm">{nomeMes}</span>
          <button
            onClick={() => setMesAtual((m) => (m.mes === 11 ? { ano: m.ano + 1, mes: 0 } : { ...m, mes: m.mes + 1 }))}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[{ id: 'todos', label: 'Todos os Turnos' }, ...TURNOS].map((t) => (
            <button
              key={t.id}
              onClick={() => setFiltroTurno(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                filtroTurno === t.id
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Grade Mensal */}
      <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/40">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="bg-slate-900 border-b border-slate-800">
              <th className="sticky left-0 z-20 bg-slate-900 px-3 py-3 text-left text-slate-400 font-semibold min-w-[90px]">
                Dia
              </th>
              {analistasOrdenados.map((a) => (
                <th key={a.id} className="px-2 py-2.5 text-center border-l border-slate-800/80 min-w-[105px]">
                  <div className="font-bold text-slate-100 truncate">{a.nome}</div>
                  <div className="text-[10px] text-slate-400 font-normal">{a.turno.toUpperCase()}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {diasDoMes.map((d) => {
              const selecionado = d.iso === dataInspecao;
              return (
                <tr
                  key={d.iso}
                  className={`${selecionado ? 'bg-indigo-950/30' : d.fimDeSemana ? 'bg-slate-900/60' : 'hover:bg-slate-900/40'}`}
                >
                  <td
                    onClick={() => setDataInspecao(d.iso)}
                    className={`sticky left-0 z-10 px-3 py-2 font-medium cursor-pointer border-r border-slate-800 ${
                      selecionado ? 'bg-indigo-900/80 text-white' : 'bg-slate-950 text-slate-300'
                    }`}
                  >
                    <span className="font-bold">{String(d.dia).padStart(2, '0')}</span>{' '}
                    <span className={d.fimDeSemana ? 'text-amber-400' : 'text-slate-500'}>{d.semana}</span>
                  </td>

                  {analistasOrdenados.map((a) => {
                    const info = calcularStatusDia(a, d.iso, excecoesMap);
                    const cfg = STATUS_CONFIG[info.status] || STATUS_CONFIG.Trabalhando;
                    return (
                      <td
                        key={a.id}
                        onClick={() =>
                          isAdmin &&
                          setModalAlvo({
                            modo: 'unico',
                            analista: a,
                            data: d.iso,
                            statusAtual: info.status,
                            obsAtual: info.obs,
                            manual: info.manual,
                          })
                        }
                        title={info.obs || info.status}
                        className={`px-1.5 py-1.5 text-center border-l border-slate-800/50 ${
                          isAdmin ? 'cursor-pointer hover:brightness-125' : ''
                        }`}
                      >
                        <span
                          className={`inline-block w-full py-1 px-1.5 rounded border text-[11px] font-medium relative ${cfg.bg}`}
                        >
                          {info.status}
                          {info.manual && (
                            <span className="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-white" />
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

      {modalAlvo && (
        <EditModal
          alvo={modalAlvo}
          equipe={equipe}
          onClose={() => setModalAlvo(null)}
          onSaveSingle={salvarExcecao}
          onRestore={removerExcecao}
          onSaveRange={lancarPeriodo}
        />
      )}
    </div>
  );
}