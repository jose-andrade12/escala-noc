import React, { useState, useEffect, useMemo } from 'react';
import {
  X, UserPlus, Pencil, Trash2, Check, Database, ArrowUp, ArrowDown,
  KeyRound, Copy, Ban, ShieldCheck, RefreshCw, Upload, Eye, Users, Shield,
  Clock, AlertCircle
} from 'lucide-react';
import {
  AREA_PADRAO_ID,
  ESCALAS_DISPONIVEIS,
  obterOpcoesCicloEscala,
  calcularDataBasePorPosicao,
  gerarPreviewCiclo4x2,
  redimensionarImagemBase64,
} from '../utils/scheduleEngine';
import HelpTip from './HelpTip';

const CARGOS_SUGERIDOS = [
  'Analista NOC',
  'Analista de Monitoramento',
  'Especialista em Observabilidade',
  'Analista Service Desk',
  'Analista de Infraestrutura',
  'Coordenador / Gestor',
];

const DATA_REF_PADRAO = '2026-12-10';

function normalizarAcessoPlantonistas(valor) {
  if (valor === 'editar' || valor === 'gestao') return 'editar';
  if (valor === 'visualizar' || valor === 'visualizador') return 'visualizar';
  return 'nenhum';
}

function isValidDateISO(val) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(val || ''))) return false;
  const [y, m, d] = val.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

