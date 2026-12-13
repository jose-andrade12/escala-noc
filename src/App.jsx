import React, { useState, useEffect, useMemo, useRef } from 'react';
import { onAuthStateChanged, getRedirectResult } from 'firebase/auth';
import {
  ChevronLeft, ChevronRight, LogOut, CalendarPlus, Users,
  Download, Upload, Trash2, RefreshCw, Search, Shield, AlertTriangle,
  Laptop, Palmtree, Activity, Database, ChevronDown, X, Camera, Lock,
  WifiOff, Smartphone, LayoutGrid, Table as TableIcon, Share, Clock, BookOpen
} from 'lucide-react';
import { auth } from './services/firebase';
import { useEscala } from './hooks/useEscala';
import { usePWAInstall } from './hooks/usePWAInstall';
import {
  TURNOS, STATUS_CONFIG, calcularStatusDia, formatDateISO,
  avaliarDiaPorFiltro, calcularKPIsMes, obterFeriasNoDia, formatDateBR
} from './utils/scheduleEngine';
import LoginScreen from './components/LoginScreen';
import CoveragePanel from './components/CoveragePanel';
import OnlineUsersBadge from './components/OnlineUsersBadge';
import VacationsPanel from './components/VacationsPanel';
import AnalystCalendarView from './components/AnalystCalendarView';
import TimeBankModal from './components/TimeBankModal';
import SelfHelpModal from './components/SelfHelpModal';
import HelpTip from './components/HelpTip';
import EditModal from './components/EditModal';
import TeamModal from './components/TeamModal';
import { ChangePasswordModal, UpdatePhotoModal } from './components/ProfileModals';

const DIAS_SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const TURNOS_VALIDOS = new Set(TURNOS.map((t) => t.id));
const STATUS_VALIDOS = new Set(Object.keys(STATUS_CONFIG));
const SAFE_ID_REGEX = /^[a-z0-9][a-z0-9-]{0,78}[a-z0-9]$|^[a-z0-9]$/i;
const EMAIL_REGEX = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;

function isValidCalendarDateISO(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || ''))) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

