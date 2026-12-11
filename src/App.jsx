import React, { useState, useEffect, useMemo, useRef } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import {
  ChevronLeft, ChevronRight, LogOut, CalendarPlus, Users,
  Download, Upload, Trash2, RefreshCw, Search, Shield, AlertTriangle,
  Laptop, Palmtree, Activity, Database, ChevronDown, X, Camera, Lock
} from 'lucide-react';
import { auth } from './services/firebase';
import { useEscala } from './hooks/useEscala';
import {
  TURNOS, STATUS_CONFIG, calcularStatusDia, formatDateISO,
  avaliarDiaPorFiltro, calcularKPIsMes, obterFeriasNoDia, formatDateBR
} from './utils/scheduleEngine';
import LoginScreen from './components/LoginScreen';
import CoveragePanel from './components/CoveragePanel';
import VacationsPanel from './components/VacationsPanel';
import AnalystCalendarView from './components/AnalystCalendarView';
import HelpTip from './components/HelpTip';
import EditModal from './components/EditModal';
import TeamModal from './components/TeamModal';
import { ChangePasswordModal, UpdatePhotoModal } from './components/ProfileModals';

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

  // Menu suspenso digitável para analista
  const [buscaAnalista, setBuscaAnalista] = useState('');
  const [analistaSelecionadoId, setAnalistaSelecionadoId] = useState('');
  const [dropdownAberto, setDropdownAberto] = useState(false);
  const dropdownRef = useRef(null);

  // Filtro de dias com alerta
  const [apenasAlertas, setApenasAlertas] = useState(false);
  const [nivelAlertaFiltro, setNivelAlertaFiltro] = useState('todos_alertas');

  const [modalEdicao, setModalEdicao] = useState(null);
  const [modalEquipe, setModalEquipe] = useState(false);
  const [modalSenha, setModalSenha] = useState(false);
  const [modalFoto, setModalFoto] = useState(false);
  const [atualizando, setAtualizando] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
  }, []);

  useEffect(() => {
    const fecharFora = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownAberto(false);
      }
    };
    document.addEventListener('mousedown', fecharFora);
    return () => document.removeEventListener('mousedown', fecharFora);
  }, []);

  const {
    isAdmin, perfilAtual, equipe, excecoesMap, usuariosAutorizados,
    loading, erroAcesso, erroFirebase,
    ativarContaComToken, aprovarAcessoManual, alterarSenhaPropria, atualizarFotoPropria,
    salvarExcecao, removerExcecao, aplicarSequencia4x2APartirDe,
    lancarPeriodo, limparExcecoesMes, salvarMembroEquipe,
    reordenarAnalistas, alternarBloqueioAcesso, regenerarTokenAcesso,
    removerMembroEquipe, popularEquipeInicial, restaurarBackupJSON
  } = useEscala(user);

  const analistaSelecionadoObj = useMemo(
    () => equipe.find((a) => a.id === analistaSelecionadoId) || null,
    [equipe, analistaSelecionadoId]
  );

  const diasDoMes = useMemo(() => {
    const total = new Date(mesAtual.ano, mesAtual.mes + 1, 0).getDate();
    return Array.from({ length: total }, (_, i) => {
      const d = new Date(mesAtual.ano, mesAtual.mes, i + 1);
      const iso = formatDateISO(d);
      const resumo = avaliarDiaPorFiltro(equipe, iso, excecoesMap, filtroTurno);
      return {
        dia: i + 1,
        semana: DIAS_SEMANA[d.getDay()],
        fimDeSemana: d.getDay() === 0 || d.getDay() === 6,
        iso,
        cobertura: resumo,
      };
    });
  }, [mesAtual, equipe, excecoesMap, filtroTurno]);

  const diasFiltrados = useMemo(() => {
    if (!apenasAlertas) return diasDoMes;
    return diasDoMes.filter((d) => {
      if (nivelAlertaFiltro === 'critico') return d.cobertura.nivel === 'vermelho';
      return d.cobertura.nivel === 'vermelho' || d.cobertura.nivel === 'amarelo';
    });
  }, [diasDoMes, apenasAlertas, nivelAlertaFiltro]);

  const kpis = useMemo(() => calcularKPIsMes(diasDoMes, equipe, excecoesMap), [diasDoMes, equipe, excecoesMap]);

  const opcoesDropdownAnalistas = useMemo(() => {
    const termo = buscaAnalista.trim().toLowerCase();
    return equipe.filter((a) => {
      const matchTurno = filtroTurno === 'todos' || a.turno === filtroTurno;
      const matchNome = !termo || a.nome.toLowerCase().includes(termo);
      return matchTurno && matchNome;
    });
  }, [equipe, filtroTurno, buscaAnalista]);

  const gruposTurnos = useMemo(() => {
    const turnosBase = filtroTurno === 'todos' ? TURNOS : TURNOS.filter((t) => t.id === filtroTurno);
    return turnosBase
      .map((t) => {
        const membros = equipe.filter((a) => {
          if (a.turno !== t.id) return false;
          if (analistaSelecionadoId) return a.id === analistaSelecionadoId;
          if (buscaAnalista.trim()) {
            return a.nome.toLowerCase().includes(buscaAnalista.trim().toLowerCase());
          }
          return true;
        });
        return { ...t, membros };
      })
      .filter((g) => g.membros.length > 0);
  }, [equipe, filtroTurno, analistaSelecionadoId, buscaAnalista]);

  const analistasVisiveis = useMemo(() => gruposTurnos.flatMap((g) => g.membros), [gruposTurnos]);

  const selecionarAnalistaParaCalendario = (analista) => {
    if (!analista) return;
    setAnalistaSelecionadoId(analista.id);
    setBuscaAnalista(analista.nome);
    setDropdownAberto(false);
  };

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
    return <div className="min-h-screen bg-[#060d1f] text-blue-200 flex items-center justify-center">Carregando...</div>;
  }

  if (!user) {
    return <LoginScreen erroAcesso={erroAcesso} onAtivarToken={ativarContaComToken} />;
  }

  if (!perfilAtual) {
    return <div className="min-h-screen bg-[#060d1f] text-blue-200 flex items-center justify-center">Validando credenciais...</div>;
  }

  const nomeMes = new Date(mesAtual.ano, mesAtual.mes, 1).toLocaleDateString('pt-BR', { month: 'long' });
  const isLoginSenha = user.providerData?.some((p) => p.providerId === 'password');

  return (
    <div className="min-h-screen bg-[#060d1f] text-slate-100 p-3 md:p-5">
      {/* Barra Superior */}
      <header className="flex flex-wrap items-center justify-between gap-3 mb-5 bg-[#0b1736] border border-blue-900/60 rounded-2xl px-4 py-3 shadow-lg">
        {/* Identidade do Sistema + Card de Perfil do Usuário */}
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/40 flex items-center justify-center">
              <Shield className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base md:text-lg font-bold text-white">Gestão de Escala 4×2</h1>
                <span className="text-[10px] font-bold bg-blue-600 text-white px-2 py-0.5 rounded-full">NOC 24×7</span>
              </div>
              <p className="text-[11px] text-blue-200/70">
                Monitoramento & Observabilidade •{' '}
                <strong className={isAdmin ? 'text-cyan-300' : 'text-emerald-300'}>
                  {isAdmin ? 'Visão Gestão (Edição)' : 'Visão Analista (Somente Leitura)'}
                </strong>
              </p>
            </div>
          </div>

          {/* Card de Perfil do Usuário Logado */}
          <div className="flex items-center gap-2.5 bg-[#060d1f] border border-blue-800/70 rounded-xl px-3 py-1.5">
            <button
              type="button"
              onClick={() => setModalFoto(true)}
              title="Alterar foto de perfil"
              className="relative group shrink-0"
            >
              {perfilAtual.fotoUrl ? (
                <img
                  src={perfilAtual.fotoUrl}
                  alt={perfilAtual.nome}
                  className="w-9 h-9 rounded-full object-cover border border-cyan-400/60"
                />
              ) : (
                <div className="w-9 h-9 rounded-full bg-blue-900/80 border border-blue-700 flex items-center justify-center text-xs font-bold text-cyan-200">
                  {perfilAtual.nome.slice(0, 2).toUpperCase()}
                </div>
              )}
              <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-blue-600 border border-[#060d1f] flex items-center justify-center">
                <Camera className="w-2.5 h-2.5 text-white" />
              </span>
            </button>

            <div className="leading-tight">
              <div className="text-xs font-bold text-white">{perfilAtual.nome}</div>
              <div className="text-[11px] text-blue-300/75">{perfilAtual.email}</div>
            </div>

            {isLoginSenha && (
              <button
                type="button"
                onClick={() => setModalSenha(true)}
                title="Alterar minha senha"
                className="ml-1 flex items-center gap-1 bg-blue-900/50 hover:bg-blue-800 border border-blue-700/60 text-cyan-200 text-[11px] px-2 py-1 rounded-lg transition"
              >
                <Lock className="w-3 h-3" /> Senha
              </button>
            )}
          </div>
        </div>

        {/* Seletor de Mês e Ano */}
        <div className="flex items-center gap-1.5 bg-[#060d1f] border border-blue-900/70 rounded-xl px-2 py-1">
          <button
            onClick={() => setMesAtual((m) => (m.mes === 0 ? { ano: m.ano - 1, mes: 11 } : { ...m, mes: m.mes - 1 }))}
            className="p-1.5 rounded-lg hover:bg-blue-950 text-blue-200"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-xs font-semibold capitalize px-3 min-w-[125px] text-center text-white">
            {nomeMes} {mesAtual.ano}
          </span>
          <button
            onClick={() => setMesAtual((m) => (m.mes === 11 ? { ano: m.ano + 1, mes: 0 } : { ...m, mes: m.mes + 1 }))}
            className="p-1.5 rounded-lg hover:bg-blue-950 text-blue-200"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Botões de Ação (Gestão vs Analista) */}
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
                className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium px-3 py-2 rounded-xl"
              >
                <CalendarPlus className="w-3.5 h-3.5" /> Lançar Férias/Ausência
              </button>

              <button
                onClick={() => setModalEquipe(true)}
                className="flex items-center gap-1.5 bg-[#0f2046] hover:bg-blue-900/70 text-blue-100 text-xs font-medium px-3 py-2 rounded-xl border border-blue-800/70"
              >
                <Users className="w-3.5 h-3.5" /> Gerenciar Equipe
              </button>

              <button
                onClick={() => {
                  if (confirm(`Limpar todas as alterações manuais de ${nomeMes}/${mesAtual.ano} e voltar ao ciclo automático 4x2?`)) {
                    limparExcecoesMes(mesAtual.ano, mesAtual.mes);
                  }
                }}
                className="flex items-center gap-1.5 bg-[#0f2046] hover:bg-rose-950/70 hover:text-rose-300 hover:border-rose-700 text-blue-100 text-xs font-medium px-3 py-2 rounded-xl border border-blue-800/70 transition"
              >
                <Trash2 className="w-3.5 h-3.5" /> Limpar Mês
              </button>
            </>
          )}

          <button
            onClick={handleAtualizarTela}
            title="Atualizar visão para hoje"
            className="flex items-center gap-1.5 bg-[#0f2046] hover:bg-blue-900/70 text-blue-100 text-xs font-medium px-3 py-2 rounded-xl border border-blue-800/70"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-cyan-400 ${atualizando ? 'animate-spin' : ''}`} /> Atualizar
          </button>

          <button
            onClick={exportarCSV}
            className="flex items-center gap-1.5 bg-[#0f2046] hover:bg-blue-900/70 text-blue-100 text-xs font-medium px-3 py-2 rounded-xl border border-blue-800/70"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>

          {isAdmin && (
            <>
              <button
                onClick={exportarJSON}
                title="Baixar Backup JSON"
                className="flex items-center gap-1.5 bg-[#0f2046] hover:bg-blue-900/70 text-blue-100 text-xs font-medium px-3 py-2 rounded-xl border border-blue-800/70"
              >
                <Database className="w-3.5 h-3.5" /> Backup
              </button>

              <input ref={fileInputRef} type="file" accept=".json" onChange={handleImportarJSON} className="hidden" />
              <button
                onClick={() => fileInputRef.current?.click()}
                title="Restaurar Backup JSON"
                className="p-2 bg-[#0f2046] hover:bg-blue-900/70 text-blue-200 rounded-xl border border-blue-800/70"
              >
                <Upload className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          <button
            onClick={() => signOut(auth)}
            title="Sair"
            className="p-2 bg-[#060d1f] hover:bg-rose-950/60 text-blue-300 hover:text-rose-300 rounded-xl border border-blue-900/70"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {erroFirebase && (
        <div className="mb-4 p-3 rounded-xl bg-rose-950/70 border border-rose-500/50 text-rose-200 text-xs">
          {erroFirebase}
        </div>
      )}

      {/* Visão Agora */}
      <CoveragePanel dataSelecionada={dataInspecao} equipe={equipe} excecoesMap={excecoesMap} />

      {/* Painel de Férias (Em Férias Agora & Próximas Férias) */}
      <VacationsPanel
        equipe={equipe}
        excecoesMap={excecoesMap}
        dataReferencia={dataInspecao}
        onSelectAnalista={selecionarAnalistaParaCalendario}
      />

      {/* 4 Cards de KPIs com botão de ajuda (?) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 mb-5">
        <div className="bg-[#0b1736]/90 border border-blue-900/60 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-300/70">Dias c/ Alerta (24×7)</p>
              <HelpTip
                title="Dias com Alerta (24×7)"
                text="Total de dias no mês em que pelo menos um turno operacional (Manhã, Tarde ou Noite) fica com cobertura reduzida. Atenção = 2 analistas ativos; Crítico = 0 ou 1 analista ativo."
              />
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-bold text-white">{kpis.diasAlertaTotal}</span>
              <span className="text-xs text-blue-200/75">
                <strong className="text-rose-400">{kpis.diasCritico} crítico</strong> • {kpis.diasAtencao} atenção
              </span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center">
            <AlertTriangle className="w-5 h-5 text-amber-400" />
          </div>
        </div>

        <div className="bg-[#0b1736]/90 border border-blue-900/60 rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-300/70">Presencial vs. Home</p>
                <HelpTip
                  title="Presencial vs. Home Office"
                  text="Percentual de jornadas ativas realizadas em Home Office em comparação às jornadas presenciais (Trabalhando/Presencial) ao longo de todo o mês selecionado."
                />
              </div>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-2xl font-bold text-white">{kpis.percHome}%</span>
                <span className="text-xs text-indigo-300 font-medium">Home Office</span>
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-indigo-500/15 border border-indigo-400/30 flex items-center justify-center">
              <Laptop className="w-5 h-5 text-indigo-300" />
            </div>
          </div>
          <div className="w-full h-1.5 bg-emerald-500/40 rounded-full mt-2.5 overflow-hidden flex justify-end">
            <div className="bg-indigo-400 h-full" style={{ width: `${kpis.percHome}%` }} />
          </div>
        </div>

        <div className="bg-[#0b1736]/90 border border-blue-900/60 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-300/70">Férias & Compensações</p>
              <HelpTip
                title="Férias & Compensações"
                text="Soma de dias-colaborador marcados como Férias ou Compensando dentro do mês exibido. Para ver datas de saída e retorno, consulte o painel Programação & Controle de Férias acima."
              />
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-bold text-white">{kpis.totalAusenciasEsp}</span>
              <span className="text-xs text-blue-200/75">
                <strong className="text-fuchsia-300">{kpis.totalFerias} férias</strong> • {kpis.totalCompensando} comp.
              </span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-fuchsia-500/15 border border-fuchsia-400/40 flex items-center justify-center">
            <Palmtree className="w-5 h-5 text-fuchsia-300" />
          </div>
        </div>

        <div className="bg-[#0b1736]/90 border border-blue-900/60 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-300/70">Média Ativos / Turno</p>
              <HelpTip
                title="Média de Ativos por Turno"
                text="Média diária de analistas trabalhando (Presencial + Home) por turno operacional (Manhã, Tarde e Noite) durante o mês selecionado."
              />
            </div>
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

      {/* Barra de Filtros, Combobox de Analista e Legenda */}
      <section className="bg-[#0b1736]/90 border border-blue-900/60 rounded-2xl p-3.5 mb-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'todos', label: 'Todos' },
              { id: 'manha', label: 'Manhã (06h-15h)' },
              { id: 'tarde', label: 'Tarde (14h-23h)' },
              { id: 'noite', label: 'Noite (22h-07h)' },
              { id: 'comercial', label: 'Comercial (08h-17h)' },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => {
                  setFiltroTurno(t.id);
                  setAnalistaSelecionadoId('');
                }}
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition ${
                  filtroTurno === t.id
                    ? 'bg-blue-600 text-white'
                    : 'bg-[#0f2046] text-blue-200 hover:bg-blue-900/70'
                }`}
              >
                {t.label}
              </button>
            ))}
            <HelpTip
              title="Filtros, Busca e Calendário Individual"
              text="Filtre a grade por turno, selecione ou digite o nome de um colaborador para abrir o Calendário Mensal Individual dele, ou marque 'Apenas dias c/ alerta' para isolar dias com baixa cobertura."
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Menu Suspenso Digitável (Combobox) para Analista */}
            <div ref={dropdownRef} className="relative min-w-[265px]">
              <div className="relative flex items-center">
                <Search className="w-3.5 h-3.5 text-blue-300/70 absolute left-3 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Selecionar ou digitar analista..."
                  value={buscaAnalista}
                  onFocus={() => setDropdownAberto(true)}
                  onChange={(e) => {
                    setBuscaAnalista(e.target.value);
                    setAnalistaSelecionadoId('');
                    setDropdownAberto(true);
                  }}
                  className="w-full bg-[#060d1f] border border-blue-800/80 rounded-xl pl-8 pr-12 py-1.5 text-xs text-white placeholder:text-blue-300/50 focus:outline-none focus:border-cyan-400"
                />
                {(buscaAnalista || analistaSelecionadoId) && (
                  <button
                    type="button"
                    onClick={() => {
                      setBuscaAnalista('');
                      setAnalistaSelecionadoId('');
                    }}
                    title="Limpar filtro de analista"
                    className="absolute right-7 text-blue-300/70 hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDropdownAberto((o) => !o)}
                  className="absolute right-2.5 text-blue-300/70 hover:text-white"
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
              </div>

              {dropdownAberto && (
                <div className="absolute z-40 mt-1.5 w-full max-h-60 overflow-y-auto bg-[#0b1736] border border-blue-700/80 rounded-xl shadow-2xl py-1 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setAnalistaSelecionadoId('');
                      setBuscaAnalista('');
                      setDropdownAberto(false);
                    }}
                    className={`w-full text-left px-3 py-2 hover:bg-blue-900/60 flex items-center justify-between ${
                      !analistaSelecionadoId && !buscaAnalista ? 'text-cyan-300 font-semibold' : 'text-blue-100'
                    }`}
                  >
                    <span>Todos os analistas</span>
                    <span className="text-[10px] text-blue-300/60">{equipe.length}</span>
                  </button>

                  {opcoesDropdownAnalistas.length === 0 ? (
                    <div className="px-3 py-2 text-blue-300/60 italic">Nenhum analista encontrado</div>
                  ) : (
                    opcoesDropdownAnalistas.map((a) => (
                      <button
                        type="button"
                        key={a.id}
                        onClick={() => selecionarAnalistaParaCalendario(a)}
                        className={`w-full text-left px-3 py-2 hover:bg-blue-900/60 flex items-center justify-between ${
                          analistaSelecionadoId === a.id ? 'bg-blue-600/30 text-white font-semibold' : 'text-blue-100'
                        }`}
                      >
                        <span className="truncate">{a.nome}</span>
                        <span className="text-[10px] uppercase text-blue-300/70 ml-2">{a.turno}</span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Filtro Apenas dias c/ alerta */}
            <div className="flex items-center gap-2 bg-[#060d1f] border border-blue-800/80 rounded-xl px-3 py-1.5">
              <label className="flex items-center gap-2 text-xs text-blue-100 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={apenasAlertas}
                  onChange={(e) => setApenasAlertas(e.target.checked)}
                  className="rounded border-blue-700 bg-[#0b1736] text-blue-600"
                />
                <span>Apenas dias c/ alerta</span>
              </label>

              {apenasAlertas && (
                <>
                  <select
                    value={nivelAlertaFiltro}
                    onChange={(e) => setNivelAlertaFiltro(e.target.value)}
                    className="bg-[#0b1736] border border-blue-800 rounded-lg px-2 py-0.5 text-[11px] text-cyan-200"
                  >
                    <option value="todos_alertas">Atenção + Crítico</option>
                    <option value="critico">Somente Crítico (0-1)</option>
                  </select>
                  <span className="text-[11px] font-mono bg-amber-500/20 text-amber-300 px-1.5 py-0.5 rounded">
                    {diasFiltrados.length}/{diasDoMes.length}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Legenda de Status e Cobertura */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-blue-900/60 text-[11px]">
          <div className="flex flex-wrap items-center gap-1.5">
            {Object.entries(STATUS_CONFIG).map(([nome, cfg]) => (
              <span key={nome} className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border ${cfg.badge}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
                {nome}
              </span>
            ))}
          </div>

          <div className="flex items-center gap-3 text-blue-200/75">
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-400" /> 3-4 ativos</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-400" /> 2 ativos</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-rose-400" /> 0-1 ativo</span>
          </div>
        </div>
      </section>

      {/* Calendário Mensal Individual quando um colaborador é selecionado */}
      {analistaSelecionadoObj && (
        <AnalystCalendarView
          analista={analistaSelecionadoObj}
          mesAtual={mesAtual}
          excecoesMap={excecoesMap}
          dataInspecao={dataInspecao}
          isAdmin={isAdmin}
          onSelectDate={setDataInspecao}
          onEditCell={setModalEdicao}
          onClose={() => {
            setAnalistaSelecionadoId('');
            setBuscaAnalista('');
          }}
        />
      )}

      {/* Grade Mensal Agrupada por Turno */}
      <div className="overflow-x-auto rounded-2xl border border-blue-900/60 bg-[#0b1736]/80 shadow-xl">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="border-b border-blue-900/60">
              <th rowSpan={2} className="sticky left-0 z-20 bg-[#071128] px-3 py-3 text-left text-[11px] font-bold text-blue-300/80 min-w-[85px] border-r border-blue-900/60">
                <div className="flex items-center gap-1">
                  <span>DIA / SEM</span>
                  <HelpTip
                    title="Grade Mensal de Escala"
                    text="Exibe o ciclo automático 4×2 (4 dias trabalhando, 1 Folga, 1 DSR) para toda a equipe. Pontos brancos indicam ajustes manuais. Clique no dia para inspecionar na Visão Agora, no nome do analista para abrir o calendário mensal dele, ou em qualquer célula (Gestão) para editar."
                  />
                </div>
              </th>
              <th rowSpan={2} className="bg-[#071128] px-2.5 py-3 text-center text-[11px] font-bold text-blue-300/80 min-w-[72px] border-r border-blue-900/60">
                COBERT.
              </th>
              {gruposTurnos.map((g) => (
                <th
                  key={g.id}
                  colSpan={g.membros.length}
                  className={`px-3 py-2 text-center text-[11px] font-bold tracking-wider border-r border-blue-900/60 ${g.corHeader}`}
                >
                  {g.header}
                </th>
              ))}
            </tr>

            <tr className="bg-[#071128] border-b border-blue-900/60">
              {analistasVisiveis.map((a) => (
                <th
                  key={a.id}
                  onClick={() => selecionarAnalistaParaCalendario(a)}
                  title="Clique para abrir o calendário mensal deste colaborador"
                  className="px-2 py-2.5 text-center border-r border-blue-900/50 min-w-[115px] cursor-pointer hover:bg-blue-900/40 transition"
                >
                  <div className="font-bold text-white truncate">{a.nome}</div>
                  <div className="text-[10px] text-blue-300/70 font-normal">
                    {a.escala} • {a.cargo || 'Analista NOC'}
                  </div>
                </th>
              ))}
            </tr>
          </thead>

          <tbody className="divide-y divide-blue-900/40">
            {diasFiltrados.length === 0 ? (
              <tr>
                <td colSpan={analistasVisiveis.length + 2} className="py-8 text-center text-blue-200/70">
                  Nenhum dia encontrado com o filtro de alerta selecionado neste turno.
                </td>
              </tr>
            ) : (
              diasFiltrados.map((d) => {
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
                    className={`${selecionado ? 'bg-blue-900/40' : d.fimDeSemana ? 'bg-[#08132e]' : 'hover:bg-[#0d1d42]/70'}`}
                  >
                    <td
                      onClick={() => setDataInspecao(d.iso)}
                      className={`sticky left-0 z-10 px-3 py-2 font-medium cursor-pointer border-r border-blue-900/60 ${
                        selecionado ? 'bg-blue-700 text-white' : 'bg-[#071128] text-blue-100'
                      }`}
                    >
                      <span className="font-bold">{String(d.dia).padStart(2, '0')}</span>{' '}
                      <span className={d.fimDeSemana ? 'text-amber-400' : 'text-blue-300/60'}>{d.semana}</span>
                    </td>

                    <td
                      onClick={() => setDataInspecao(d.iso)}
                      className="px-2 py-2 text-center border-r border-blue-900/60 cursor-pointer font-mono text-[11px]"
                    >
                      <span className="inline-flex items-center gap-1.5 text-blue-100">
                        <span className={`w-2 h-2 rounded-full ${dotCobertura}`} />
                        {d.cobertura.menorAtivos}/{d.cobertura.totalTurnoMenor}
                      </span>
                    </td>

                    {analistasVisiveis.map((a) => {
                      const info = calcularStatusDia(a, d.iso, excecoesMap);
                      const cfg = STATUS_CONFIG[info.status] || STATUS_CONFIG.Trabalhando;
                      const feriasCell =
                        info.status === 'Férias' ? obterFeriasNoDia(a, d.iso, excecoesMap) : null;
                      const tooltipTexto = feriasCell
                        ? `Férias: saída ${formatDateBR(feriasCell.inicioISO)} • ${feriasCell.dias} dias • retorno ${formatDateBR(feriasCell.retornoISO)}`
                        : info.obs || info.status;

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
                          title={tooltipTexto}
                          className={`px-1.5 py-1.5 text-center border-r border-blue-900/40 ${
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
              })
            )}
          </tbody>
        </table>
      </div>

      {isAdmin && modalEdicao && (
        <EditModal
          alvo={modalEdicao}
          equipe={equipe}
          onClose={() => setModalEdicao(null)}
          onSaveSingle={salvarExcecao}
          onRestore={removerExcecao}
          onSaveRange={lancarPeriodo}
          onStartSequence4x2={aplicarSequencia4x2APartirDe}
        />
      )}

      {isAdmin && modalEquipe && (
        <TeamModal
          equipe={equipe}
          usuariosAutorizados={usuariosAutorizados}
          onClose={() => setModalEquipe(false)}
          onSaveMember={salvarMembroEquipe}
          onReorderMembers={reordenarAnalistas}
          onDeleteMember={removerMembroEquipe}
          onToggleBlock={alternarBloqueioAcesso}
          onRegenerateToken={regenerarTokenAcesso}
          onApproveAccess={aprovarAcessoManual}
          onLoadDefault={popularEquipeInicial}
        />
      )}

      {modalSenha && (
        <ChangePasswordModal
          onClose={() => setModalSenha(false)}
          onChangePassword={alterarSenhaPropria}
        />
      )}

      {modalFoto && (
        <UpdatePhotoModal
          perfil={perfilAtual}
          onClose={() => setModalFoto(false)}
          onSavePhoto={atualizarFotoPropria}
        />
      )}
    </div>
  );
}