export default function TeamModal({
  isMasterAdmin,
  equipe = [],
  usuariosAutorizados = [],
  plantonistasPermissoes = {},
  areaAtual,
  areas = [],
  onClose,
  onSaveMember,
  onSaveViewer,
  onChangeUserRole,
  onSavePlantonistasPermissoes,
  onDeleteViewer,
  onReorderMembers,
  onDeleteMember,
  onToggleBlock,
  onRegenerateToken,
  onApproveAccess,
  onLoadDefault,
}) {
  const areaAtualId = areaAtual?.id || AREA_PADRAO_ID;
  const turnosArea = useMemo(() => areaAtual?.turnos || [], [areaAtual]);
  const turnoInicialId = turnosArea[0]?.id || 'manha';

  const [abaModal, setAbaModal] = useState('escala'); // 'escala' | 'visualizadores'

  // Formulário de Colaborador na Escala
  const [editandoId, setEditandoId] = useState(null);
  const [nome, setNome] = useState('');
  const [cargo, setCargo] = useState('Analista NOC');
  const [email, setEmail] = useState('');
  const [fotoUrl, setFotoUrl] = useState('');
  const [turno, setTurno] = useState(turnoInicialId);
  const [escala, setEscala] = useState('4x2');
  const [ordem, setOrdem] = useState(() => equipe.filter((x) => x.turno === turnoInicialId).length + 1);
  const [dataRef, setDataRef] = useState(DATA_REF_PADRAO);
  const [posicaoCiclo, setPosicaoCiclo] = useState(0);

  // Formulário de Perfil de Acesso (Visualizador / Gestão Delegada)
  const [editandoVisEmail, setEditandoVisEmail] = useState(null);
  const [visNome, setVisNome] = useState('');
  const [visCargo, setVisCargo] = useState('Observador / Coordenação');
  const [visEmail, setVisEmail] = useState('');
  const [visAreaId, setVisAreaId] = useState(areaAtualId);
  const [visRole, setVisRole] = useState('visualizador');
  const [visPlantonistasAcesso, setVisPlantonistasAcesso] = useState('nenhum');

  const [salvando, setSalvando] = useState(false);
  const [copiadoEmail, setCopiadoEmail] = useState('');
  const [erroModal, setErroModal] = useState('');
  const [sucessoModal, setSucessoModal] = useState('');

  // Garante turno válido ao alternar área
  useEffect(() => {
    if (turnosArea.length > 0 && !turnosArea.some((t) => t.id === turno)) {
      const novoTurno = turnosArea[0].id;
      setTurno(novoTurno);
      if (!editandoId) {
        setOrdem(equipe.filter((x) => x.turno === novoTurno).length + 1);
      }
    }
  }, [turnosArea, turno, editandoId, equipe]);

  // Sincroniza área padrão do formulário de visualizador quando não está em edição
  useEffect(() => {
    if (!editandoVisEmail) {
      setVisAreaId(areaAtualId);
    }
  }, [areaAtualId, editandoVisEmail]);

  const notificarSucesso = (msg) => {
    setErroModal('');
    setSucessoModal(msg);
    setTimeout(() => setSucessoModal(''), 3200);
  };

  const opcoesCiclo = obterOpcoesCicloEscala(escala);
  const offsetSeguro = opcoesCiclo.some((o) => o.offset === posicaoCiclo) ? posicaoCiclo : 0;
  const dataRefValida = isValidDateISO(dataRef) ? dataRef : DATA_REF_PADRAO;
  const dataBaseCalculada = calcularDataBasePorPosicao(
    dataRefValida,
    escala === '5x2' ? 0 : offsetSeguro
  );
  const previewDias = gerarPreviewCiclo4x2(dataBaseCalculada, escala, 12);

  // Perfis externos à grade (Visualizadores e Gestores Delegados) isolados pela área atual ou globais
  const perfisAcessoExternos = useMemo(() => {
    return usuariosAutorizados.filter((u) => {
      if (u.role !== 'visualizador' && u.role !== 'gestor') return false;
      const areaU = u.areaId || AREA_PADRAO_ID;
      return areaU === 'todas' || areaU === areaAtualId;
    });
  }, [usuariosAutorizados, areaAtualId]);

  const listaAreasSelect = useMemo(() => {
    if (Array.isArray(areas) && areas.length > 0) return areas;
    return [{ id: areaAtualId, nome: areaAtual?.nome || 'NOC 24×7' }];
  }, [areas, areaAtualId, areaAtual]);

  const preencherEdicao = (m) => {
    setErroModal('');
    setAbaModal('escala');
    setEditandoId(m.id);
    setNome(m.nome);
    setCargo(m.cargo || 'Analista NOC');
    setEmail(m.email || '');
    setFotoUrl(m.fotoUrl || '');
    setTurno(turnosArea.some((t) => t.id === m.turno) ? m.turno : turnoInicialId);
    setEscala(m.escala || '4x2');
    setOrdem(m.ordem || 1);
    setDataRef(isValidDateISO(m.dataBase) ? m.dataBase : '2026-12-01');
    setPosicaoCiclo(0);
  };

  const limparFormulario = () => {
    const proximoTurno = turnoInicialId;
    setEditandoId(null);
    setNome('');
    setCargo('Analista NOC');
    setEmail('');
    setFotoUrl('');
    setTurno(proximoTurno);
    setEscala('4x2');
    setOrdem(equipe.filter((x) => x.turno === proximoTurno).length + 1);
    setDataRef(DATA_REF_PADRAO);
    setPosicaoCiclo(0);
  };

  const preencherEdicaoVisualizador = (v) => {
    setErroModal('');
    setAbaModal('visualizadores');
    setEditandoVisEmail(v.email);
    setVisNome(v.nome || '');
    setVisCargo(v.cargo || 'Observador / Coordenação');
    setVisEmail(v.email || '');
    setVisAreaId(v.areaId || areaAtualId);
    setVisRole(v.role === 'gestor' ? 'gestor' : 'visualizador');
    setVisPlantonistasAcesso(
      normalizarAcessoPlantonistas(plantonistasPermissoes?.[v.email?.toLowerCase()])
    );
  };

  const limparFormularioVisualizador = () => {
    setEditandoVisEmail(null);
    setVisNome('');
    setVisCargo('Observador / Coordenação');
    setVisEmail('');
    setVisAreaId(areaAtualId);
    setVisRole('visualizador');
    setVisPlantonistasAcesso('nenhum');
  };

  const handleAlterarPermissaoPlantonistas = async (emailAlvo, novoNivelRaw) => {
    if (!isMasterAdmin || !onSavePlantonistasPermissoes || salvando) return;
    const emailNorm = String(emailAlvo || '').trim().toLowerCase();
    if (!emailNorm) return;

    const novoNivel = normalizarAcessoPlantonistas(novoNivelRaw);
    const proximoMapa = { ...(plantonistasPermissoes || {}) };

    if (novoNivel === 'visualizar' || novoNivel === 'editar') {
      proximoMapa[emailNorm] = novoNivel;
    } else {
      delete proximoMapa[emailNorm];
    }

    setErroModal('');
    setSalvando(true);
    try {
      await onSavePlantonistasPermissoes(proximoMapa);
      notificarSucesso('Permissão do painel Plantonistas atualizada.');
    } catch (err) {
      setErroModal(err?.message || 'Erro ao atualizar permissão do painel Plantonistas.');
    } finally {
      setSalvando(false);
    }
  };

  const handleUploadFoto = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const b64 = await redimensionarImagemBase64(file, 128);
      setFotoUrl(b64);
    } catch (err) {
      setErroModal(err?.message || 'Falha ao processar imagem.');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!nome.trim() || salvando) return;
    setErroModal('');

    const emailNorm = isMasterAdmin ? email.trim().toLowerCase() : '';

    // Previne colisão de e-mail entre colaboradores ou áreas distintas
    if (isMasterAdmin && emailNorm) {
      const conflitoEquipe = equipe.find(
        (m) => m.id !== editandoId && m.email?.trim().toLowerCase() === emailNorm
      );
      if (conflitoEquipe) {
        setErroModal(`O e-mail "${emailNorm}" já está vinculado ao colaborador ${conflitoEquipe.nome}.`);
        return;
      }

      const usuarioExistente = usuariosAutorizados.find((u) => u.email === emailNorm);
      if (usuarioExistente) {
        if (usuarioExistente.role === 'visualizador' || usuarioExistente.role === 'gestor') {
          setErroModal(
            `O e-mail "${emailNorm}" já está cadastrado na aba "Perfis Visualização & Gestão". Remova-o de lá antes de vinculá-lo à grade.`
          );
          return;
        }
        if (
          usuarioExistente.areaId &&
          usuarioExistente.areaId !== 'todas' &&
          usuarioExistente.areaId !== areaAtualId &&
          usuarioExistente.analistaId !== editandoId
        ) {
          setErroModal(
            `O e-mail "${emailNorm}" já está vinculado à área "${usuarioExistente.areaId}". Use outro e-mail para manter o isolamento por área.`
          );
          return;
        }
      }
    }

    setSalvando(true);
    try {
      const anterior = editandoId ? equipe.find((m) => m.id === editandoId) : null;
      const emailAnterior = anterior?.email?.trim().toLowerCase() || '';

      await onSaveMember({
        id: editandoId,
        nome: nome.trim(),
        cargo: cargo.trim() || 'Analista',
        email: emailNorm,
        fotoUrl: fotoUrl.trim(),
        turno,
        escala,
        ordem: Number(ordem) || 1,
        dataBase: dataBaseCalculada,
      });

      // Remove permissão de plantonista do e-mail antigo caso o e-mail tenha sido alterado/removido
      if (
        isMasterAdmin &&
        onSavePlantonistasPermissoes &&
        emailAnterior &&
        emailAnterior !== emailNorm &&
        plantonistasPermissoes?.[emailAnterior]
      ) {
        const proximoMapa = { ...plantonistasPermissoes };
        delete proximoMapa[emailAnterior];
        await onSavePlantonistasPermissoes(proximoMapa);
      }

      limparFormulario();
      notificarSucesso(editandoId ? 'Colaborador atualizado!' : 'Colaborador cadastrado!');
    } catch (err) {
      setErroModal(err?.message || 'Erro ao salvar colaborador.');
    } finally {
      setSalvando(false);
    }
  };

  const handleSubmitVisualizador = async (e) => {
    e.preventDefault();
    if (!visNome.trim() || !visEmail.trim() || salvando) return;
    setErroModal('');

    const emailLimpo = visEmail.trim().toLowerCase();

    // Evita conflito com analista já vinculado na grade
    const usuarioExistente = usuariosAutorizados.find((u) => u.email === emailLimpo);
    if (
      usuarioExistente &&
      usuarioExistente.role === 'analista' &&
      editandoVisEmail !== emailLimpo
    ) {
      setErroModal(
        `O e-mail "${emailLimpo}" já pertence a um analista da grade. Edite-o na aba "Colaboradores na Escala".`
      );
      return;
    }

    setSalvando(true);
    try {
      await onSaveViewer({
        emailOriginal: editandoVisEmail,
        nome: visNome.trim(),
        cargo: visCargo.trim() || 'Observador',
        email: emailLimpo,
        areaId: visAreaId,
        role: visRole,
      });

      if (onSavePlantonistasPermissoes) {
        const proximoMapa = { ...(plantonistasPermissoes || {}) };
        if (editandoVisEmail && editandoVisEmail !== emailLimpo) {
          delete proximoMapa[editandoVisEmail];
        }
        const nivelPlantao = normalizarAcessoPlantonistas(visPlantonistasAcesso);
        if (nivelPlantao === 'visualizar' || nivelPlantao === 'editar') {
          proximoMapa[emailLimpo] = nivelPlantao;
        } else {
          delete proximoMapa[emailLimpo];
        }
        await onSavePlantonistasPermissoes(proximoMapa);
      }

      limparFormularioVisualizador();
      notificarSucesso(editandoVisEmail ? 'Perfil atualizado!' : 'Perfil de acesso cadastrado!');
    } catch (err) {
      setErroModal(err?.message || 'Erro ao salvar perfil de acesso.');
    } finally {
      setSalvando(false);
    }
  };

  const moverOrdem = async (listaTurno, index, direcao) => {
    const novoIdx = index + direcao;
    if (novoIdx < 0 || novoIdx >= listaTurno.length || salvando) return;
    const copia = [...listaTurno];
    const [removido] = copia.splice(index, 1);
    copia.splice(novoIdx, 0, removido);
    setErroModal('');
    setSalvando(true);
    try {
      await onReorderMembers(copia);
    } catch (err) {
      setErroModal(err?.message || 'Erro ao reordenar colaboradores.');
    } finally {
      setSalvando(false);
    }
  };

  const copiarConvite = async (nomePessoa, emailPessoa, token) => {
    const texto = `Acesso Escala (${areaAtual?.nome || 'NOC 24x7'})\nLink: ${window.location.origin}${window.location.pathname}\nE-mail: ${emailPessoa}\nToken de 1º Acesso: ${token}`;
    try {
      await navigator.clipboard.writeText(texto);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = texto;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiadoEmail(emailPessoa);
    setTimeout(() => setCopiadoEmail(''), 2500);
  };

  const executarAcaoSegura = async (fn, msgSucesso) => {
    if (salvando) return;
    setErroModal('');
    setSalvando(true);
    try {
      await fn();
      if (msgSucesso) notificarSucesso(msgSucesso);
    } catch (err) {
      setErroModal(err?.message || 'Falha ao executar operação.');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4">
      <div className="bg-[#0b1736] border border-blue-800/70 rounded-2xl w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Cabeçalho */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 bg-[#071128] border-b border-blue-900/60">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base sm:text-lg font-bold text-white">
                Equipe &amp; Acessos — {areaAtual?.nome || 'NOC 24×7'}
              </h3>
              <HelpTip
                title="Equipe na Escala vs. Perfis de Visualização / Gestão"
                text="Na aba Colaboradores na Escala você cadastra quem atua nos turnos desta área. Na aba Perfis Visualização & Gestão (exclusiva do Master), você cria usuários somente leitura, promove para Gestão e define o acesso individual ao painel Plantonistas."
              />
            </div>
            <p className="text-xs text-blue-200/70">
              Gerencie os colaboradores da escala e os níveis de autonomia de acesso
            </p>
          </div>
          <button onClick={onClose} className="text-blue-300/70 hover:text-white p-1">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Seletor de Abas */}
        <div className="px-5 py-2.5 bg-[#08132e] border-b border-blue-900/60 flex flex-wrap gap-2 text-xs">
          <button
            type="button"
            onClick={() => {
              setErroModal('');
              setAbaModal('escala');
            }}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-semibold transition ${
              abaModal === 'escala'
                ? 'bg-blue-600 text-white'
                : 'bg-[#060d1f] text-blue-200/75 hover:text-white border border-blue-900/60'
            }`}
          >
            <Users className="w-3.5 h-3.5" /> Colaboradores na Escala ({equipe.length})
          </button>

          {isMasterAdmin && (
            <button
              type="button"
              onClick={() => {
                setErroModal('');
                setAbaModal('visualizadores');
              }}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-semibold transition ${
                abaModal === 'visualizadores'
                  ? 'bg-cyan-600 text-slate-950'
                  : 'bg-[#060d1f] text-cyan-200/80 hover:text-white border border-blue-900/60'
              }`}
            >
              <Eye className="w-3.5 h-3.5" /> Perfis Visualização &amp; Gestão ({perfisAcessoExternos.length})
            </button>
          )}
        </div>

        {/* Feedback Interno do Modal */}
        {erroModal && (
          <div className="mx-5 mt-3 p-3 rounded-xl bg-rose-950/85 border border-rose-500/60 text-rose-200 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{erroModal}</span>
          </div>
        )}
        {sucessoModal && (
          <div className="mx-5 mt-3 p-3 rounded-xl bg-emerald-950/85 border border-emerald-500/60 text-emerald-200 text-xs flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{sucessoModal}</span>
          </div>
        )}

        {/* ================================================================= */}
        {/* ABA 1: COLABORADORES NA ESCALA                                    */}
        {/* ================================================================= */}
        {abaModal === 'escala' && (
          <>
            <form onSubmit={handleSubmit} className="p-4 sm:p-5 bg-[#060d1f] border-b border-blue-900/60 space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                <div className={isMasterAdmin ? 'md:col-span-3' : 'md:col-span-4'}>
                  <label className="block text-[11px] text-blue-200/80 mb-1">Nome do Colaborador</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Marcos Gregorio"
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    className="w-full bg-[#0b1736] border border-blue-900/70 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>

                <div className={isMasterAdmin ? 'md:col-span-3' : 'md:col-span-4'}>
                  <label className="block text-[11px] text-blue-200/80 mb-1">Cargo / Função</label>
                  <input
                    type="text"
                    list="cargos-sugeridos"
                    required
                    placeholder="Ex: Analista NOC"
                    value={cargo}
                    onChange={(e) => setCargo(e.target.value)}
                    className="w-full bg-[#0b1736] border border-blue-900/70 rounded-xl px-3 py-2 text-xs text-white"
                  />
                  <datalist id="cargos-sugeridos">
                    {CARGOS_SUGERIDOS.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>

                {isMasterAdmin && (
                  <div className="md:col-span-3">
                    <label className="block text-[11px] text-blue-200/80 mb-1">E-mail de Acesso (gera Token)</label>
                    <input
                      type="email"
                      placeholder="colaborador@empresa.com.br"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full bg-[#0b1736] border border-blue-900/70 rounded-xl px-3 py-2 text-xs text-white"
                    />
                  </div>
                )}

                <div className={isMasterAdmin ? 'md:col-span-3' : 'md:col-span-4'}>
                  <label className="block text-[11px] text-blue-200/80 mb-1">Foto (URL ou Upload)</label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      placeholder="https://... ou envie"
                      value={fotoUrl}
                      onChange={(e) => setFotoUrl(e.target.value)}
                      className="w-full bg-[#0b1736] border border-blue-900/70 rounded-xl px-3 py-2 text-xs text-white"
                    />
                    <label
                      title="Enviar foto"
                      className="shrink-0 cursor-pointer p-2 bg-[#0b1736] hover:bg-blue-900/50 border border-blue-800 rounded-xl text-blue-300"
                    >
                      <Upload className="w-4 h-4" />
                      <input type="file" accept="image/*" onChange={handleUploadFoto} className="hidden" />
                    </label>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                <div className="md:col-span-3">
                  <label className="block text-[11px] text-blue-200/80 mb-1">Turno</label>
                  <select
                    value={turno}
                    onChange={(e) => {
                      const novoTurno = e.target.value;
                      setTurno(novoTurno);
                      if (!editandoId) {
                        setOrdem(equipe.filter((x) => x.turno === novoTurno).length + 1);
                      }
                    }}
                    className="w-full bg-[#0b1736] border border-blue-900/70 rounded-xl px-2.5 py-2 text-xs text-white"
                  >
                    {turnosArea.map((t) => (
                      <option key={t.id} value={t.id}>{t.label}</option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-1">
                  <label className="block text-[11px] text-blue-200/80 mb-1">Ordem</label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={ordem}
                    onChange={(e) => setOrdem(e.target.value)}
                    className="w-full bg-[#0b1736] border border-blue-900/70 rounded-xl px-2 py-2 text-xs text-white"
                  />
                </div>

                <div className="md:col-span-3">
                  <label className="block text-[11px] text-blue-200/80 mb-1">Tipo de Escala</label>
                  <select
                    value={escala}
                    onChange={(e) => {
                      setEscala(e.target.value);
                      setPosicaoCiclo(0);
                    }}
                    className="w-full bg-[#0b1736] border border-blue-900/70 rounded-xl px-2.5 py-2 text-xs text-white"
                  >
                    {ESCALAS_DISPONIVEIS.map((esc) => (
                      <option key={esc.id} value={esc.id}>{esc.label}</option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-2">
                  <label className="block text-[11px] text-blue-200/80 mb-1">Data Referência</label>
                  <input
                    type="date"
                    required
                    value={dataRef}
                    onChange={(e) => setDataRef(e.target.value)}
                    className="w-full bg-[#0b1736] border border-blue-900/70 rounded-xl px-2.5 py-2 text-xs text-white"
                  />
                </div>

                <div className="md:col-span-3">
                  <label className="block text-[11px] text-blue-200/80 mb-1">Posição no Ciclo</label>
                  <select
                    disabled={escala === '5x2'}
                    value={offsetSeguro}
                    onChange={(e) => setPosicaoCiclo(Number(e.target.value))}
                    className="w-full bg-[#0b1736] border border-blue-900/70 rounded-xl px-2.5 py-2 text-xs text-white disabled:opacity-50"
                  >
                    {opcoesCiclo.map((op) => (
                      <option key={op.offset} value={op.offset}>{op.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex flex-wrap items-center gap-1 text-[10px]">
                  <span className="text-blue-300/70 mr-1">Projeção ({escala}):</span>
                  {previewDias.map((p) => (
                    <span
                      key={p.iso}
                      className={`px-1.5 py-0.5 rounded border ${
                        p.status === 'Trabalhando'
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                          : 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30'
                      }`}
                    >
                      {p.data}: {p.status === 'Trabalhando' ? 'Trab' : p.status}
                    </span>
                  ))}
                </div>

                <div className="flex gap-2">
                  {editandoId && (
                    <button
                      type="button"
                      onClick={limparFormulario}
                      className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs"
                    >
                      Cancelar
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={salvando}
                    className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-medium py-2 px-4 rounded-xl"
                  >
                    {editandoId ? <Check className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
                    {salvando ? 'Salvando...' : editandoId ? 'Salvar Alterações' : 'Cadastrar Colaborador'}
                  </button>
                </div>
              </div>
            </form>

            {/* Lista da Equipe da Área */}
            <div className="p-5 overflow-y-auto flex-1 space-y-4">
              {equipe.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-sm text-blue-200/70 mb-3">
                    Nenhum colaborador cadastrado nesta área ({areaAtual?.nome}).
                  </p>
                  {isMasterAdmin && areaAtualId === AREA_PADRAO_ID && (
                    <button
                      type="button"
                      disabled={salvando}
                      onClick={() =>
                        executarAcaoSegura(() => onLoadDefault(), 'Equipe padrão carregada!')
                      }
                      className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-medium px-4 py-2 rounded-xl"
                    >
                      <Database className="w-4 h-4" /> Carregar Equipe Padrão (14)
                    </button>
                  )}
                </div>
              ) : (
                turnosArea.map((t) => {
                  const listaTurno = equipe.filter((m) => m.turno === t.id);
                  if (listaTurno.length === 0) return null;
                  return (
                    <div key={t.id}>
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-cyan-300/80 mb-2">
                        {t.label} ({listaTurno.length}) — Ordem Cronológica
                      </h4>
                      <div className="divide-y divide-blue-900/50 border border-blue-900/60 rounded-xl overflow-hidden">
                        {listaTurno.map((m, idx) => {
                          const emailMembroNorm = m.email?.trim().toLowerCase() || '';
                          const acesso = isMasterAdmin && emailMembroNorm
                            ? usuariosAutorizados.find((u) => u.email === emailMembroNorm)
                            : null;
                          const bloqueado = Boolean(acesso?.bloqueado);
                          const acessoPlantao = normalizarAcessoPlantonistas(
                            plantonistasPermissoes?.[emailMembroNorm]
                          );

                          return (
                            <div
                              key={m.id}
                              className={`flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 ${
                                bloqueado ? 'bg-rose-950/25' : 'bg-[#08132e] hover:bg-[#0d1d42]'
                              }`}
                            >
                              <div className="flex items-center gap-3">
                                <div className="flex flex-col gap-0.5">
                                  <button
                                    type="button"
                                    disabled={idx === 0 || salvando}
                                    onClick={() => moverOrdem(listaTurno, idx, -1)}
                                    title="Mover para cima"
                                    className="p-0.5 text-blue-300/70 hover:text-white disabled:opacity-25"
                                  >
                                    <ArrowUp className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx === listaTurno.length - 1 || salvando}
                                    onClick={() => moverOrdem(listaTurno, idx, 1)}
                                    title="Mover para baixo"
                                    className="p-0.5 text-blue-300/70 hover:text-white disabled:opacity-25"
                                  >
                                    <ArrowDown className="w-3.5 h-3.5" />
                                  </button>
                                </div>

                                {m.fotoUrl ? (
                                  <img src={m.fotoUrl} alt={m.nome} className="w-9 h-9 rounded-full object-cover border border-blue-500/50" />
                                ) : (
                                  <div className="w-9 h-9 rounded-full bg-blue-900/70 border border-blue-700/60 flex items-center justify-center text-xs font-bold text-blue-200">
                                    {m.nome.slice(0, 2).toUpperCase()}
                                  </div>
                                )}

                                <div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-[11px] font-mono text-cyan-400">#{idx + 1}</span>
                                    <span className="font-semibold text-sm text-white">{m.nome}</span>
                                    <span className="text-[10px] bg-blue-900/70 text-cyan-200 border border-blue-700/60 px-2 py-0.5 rounded-md font-medium">
                                      {m.cargo || 'Analista'}
                                    </span>
                                    {isMasterAdmin && acessoPlantao !== 'nenhum' && (
                                      <span
                                        className={`inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-semibold border ${
                                          acessoPlantao === 'editar'
                                            ? 'bg-amber-500/20 text-amber-200 border-amber-400/50'
                                            : 'bg-cyan-500/15 text-cyan-200 border-cyan-400/40'
                                        }`}
                                      >
                                        <Clock className="w-2.5 h-2.5" />
                                        Plantonistas: {acessoPlantao === 'editar' ? 'Gestão' : 'Leitura'}
                                      </span>
                                    )}
                                    {bloqueado && (
                                      <span className="text-[10px] bg-rose-600 text-white px-2 py-0.5 rounded-full font-bold">
                                        BLOQUEADO
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px] text-blue-200/70">
                                    {m.email || 'Sem e-mail vinculado'} • Escala <strong>{m.escala}</strong> (Base: {m.dataBase?.split('-').reverse().join('/')})
                                  </div>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5">
                                {isMasterAdmin && acesso && onSavePlantonistasPermissoes && (
                                  <select
                                    disabled={salvando}
                                    value={acessoPlantao}
                                    onChange={(e) =>
                                      handleAlterarPermissaoPlantonistas(emailMembroNorm, e.target.value)
                                    }
                                    title="Permissão individual no módulo Plantonistas desta área"
                                    className="bg-[#060d1f] border border-amber-500/40 rounded-lg px-2 py-1 text-[11px] text-amber-200 focus:outline-none focus:border-amber-400 disabled:opacity-50"
                                  >
                                    <option value="nenhum">Plantonistas: Sem acesso</option>
                                    <option value="visualizar">Plantonistas: Visualizador</option>
                                    <option value="editar">Plantonistas: Gestão/Edição</option>
                                  </select>
                                )}

                                {isMasterAdmin && acesso && (
                                  <div className="flex items-center gap-1.5 bg-[#060d1f] border border-blue-900/70 rounded-lg px-2.5 py-1 text-[11px]">
                                    <KeyRound className="w-3 h-3 text-amber-400" />
                                    <span className="font-mono text-amber-300">{acesso.token}</span>
                                    <span className={`text-[10px] px-1.5 rounded ${acesso.tokenUsado ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}>
                                      {acesso.tokenUsado ? 'Ativo' : 'Pendente'}
                                    </span>
                                    {!acesso.tokenUsado && (
                                      <button
                                        type="button"
                                        disabled={salvando}
                                        onClick={() =>
                                          executarAcaoSegura(
                                            () => onApproveAccess(emailMembroNorm),
                                            `Acesso liberado para ${m.nome}.`
                                          )
                                        }
                                        className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-[10px] font-semibold px-2 py-0.5 rounded transition"
                                      >
                                        Liberar
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => copiarConvite(m.nome, emailMembroNorm, acesso.token)}
                                      title="Copiar convite"
                                      className="text-blue-300 hover:text-white ml-1"
                                    >
                                      {copiadoEmail === emailMembroNorm ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={salvando}
                                      onClick={() => {
                                        if (confirm(`Gerar novo Token de Acesso para ${m.nome}?`)) {
                                          executarAcaoSegura(
                                            () => onRegenerateToken(emailMembroNorm),
                                            'Novo token gerado.'
                                          );
                                        }
                                      }}
                                      title="Gerar novo token"
                                      className="text-blue-300 hover:text-amber-300 disabled:opacity-50"
                                    >
                                      <RefreshCw className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                )}

                                {isMasterAdmin && acesso && (
                                  <button
                                    type="button"
                                    disabled={salvando}
                                    onClick={() =>
                                      executarAcaoSegura(
                                        () => onToggleBlock(emailMembroNorm, !bloqueado),
                                        bloqueado ? 'Acesso desbloqueado.' : 'Acesso bloqueado.'
                                      )
                                    }
                                    title={bloqueado ? 'Desbloquear acesso' : 'Bloquear acesso'}
                                    className={`p-1.5 rounded-lg border text-xs disabled:opacity-50 ${
                                      bloqueado
                                        ? 'bg-emerald-600/20 border-emerald-500/40 text-emerald-300 hover:bg-emerald-600/30'
                                        : 'bg-amber-600/15 border-amber-500/30 text-amber-300 hover:bg-amber-600/30'
                                    }`}
                                  >
                                    {bloqueado ? <ShieldCheck className="w-4 h-4" /> : <Ban className="w-4 h-4" />}
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => preencherEdicao(m)}
                                  title="Editar colaborador"
                                  className="p-1.5 text-blue-300 hover:text-white rounded-lg hover:bg-blue-900/50"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>

                                <button
                                  type="button"
                                  disabled={salvando}
                                  onClick={() => {
                                    if (confirm(`Excluir ${m.nome} desta escala?`)) {
                                      executarAcaoSegura(async () => {
                                        await onDeleteMember(m);
                                        if (
                                          isMasterAdmin &&
                                          onSavePlantonistasPermissoes &&
                                          emailMembroNorm &&
                                          plantonistasPermissoes?.[emailMembroNorm]
                                        ) {
                                          const proximoMapa = { ...plantonistasPermissoes };
                                          delete proximoMapa[emailMembroNorm];
                                          await onSavePlantonistasPermissoes(proximoMapa);
                                        }
                                        if (editandoId === m.id) limparFormulario();
                                      }, 'Colaborador removido.');
                                    }
                                  }}
                                  title="Excluir colaborador"
                                  className="p-1.5 text-blue-300 hover:text-rose-400 rounded-lg hover:bg-blue-900/50 disabled:opacity-50"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </>
        )}

        {/* ================================================================= */}
        {/* ABA 2: PERFIS SOMENTE VISUALIZAÇÃO & PROMOÇÃO P/ GESTÃO           */}
        {/* ================================================================= */}
        {isMasterAdmin && abaModal === 'visualizadores' && (
          <>
            <form onSubmit={handleSubmitVisualizador} className="p-5 bg-[#060d1f] border-b border-blue-900/60 space-y-3">
              <div className="p-3 rounded-xl bg-cyan-950/35 border border-cyan-500/35 text-[11px] text-cyan-100">
                <strong>Controle de Autonomia (Exclusivo Master):</strong> cadastre perfis para visualização das escalas sem criar colunas na grade e defina individualmente o acesso ao painel <strong>Plantonistas</strong> de <strong>{areaAtual?.nome || 'NOC 24×7'}</strong> (<em>Sem acesso</em>, <em>Visualizador</em> ou <em>Gestão/Edição</em>).
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                <div className="md:col-span-4">
                  <label className="block text-[11px] text-blue-200/80 mb-1">Nome Completo</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Carlos Silva"
                    value={visNome}
                    onChange={(e) => setVisNome(e.target.value)}
                    className="w-full bg-[#0b1736] border border-blue-900/70 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>

                <div className="md:col-span-4">
                  <label className="block text-[11px] text-blue-200/80 mb-1">Cargo / Setor</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Coordenação"
                    value={visCargo}
                    onChange={(e) => setVisCargo(e.target.value)}
                    className="w-full bg-[#0b1736] border border-blue-900/70 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>

                <div className="md:col-span-4">
                  <label className="block text-[11px] text-blue-200/80 mb-1">E-mail de Acesso</label>
                  <input
                    type="email"
                    required
                    placeholder="usuario@empresa.com.br"
                    value={visEmail}
                    onChange={(e) => setVisEmail(e.target.value)}
                    className="w-full bg-[#0b1736] border border-blue-900/70 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                <div className="md:col-span-4">
                  <label className="block text-[11px] text-blue-200/80 mb-1">Área Liberada</label>
                  <select
                    value={visAreaId}
                    onChange={(e) => setVisAreaId(e.target.value)}
                    className="w-full bg-[#0b1736] border border-blue-900/70 rounded-xl px-2.5 py-2 text-xs text-white"
                  >
                    {listaAreasSelect.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.nome}
                      </option>
                    ))}
                    <option value="todas">Todas as Áreas</option>
                  </select>
                </div>

                <div className="md:col-span-4">
                  <label className="block text-[11px] text-blue-200/80 mb-1">Acesso na Escala Principal</label>
                  <select
                    value={visRole}
                    onChange={(e) => setVisRole(e.target.value)}
                    className="w-full bg-[#0b1736] border border-blue-900/70 rounded-xl px-2.5 py-2 text-xs text-white"
                  >
                    <option value="visualizador">Visualizador (Leitura)</option>
                    <option value="gestor">Gestão (Edição)</option>
                  </select>
                </div>

                <div className="md:col-span-4">
                  <label className="block text-[11px] text-amber-200/90 mb-1">
                    Plantonistas ({areaAtual?.nome || 'Área Atual'})
                  </label>
                  <select
                    value={visPlantonistasAcesso}
                    onChange={(e) => setVisPlantonistasAcesso(e.target.value)}
                    className="w-full bg-[#0b1736] border border-amber-500/40 rounded-xl px-2.5 py-2 text-xs text-amber-200"
                  >
                    <option value="nenhum">Sem acesso</option>
                    <option value="visualizar">Visualizador (Leitura)</option>
                    <option value="editar">Gestão / Edição</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                {editandoVisEmail ? (
                  <span className="text-[11px] text-cyan-300">
                    Editando perfil: <strong>{editandoVisEmail}</strong>
                  </span>
                ) : (
                  <span />
                )}

                <div className="flex items-center gap-2">
                  {editandoVisEmail && (
                    <button
                      type="button"
                      onClick={limparFormularioVisualizador}
                      className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs"
                    >
                      Cancelar
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={salvando}
                    className="flex items-center gap-1.5 bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-slate-950 font-bold text-xs py-2 px-4 rounded-xl transition"
                  >
                    {editandoVisEmail ? <Check className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    {salvando
                      ? 'Salvando...'
                      : editandoVisEmail
                      ? 'Salvar Alterações'
                      : 'Cadastrar Perfil'}
                  </button>
                </div>
              </div>
            </form>

            <div className="p-5 overflow-y-auto flex-1">
              {perfisAcessoExternos.length === 0 ? (
                <div className="text-center py-10 text-xs text-blue-200/65">
                  Nenhum perfil de visualização ou gestão delegada cadastrado para esta área ainda.
                </div>
              ) : (
                <div className="divide-y divide-blue-900/50 border border-blue-900/60 rounded-xl overflow-hidden">
                  {perfisAcessoExternos.map((v) => {
                    const emailVisNorm = v.email?.trim().toLowerCase() || '';
                    const bloqueado = Boolean(v.bloqueado);
                    const isGestaoDelegada = v.role === 'gestor';
                    const emEdicao = editandoVisEmail === emailVisNorm;
                    const acessoPlantao = normalizarAcessoPlantonistas(
                      plantonistasPermissoes?.[emailVisNorm]
                    );
                    const nomeAreaEscopo =
                      v.areaId === 'todas'
                        ? 'Todas as Áreas'
                        : areas.find((a) => a.id === v.areaId)?.nome || areaAtual?.nome;

                    return (
                      <div
                        key={emailVisNorm}
                        className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 ${
                          emEdicao
                            ? 'bg-blue-900/40 ring-1 ring-inset ring-cyan-400/60'
                            : bloqueado
                            ? 'bg-rose-950/25'
                            : 'bg-[#08132e] hover:bg-[#0d1d42]'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-9 h-9 rounded-full border flex items-center justify-center text-xs font-bold ${
                              isGestaoDelegada
                                ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                                : 'bg-cyan-500/15 border-cyan-400/40 text-cyan-200'
                            }`}
                          >
                            {String(v.nome || emailVisNorm).slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-sm text-white">{v.nome}</span>
                              {isGestaoDelegada ? (
                                <span className="inline-flex items-center gap-1 text-[10px] bg-amber-500/20 text-amber-200 border border-amber-400/50 px-2 py-0.5 rounded-full font-bold">
                                  <Shield className="w-3 h-3" /> Gestão (Edição Liberada)
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[10px] bg-cyan-500/20 text-cyan-200 border border-cyan-400/40 px-2 py-0.5 rounded-full font-semibold">
                                  <Eye className="w-3 h-3" /> Somente Visualização
                                </span>
                              )}
                              <span className="text-[10px] bg-blue-950 text-blue-200 border border-blue-800 px-2 py-0.5 rounded-md">
                                {nomeAreaEscopo}
                              </span>
                              {acessoPlantao !== 'nenhum' && (
                                <span
                                  className={`inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-semibold border ${
                                    acessoPlantao === 'editar'
                                      ? 'bg-amber-500/20 text-amber-200 border-amber-400/50'
                                      : 'bg-cyan-500/15 text-cyan-200 border-cyan-400/40'
                                  }`}
                                >
                                  <Clock className="w-2.5 h-2.5" />
                                  Plantonistas: {acessoPlantao === 'editar' ? 'Gestão' : 'Leitura'}
                                </span>
                              )}
                              {bloqueado && (
                                <span className="text-[10px] bg-rose-600 text-white px-2 py-0.5 rounded-full font-bold">
                                  BLOQUEADO
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-blue-200/70">
                              {emailVisNorm} • {v.cargo || 'Observador'}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {/* Seletor Individual do Módulo Plantonistas */}
                          {onSavePlantonistasPermissoes && (
                            <select
                              disabled={salvando}
                              value={acessoPlantao}
                              onChange={(e) =>
                                handleAlterarPermissaoPlantonistas(emailVisNorm, e.target.value)
                              }
                              title="Permissão individual no módulo Plantonistas desta área"
                              className="bg-[#060d1f] border border-amber-500/40 rounded-lg px-2 py-1 text-[11px] text-amber-200 focus:outline-none focus:border-amber-400 disabled:opacity-50"
                            >
                              <option value="nenhum">Plantonistas: Sem acesso</option>
                              <option value="visualizar">Plantonistas: Visualizador</option>
                              <option value="editar">Plantonistas: Gestão/Edição</option>
                            </select>
                          )}

                          {/* Botão Exclusivo do Master para Promover para Gestão ou Reverter para Visualizador */}
                          <button
                            type="button"
                            disabled={salvando}
                            onClick={() => {
                              const proximoRole = isGestaoDelegada ? 'visualizador' : 'gestor';
                              const msg = isGestaoDelegada
                                ? `Reverter ${v.nome} para "Somente Visualização" (remover permissão de edição)?`
                                : `Liberar acesso de "Gestão (Edição)" para ${v.nome} na área ${nomeAreaEscopo}?`;
                              if (confirm(msg)) {
                                executarAcaoSegura(
                                  () => onChangeUserRole(emailVisNorm, proximoRole),
                                  'Nível de acesso atualizado.'
                                );
                              }
                            }}
                            className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg border transition disabled:opacity-50 ${
                              isGestaoDelegada
                                ? 'bg-slate-800 hover:bg-slate-700 border-slate-600 text-slate-200'
                                : 'bg-amber-600/25 hover:bg-amber-600 border-amber-400/50 text-amber-200 hover:text-white'
                            }`}
                          >
                            <Shield className="w-3 h-3" />
                            {isGestaoDelegada ? 'Reverter p/ Visualizador' : 'Liberar Gestão (Edição)'}
                          </button>

                          <div className="flex items-center gap-1.5 bg-[#060d1f] border border-blue-900/70 rounded-lg px-2.5 py-1 text-[11px]">
                            <KeyRound className="w-3 h-3 text-amber-400" />
                            <span className="font-mono text-amber-300">{v.token}</span>
                            <span className={`text-[10px] px-1.5 rounded ${v.tokenUsado ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}>
                              {v.tokenUsado ? 'Ativo' : 'Pendente'}
                            </span>
                            {!v.tokenUsado && (
                              <button
                                type="button"
                                disabled={salvando}
                                onClick={() =>
                                  executarAcaoSegura(
                                    () => onApproveAccess(emailVisNorm),
                                    `Acesso liberado para ${v.nome}.`
                                  )
                                }
                                className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-[10px] font-semibold px-2 py-0.5 rounded transition"
                              >
                                Liberar
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => copiarConvite(v.nome, emailVisNorm, v.token)}
                              title="Copiar convite"
                              className="text-blue-300 hover:text-white ml-1"
                            >
                              {copiadoEmail === emailVisNorm ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              type="button"
                              disabled={salvando}
                              onClick={() => {
                                if (confirm(`Gerar novo Token para ${v.nome}?`)) {
                                  executarAcaoSegura(
                                    () => onRegenerateToken(emailVisNorm),
                                    'Novo token gerado.'
                                  );
                                }
                              }}
                              title="Gerar novo token"
                              className="text-blue-300 hover:text-amber-300 disabled:opacity-50"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <button
                            type="button"
                            disabled={salvando}
                            onClick={() =>
                              executarAcaoSegura(
                                () => onToggleBlock(emailVisNorm, !bloqueado),
                                bloqueado ? 'Acesso desbloqueado.' : 'Acesso bloqueado.'
                              )
                            }
                            title={bloqueado ? 'Desbloquear acesso' : 'Bloquear acesso'}
                            className={`p-1.5 rounded-lg border text-xs disabled:opacity-50 ${
                              bloqueado
                                ? 'bg-emerald-600/20 border-emerald-500/40 text-emerald-300 hover:bg-emerald-600/30'
                                : 'bg-amber-600/15 border-amber-500/30 text-amber-300 hover:bg-amber-600/30'
                            }`}
                          >
                            {bloqueado ? <ShieldCheck className="w-4 h-4" /> : <Ban className="w-4 h-4" />}
                          </button>

                          <button
                            type="button"
                            onClick={() => preencherEdicaoVisualizador(v)}
                            title="Editar perfil"
                            className="p-1.5 text-blue-300 hover:text-white rounded-lg hover:bg-blue-900/50"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            disabled={salvando}
                            onClick={() => {
                              if (confirm(`Remover completamente o acesso de ${v.nome}?`)) {
                                executarAcaoSegura(async () => {
                                  await onDeleteViewer(emailVisNorm);
                                  if (
                                    onSavePlantonistasPermissoes &&
                                    plantonistasPermissoes?.[emailVisNorm]
                                  ) {
                                    const proximoMapa = { ...plantonistasPermissoes };
                                    delete proximoMapa[emailVisNorm];
                                    await onSavePlantonistasPermissoes(proximoMapa);
                                  }
                                  if (editandoVisEmail === emailVisNorm) {
                                    limparFormularioVisualizador();
                                  }
                                }, 'Perfil removido.');
                              }
                            }}
                            title="Remover perfil"
                            className="p-1.5 text-blue-300 hover:text-rose-400 rounded-lg hover:bg-blue-900/50 disabled:opacity-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}