function sanitizarUrlFoto(url) {
  if (!url || typeof url !== 'string') return '';
  const limpa = url.trim();
  if (
    limpa.length <= 160000 &&
    /^data:image\/(jpeg|jpg|png|webp);base64,[a-zA-Z0-9+/=]+$/i.test(limpa)
  ) {
    return limpa;
  }
  try {
    const parsed = new URL(limpa);
    if (
      parsed.protocol === 'https:' &&
      !parsed.username &&
      !parsed.password &&
      limpa.length <= 500
    ) {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

function sanitizarCelulaCSV(valor) {
  const normalizado = String(valor ?? '').replace(/\r?\n/g, ' ');
  const protegido = /^[=+\-@\t\r]/.test(normalizado) ? `'${normalizado}` : normalizado;
  return `"${protegido.replace(/"/g, '""')}"`;
}

function validarESanitizarBackup(dados) {
  if (!dados || typeof dados !== 'object' || Array.isArray(dados)) {
    throw new Error('Estrutura raiz do backup inválida.');
  }

  const equipeSanitizada = [];
  const idsEquipe = new Set();

  if (Array.isArray(dados.equipe)) {
    if (dados.equipe.length > 200) {
      throw new Error('Limite máximo de 200 colaboradores excedido no arquivo.');
    }
    for (const item of dados.equipe) {
      if (!item || typeof item !== 'object') continue;
      const id = String(item.id || '').trim().toLowerCase();
      const nome = String(item.nome || '').trim().slice(0, 80);
      if (!id || !SAFE_ID_REGEX.test(id) || !nome || idsEquipe.has(id)) continue;

      const emailBruto = String(item.email || '').trim().toLowerCase().slice(0, 120);
      const emailValido = emailBruto && EMAIL_REGEX.test(emailBruto) ? emailBruto : '';

      idsEquipe.add(id);
      equipeSanitizada.push({
        id,
        nome,
        email: emailValido,
        fotoUrl: sanitizarUrlFoto(item.fotoUrl),
        cargo: String(item.cargo || 'Analista NOC').trim().slice(0, 80),
        turno: TURNOS_VALIDOS.has(item.turno) ? item.turno : 'manha',
        escala: item.escala === '5x2' ? '5x2' : '4x2',
        ordem: Math.min(200, Math.max(1, Number(item.ordem) || 1)),
        dataBase: isValidCalendarDateISO(item.dataBase) ? item.dataBase : '2026-12-01',
        ativo: item.ativo !== false,
      });
    }
  }

  const excecoesSanitizadas = {};
  if (dados.excecoes && typeof dados.excecoes === 'object' && !Array.isArray(dados.excecoes)) {
    const entradas = Object.entries(dados.excecoes);
    if (entradas.length > 5000) {
      throw new Error('Limite máximo de 5.000 registros de exceção excedido.');
    }
    for (const [chave, val] of entradas) {
      if (!val || typeof val !== 'object') continue;
      const analistaId = String(val.analistaId || '').trim().toLowerCase();
      const data = String(val.data || '').trim();
      const status = String(val.status || '').trim();

      if (!SAFE_ID_REGEX.test(analistaId)) continue;
      if (idsEquipe.size > 0 && !idsEquipe.has(analistaId)) continue;
      if (!isValidCalendarDateISO(data)) continue;
      if (!STATUS_VALIDOS.has(status)) continue;
      if (chave !== `${analistaId}_${data}`) continue;

      excecoesSanitizadas[chave] = {
        analistaId,
        data,
        status,
        obs: String(val.obs || '').trim().slice(0, 200),
      };
    }
  }

  if (equipeSanitizada.length === 0 && Object.keys(excecoesSanitizadas).length === 0) {
    throw new Error('Nenhum registro válido de equipe ou exceções encontrado no JSON.');
  }

  return { equipe: equipeSanitizada, excecoes: excecoesSanitizadas };
}

export default function App() {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const [mesAtual, setMesAtual] = useState(() => {
    const hoje = new Date();
    return { ano: hoje.getFullYear(), mes: hoje.getMonth() };
  });
  const [dataInspecao, setDataInspecao] = useState(() => formatDateISO(new Date()));
  const [filtroTurno, setFiltroTurno] = useState('todos');

  const [modoGrade, setModoGrade] = useState('auto');

  const [buscaAnalista, setBuscaAnalista] = useState('');
  const [analistaSelecionadoId, setAnalistaSelecionadoId] = useState('');
  const [dropdownAberto, setDropdownAberto] = useState(false);
  const dropdownRef = useRef(null);

  const [apenasAlertas, setApenasAlertas] = useState(false);
  const [nivelAlertaFiltro, setNivelAlertaFiltro] = useState('todos_alertas');

  const [modalEdicao, setModalEdicao] = useState(null);
  const [modalEquipe, setModalEquipe] = useState(false);
  const [modalBancoHoras, setModalBancoHoras] = useState(false);
  const [modalAutoAjuda, setModalAutoAjuda] = useState(false);
  const [modalSenha, setModalSenha] = useState(false);
  const [modalFoto, setModalFoto] = useState(false);
  const [atualizando, setAtualizando] = useState(false);
  const fileInputRef = useRef(null);

  const {
    podeInstalar,
    instalarApp,
    mostrarAjudaIOS,
    setMostrarAjudaIOS,
  } = usePWAInstall();

  useEffect(() => {
    let ativo = true;

    getRedirectResult(auth)
      .then((res) => {
        if (ativo && res?.user) {
          setUser(res.user);
        }
      })
      .catch(() => {});

    const unsub = onAuthStateChanged(auth, (u) => {
      if (ativo) {
        setUser(u);
        setAuthReady(true);
      }
    });

    return () => {
      ativo = false;
      unsub();
    };
  }, []);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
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
    usuarioAtivo, isAdmin, perfilAtual, equipe, excecoesMap, usuariosAutorizados,
    usuariosOnline, bancoHorasVisivel, feriadosBanco, registrosBancoHoras,
    loading, erroAcesso, erroFirebase,
    iniciarSessaoOffline, encerrarSessao,
    ativarContaComToken, aprovarAcessoManual, alterarSenhaPropria, atualizarFotoPropria,
    alternarVisibilidadeBancoHoras, salvarFeriadoBanco, removerFeriadoBanco,
    salvarRegistroBancoHoras, importarBancoHorasPadrao2026,
    salvarExcecao, removerExcecao, aplicarSequencia4x2APartirDe,
    lancarPeriodo, limparExcecoesMes, salvarMembroEquipe,
    reordenarAnalistas, alternarBloqueioAcesso, regenerarTokenAcesso,
    removerMembroEquipe, popularEquipeInicial, restaurarBackupJSON
  } = useEscala(user);

  const emailSessaoAtual = usuarioAtivo?.email?.toLowerCase() || '';

  // Isolamento de sessão: fecha modais e limpa filtros ao sair ou trocar de conta
  useEffect(() => {
    setModalEdicao(null);
    setModalEquipe(false);
    setModalBancoHoras(false);
    setModalAutoAjuda(false);
    setModalSenha(false);
    setModalFoto(false);
    setAnalistaSelecionadoId('');
    setBuscaAnalista('');
  }, [emailSessaoAtual]);

  // Fecha o modal do Banco de Horas automaticamente se o gestor revogar o acesso da equipe
  useEffect(() => {
    if (!isAdmin && !bancoHorasVisivel && modalBancoHoras) {
      setModalBancoHoras(false);
    }
  }, [isAdmin, bancoHorasVisivel, modalBancoHoras]);

  const handleLogoutSeguro = async () => {
    setModalEdicao(null);
    setModalEquipe(false);
    setModalBancoHoras(false);
    setModalAutoAjuda(false);
    setModalSenha(false);
    setModalFoto(false);
    setAnalistaSelecionadoId('');
    setBuscaAnalista('');
    await encerrarSessao();
  };

  const podeEditar = Boolean(isAdmin && user && isOnline);
  const podeAcessarBancoHoras = Boolean(isAdmin || bancoHorasVisivel);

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
    const cabecalho = [
      '"Dia"',
      '"Semana"',
      '"Cobertura_Min"',
      ...analistasVisiveis.map((a) => sanitizarCelulaCSV(a.nome)),
    ];
    const linhas = diasDoMes.map((d) => [
      `"${d.dia}"`,
      `"${d.semana}"`,
      `"${d.cobertura.menorAtivos}/${d.cobertura.totalTurnoMenor}"`,
      ...analistasVisiveis.map((a) =>
        sanitizarCelulaCSV(calcularStatusDia(a, d.iso, excecoesMap).status)
      ),
    ]);
    const csv = [cabecalho, ...linhas].map((l) => l.join(';')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `escala-noc-${mesAtual.ano}-${String(mesAtual.mes + 1).padStart(2, '0')}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const exportarJSON = () => {
    if (!podeEditar) return;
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
    URL.revokeObjectURL(url);
  };

  const handleImportarJSON = (e) => {
    if (!podeEditar) return;
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      alert('O arquivo de backup excede o limite máximo de 2 MB.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const bruto = JSON.parse(ev.target.result);
        const dadosValidados = validarESanitizarBackup(bruto);
        const confirmar = confirm(
          `Deseja restaurar este backup?\n\n• ${dadosValidados.equipe.length} colaboradores\n• ${Object.keys(dadosValidados.excecoes).length} lançamentos de escala\n\nRegistros com o mesmo ID serão sobrescritos.`
        );
        if (!confirmar) return;
        await restaurarBackupJSON(dadosValidados);
        alert(
          `Backup restaurado com sucesso! (${dadosValidados.equipe.length} colaboradores e ${Object.keys(dadosValidados.excecoes).length} registros)`
        );
      } catch (err) {
        alert(`Falha ao importar backup: ${err.message || 'Arquivo JSON inválido.'}`);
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

  if (!usuarioAtivo) {
    return (
      <LoginScreen
        erroAcesso={erroAcesso}
        onAtivarToken={ativarContaComToken}
        onLoginOffline={iniciarSessaoOffline}
        onLoginSuccess={(u) => setUser(u)}
      />
    );
  }

  if (!perfilAtual) {
    return <div className="min-h-screen bg-[#060d1f] text-blue-200 flex items-center justify-center">Validando credenciais...</div>;
  }

  const nomeMes = new Date(mesAtual.ano, mesAtual.mes, 1).toLocaleDateString('pt-BR', { month: 'long' });
  const isLoginSenha = user?.providerData?.some((p) => p.providerId === 'password');
  const fotoPerfilSegura = sanitizarUrlFoto(perfilAtual.fotoUrl);
  const sessaoOnlineAtiva = Boolean(isOnline && user);

  return (
    <div className="min-h-screen bg-[#060d1f] text-slate-100 p-2.5 sm:p-4 md:p-5 pb-10">
      {/* Barra Superior Responsiva */}
      <header className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 mb-5 bg-[#0b1736] border border-blue-900/60 rounded-2xl p-3.5 sm:px-4 sm:py-3 shadow-lg">
        {/* Linha 1: Logo + Botões rápidos (Mobile) */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-blue-600/20 border border-blue-500/40 flex items-center justify-center shrink-0">
              <Shield className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <h1 className="text-sm sm:text-lg font-bold text-white">Gestão de Escala 4×2</h1>
                <span className="text-[10px] font-bold bg-blue-600 text-white px-2 py-0.5 rounded-full">NOC 24×7</span>
                {!sessaoOnlineAtiva && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-amber-500/20 border border-amber-400/50 text-amber-300 px-2 py-0.5 rounded-full">
                    <WifiOff className="w-3 h-3" /> Offline
                  </span>
                )}
              </div>
              <p className="text-[11px] text-blue-200/70">
                Monitoramento •{' '}
                <strong className={podeEditar ? 'text-cyan-300' : 'text-emerald-300'}>
                  {podeEditar
                    ? 'Visão Gestão (Edição)'
                    : isAdmin
                    ? 'Visão Gestão (Consulta Offline)'
                    : 'Visão Analista (Leitura)'}
                </strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 xl:hidden">
            <button
              type="button"
              onClick={() => setModalAutoAjuda(true)}
              className="flex items-center gap-1 bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/50 text-cyan-200 font-semibold text-xs px-2.5 py-2 rounded-xl transition"
            >
              <BookOpen className="w-3.5 h-3.5" /> Autoajuda
            </button>

            {podeInstalar && (
              <button
                type="button"
                onClick={instalarApp}
                className="flex items-center gap-1 bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-bold text-xs px-2.5 py-2 rounded-xl transition"
              >
                <Smartphone className="w-3.5 h-3.5" /> Instalar
              </button>
            )}
            <button
              onClick={handleLogoutSeguro}
              title="Sair"
              className="p-2 bg-[#060d1f] hover:bg-rose-950/60 text-blue-300 hover:text-rose-300 rounded-xl border border-blue-900/70"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Card de Perfil + Seletor de Mês + Quem Está Logado */}
        <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-between gap-2.5">
          <div className="flex items-center justify-between sm:justify-start gap-2.5 bg-[#060d1f] border border-blue-800/70 rounded-xl px-3 py-1.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                disabled={!sessaoOnlineAtiva}
                onClick={() => sessaoOnlineAtiva && setModalFoto(true)}
                title={sessaoOnlineAtiva ? 'Alterar foto de perfil' : 'Indisponível no modo offline'}
                className="relative group shrink-0 disabled:cursor-default"
              >
                {fotoPerfilSegura ? (
                  <img
                    src={fotoPerfilSegura}
                    alt={perfilAtual.nome}
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 sm:w-9 sm:h-9 rounded-full object-cover border border-cyan-400/60"
                  />
                ) : (
                  <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-blue-900/80 border border-blue-700 flex items-center justify-center text-xs font-bold text-cyan-200">
                    {perfilAtual.nome.slice(0, 2).toUpperCase()}
                  </div>
                )}
                {sessaoOnlineAtiva && (
                  <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-blue-600 border border-[#060d1f] flex items-center justify-center">
                    <Camera className="w-2.5 h-2.5 text-white" />
                  </span>
                )}
              </button>

              <div className="leading-tight min-w-0">
                <div className="text-xs font-bold text-white truncate">{perfilAtual.nome}</div>
                <div className="text-[11px] text-blue-300/75 truncate">{perfilAtual.email}</div>
              </div>
            </div>

            {isLoginSenha && sessaoOnlineAtiva && (
              <button
                type="button"
                onClick={() => setModalSenha(true)}
                title="Alterar minha senha"
                className="shrink-0 flex items-center gap-1 bg-blue-900/50 hover:bg-blue-800 border border-blue-700/60 text-cyan-200 text-[11px] px-2 py-1 rounded-lg transition"
              >
                <Lock className="w-3 h-3" /> Senha
              </button>
            )}
          </div>

          <div className="flex items-center justify-between sm:justify-center gap-1.5 bg-[#060d1f] border border-blue-900/70 rounded-xl px-2 py-1">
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

          <OnlineUsersBadge
            usuariosOnline={sessaoOnlineAtiva ? usuariosOnline : []}
            perfilAtual={perfilAtual}
            isOnline={sessaoOnlineAtiva}
          />
        </div>

        {/* Botões de Ação */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setModalAutoAjuda(true)}
            className="hidden xl:flex items-center gap-1.5 bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/50 text-cyan-200 font-semibold text-xs px-3 py-2 rounded-xl transition"
          >
            <BookOpen className="w-3.5 h-3.5 text-cyan-300" /> Autoajuda
          </button>

          {podeInstalar && (
            <button
              type="button"
              onClick={instalarApp}
              className="hidden xl:flex items-center gap-1.5 bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-bold text-xs px-3 py-2 rounded-xl transition"
            >
              <Smartphone className="w-3.5 h-3.5" /> Instalar App
            </button>
          )}

          {podeEditar && equipe.length === 0 && !loading && (
            <button
              onClick={popularEquipeInicial}
              className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium px-3 py-2 rounded-xl"
            >
              <Database className="w-3.5 h-3.5" /> Importar Padrão (14)
            </button>
          )}

          {podeEditar && (
            <>
              <button
                onClick={() => setModalEdicao({ modo: 'lote', data: dataInspecao })}
                className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium px-3 py-2 rounded-xl"
              >
                <CalendarPlus className="w-3.5 h-3.5" /> <span>Férias/Ausência</span>
              </button>

              <button
                onClick={() => setModalEquipe(true)}
                className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 bg-[#0f2046] hover:bg-blue-900/70 text-blue-100 text-xs font-medium px-3 py-2 rounded-xl border border-blue-800/70"
              >
                <Users className="w-3.5 h-3.5" /> <span>Equipe</span>
              </button>

              <button
                onClick={() => {
                  if (confirm(`Limpar todas as alterações manuais de ${nomeMes}/${mesAtual.ano} e voltar ao ciclo automático 4x2?`)) {
                    limparExcecoesMes(mesAtual.ano, mesAtual.mes);
                  }
                }}
                className="flex items-center justify-center gap-1.5 bg-[#0f2046] hover:bg-rose-950/70 hover:text-rose-300 hover:border-rose-700 text-blue-100 text-xs font-medium px-2.5 sm:px-3 py-2 rounded-xl border border-blue-800/70 transition"
              >
                <Trash2 className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Limpar Mês</span>
              </button>
            </>
          )}

          <button
            onClick={handleAtualizarTela}
            title="Atualizar visão para hoje"
            className="flex items-center justify-center gap-1.5 bg-[#0f2046] hover:bg-blue-900/70 text-blue-100 text-xs font-medium px-2.5 sm:px-3 py-2 rounded-xl border border-blue-800/70"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-cyan-400 ${atualizando ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Atualizar</span>
          </button>

          <button
            onClick={exportarCSV}
            className="flex items-center justify-center gap-1.5 bg-[#0f2046] hover:bg-blue-900/70 text-blue-100 text-xs font-medium px-2.5 sm:px-3 py-2 rounded-xl border border-blue-800/70"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>

          {podeEditar && (
            <>
              <button
                onClick={exportarJSON}
                title="Baixar Backup JSON"
                className="flex items-center justify-center gap-1.5 bg-[#0f2046] hover:bg-blue-900/70 text-blue-100 text-xs font-medium px-2.5 sm:px-3 py-2 rounded-xl border border-blue-800/70"
              >
                <Database className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Backup</span>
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
            onClick={handleLogoutSeguro}
            title="Sair"
            className="hidden xl:flex p-2 bg-[#060d1f] hover:bg-rose-950/60 text-blue-300 hover:text-rose-300 rounded-xl border border-blue-900/70"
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

      {/* Painel de Férias */}
      <VacationsPanel
        equipe={equipe}
        excecoesMap={excecoesMap}
        dataReferencia={dataInspecao}
        onSelectAnalista={selecionarAnalistaParaCalendario}
      />

      {/* 4 Cards de KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-3.5 mb-5">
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
              <span className="text-xl sm:text-2xl font-bold text-white">{kpis.diasAlertaTotal}</span>
              <span className="text-xs text-blue-200/75">
                <strong className="text-rose-400">{kpis.diasCritico} crítico</strong> • {kpis.diasAtencao} atenção
              </span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center shrink-0">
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
                <span className="text-xl sm:text-2xl font-bold text-white">{kpis.percHome}%</span>
                <span className="text-xs text-indigo-300 font-medium">Home Office</span>
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-indigo-500/15 border border-indigo-400/30 flex items-center justify-center shrink-0">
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
              <span className="text-xl sm:text-2xl font-bold text-white">{kpis.totalAusenciasEsp}</span>
              <span className="text-xs text-blue-200/75">
                <strong className="text-fuchsia-300">{kpis.totalFerias} férias</strong> • {kpis.totalCompensando} comp.
              </span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-fuchsia-500/15 border border-fuchsia-400/40 flex items-center justify-center shrink-0">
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
              <span className="text-xl sm:text-2xl font-bold text-white">{kpis.mediaAtivos}</span>
              <span className="text-xs text-emerald-400 font-medium">analistas/dia</span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center shrink-0">
            <Activity className="w-5 h-5 text-emerald-400" />
          </div>
        </div>
      </section>

      {/* Barra de Filtros, Botão Banco de Horas, Combobox de Analista e Legenda */}
      <section className="bg-[#0b1736]/90 border border-blue-900/60 rounded-2xl p-3.5 mb-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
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
                className={`px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-medium transition ${
                  filtroTurno === t.id
                    ? 'bg-blue-600 text-white'
                    : 'bg-[#0f2046] text-blue-200 hover:bg-blue-900/70'
                }`}
              >
                {t.label}
              </button>
            ))}
            <HelpTip
              title="Filtros, Banco de Horas e Calendário Individual"
              text="Filtre a grade por turno, abra o controle de Banco de Horas da equipe, selecione ou digite o nome de um colaborador para abrir o Calendário Mensal Individual dele, ou marque 'Apenas dias c/ alerta'."
            />
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            {podeAcessarBancoHoras && (
              <button
                type="button"
                onClick={() => setModalBancoHoras(true)}
                className="flex items-center justify-center gap-2 bg-cyan-600/20 hover:bg-cyan-600/35 border border-cyan-400/50 text-cyan-200 hover:text-white font-semibold text-xs px-3.5 py-2 sm:py-1.5 rounded-xl transition"
              >
                <Clock className="w-3.5 h-3.5 text-cyan-300" />
                <span>Banco de Horas</span>
                {isAdmin && !bancoHorasVisivel && (
                  <span
                    title="Oculto para os analistas"
                    className="text-[9px] uppercase bg-amber-500/25 border border-amber-400/40 text-amber-200 px-1.5 py-0.2 rounded"
                  >
                    Oculto
                  </span>
                )}
              </button>
            )}

            <div ref={dropdownRef} className="relative w-full sm:w-[250px]">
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
                  className="w-full bg-[#060d1f] border border-blue-800/80 rounded-xl pl-8 pr-12 py-2 sm:py-1.5 text-xs text-white placeholder:text-blue-300/50 focus:outline-none focus:border-cyan-400"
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
                    className={`w-full text-left px-3 py-2.5 sm:py-2 hover:bg-blue-900/60 flex items-center justify-between ${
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
                        className={`w-full text-left px-3 py-2.5 sm:py-2 hover:bg-blue-900/60 flex items-center justify-between ${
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

            <div className="flex flex-wrap items-center justify-between sm:justify-start gap-2 bg-[#060d1f] border border-blue-800/80 rounded-xl px-3 py-2 sm:py-1.5">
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
                <div className="flex items-center gap-1.5">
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
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Legenda de Status + Seletor de Modo de Visualização */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-blue-900/60 text-[11px]">
          <div className="flex flex-wrap items-center gap-1.5">
            {Object.entries(STATUS_CONFIG).map(([nome, cfg]) => (
              <span key={nome} className={`inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-0.5 rounded-full border ${cfg.badge}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
                {nome}
              </span>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-blue-200/75">
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-400" /> 3-4 ativos</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-400" /> 2 ativos</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-rose-400" /> 0-1 ativo</span>

            <div className="flex items-center bg-[#060d1f] border border-blue-800/80 rounded-lg p-0.5 md:hidden">
              <button
                type="button"
                onClick={() => setModoGrade('cards')}
                className={`flex items-center gap-1 px-2 py-1 rounded text-[10px] font-medium ${
                  modoGrade !== 'tabela' ? 'bg-blue-600 text-white' : 'text-blue-300/70'
                }`}
              >
                <LayoutGrid className="w-3 h-3" /> Cartões
              </button>
              <button
                type="button"
                onClick={() => setModoGrade('tabela')}
                className={`flex items-center gap-1 px-2 py-1 rounded text-[10px] font-medium ${
                  modoGrade === 'tabela' ? 'bg-blue-600 text-white' : 'text-blue-300/70'
                }`}
              >
                <TableIcon className="w-3 h-3" /> Tabela
              </button>
            </div>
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
          isAdmin={podeEditar}
          onSelectDate={setDataInspecao}
          onEditCell={setModalEdicao}
          onClose={() => {
            setAnalistaSelecionadoId('');
            setBuscaAnalista('');
          }}
        />
      )}

      {/* Visualização Mobile em Cartões Diários */}
      <div className={`${modoGrade === 'tabela' ? 'hidden' : 'block md:hidden'} space-y-2.5`}>
        {diasFiltrados.length === 0 ? (
          <div className="bg-[#0b1736]/80 border border-blue-900/60 rounded-2xl p-6 text-center text-xs text-blue-200/70">
            Nenhum dia encontrado com o filtro selecionado.
          </div>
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
              <div
                key={d.iso}
                className={`rounded-2xl border p-3 transition ${
                  selecionado
                    ? 'bg-[#10224d] border-cyan-400/70'
                    : d.fimDeSemana
                    ? 'bg-[#08132e] border-blue-900/60'
                    : 'bg-[#0b1736]/80 border-blue-900/60'
                }`}
              >
                <div
                  onClick={() => setDataInspecao(d.iso)}
                  className="flex items-center justify-between pb-2 mb-2.5 border-b border-blue-900/50 cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-white">
                      Dia {String(d.dia).padStart(2, '0')}
                    </span>
                    <span className={`text-xs font-semibold ${d.fimDeSemana ? 'text-amber-400' : 'text-blue-300/70'}`}>
                      ({d.semana})
                    </span>
                  </div>

                  <span className="inline-flex items-center gap-1.5 bg-[#060d1f] border border-blue-800/70 px-2.5 py-0.5 rounded-full font-mono text-[11px] text-blue-100">
                    <span className={`w-2 h-2 rounded-full ${dotCobertura}`} />
                    Cobertura: {d.cobertura.menorAtivos}/{d.cobertura.totalTurnoMenor}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {analistasVisiveis.map((a) => {
                    const info = calcularStatusDia(a, d.iso, excecoesMap);
                    const cfg = STATUS_CONFIG[info.status] || STATUS_CONFIG.Trabalhando;
                    return (
                      <button
                        type="button"
                        key={a.id}
                        onClick={() =>
                          podeEditar
                            ? setModalEdicao({
                                modo: 'unico',
                                analista: a,
                                data: d.iso,
                                statusAtual: info.status,
                                obsAtual: info.obs,
                                manual: info.manual,
                              })
                            : selecionarAnalistaParaCalendario(a)
                        }
                        className="flex items-center justify-between gap-1.5 bg-[#060d1f] border border-blue-900/60 rounded-xl px-2.5 py-1.5 text-left"
                      >
                        <span className="text-[11px] font-medium text-white truncate">
                          {a.nome.split(' ')[0]}
                        </span>
                        <span className={`shrink-0 px-1.5 py-0.5 rounded border text-[10px] font-semibold ${cfg.badge}`}>
                          {info.status}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Grade Mensal Completa */}
      <div className={`${modoGrade === 'tabela' ? 'block' : 'hidden md:block'} overflow-x-auto rounded-2xl border border-blue-900/60 bg-[#0b1736]/80 shadow-xl`}>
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
                            podeEditar &&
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
                            podeEditar ? 'cursor-pointer hover:brightness-125' : ''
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

      {/* Central de Autoajuda Global */}
      {modalAutoAjuda && (
        <SelfHelpModal
          isAdmin={isAdmin}
          podeAcessarBancoHoras={podeAcessarBancoHoras}
          onClose={() => setModalAutoAjuda(false)}
        />
      )}

      {/* Modal de Banco de Horas */}
      {podeAcessarBancoHoras && modalBancoHoras && (
        <TimeBankModal
          equipe={equipe}
          feriadosBanco={feriadosBanco}
          registrosBancoHoras={registrosBancoHoras}
          bancoHorasVisivel={bancoHorasVisivel}
          podeEditar={podeEditar}
          onClose={() => setModalBancoHoras(false)}
          onToggleVisibilidade={alternarVisibilidadeBancoHoras}
          onSaveFeriado={salvarFeriadoBanco}
          onDeleteFeriado={removerFeriadoBanco}
          onSaveRegistro={salvarRegistroBancoHoras}
          onImportar2026={importarBancoHorasPadrao2026}
        />
      )}

      {/* Modal de Instruções para Instalar no iPhone / iPad (iOS Safari) */}
      {mostrarAjudaIOS && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-end sm:items-center justify-center p-4">
          <div className="bg-[#0b1736] border border-cyan-500/50 rounded-2xl w-full max-w-sm p-5 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-cyan-400" /> Instalar no iPhone / iPad
              </h3>
              <button onClick={() => setMostrarAjudaIOS(false)} className="text-blue-300/70 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <ol className="space-y-2.5 text-xs text-blue-100 list-decimal list-inside">
              <li>
                Toque no ícone de <strong>Compartilhar</strong>{' '}
                <Share className="w-3.5 h-3.5 inline text-cyan-300" /> na barra inferior do Safari.
              </li>
              <li>
                Role as opções e toque em <strong>Adicionar à Tela de Início</strong>.
              </li>
              <li>
                Confirme tocando em <strong>Adicionar</strong> no canto superior direito.
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setMostrarAjudaIOS(false)}
              className="mt-4 w-full bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium py-2.5 rounded-xl"
            >
              Entendi
            </button>
          </div>
        </div>
      )}

      {podeEditar && modalEdicao && (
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

      {podeEditar && modalEquipe && (
        <TeamModal
          equipe={equipe}
          usuariosAutorizados={podeEditar ? usuariosAutorizados : []}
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

      {sessaoOnlineAtiva && modalSenha && (
        <ChangePasswordModal
          onClose={() => setModalSenha(false)}
          onChangePassword={alterarSenhaPropria}
        />
      )}

      {sessaoOnlineAtiva && modalFoto && (
        <UpdatePhotoModal
          perfil={perfilAtual}
          onClose={() => setModalFoto(false)}
          onSavePhoto={atualizarFotoPropria}
        />
      )}
    </div>
  );
}