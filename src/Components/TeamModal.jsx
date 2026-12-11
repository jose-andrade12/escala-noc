import React, { useState } from 'react';
import {
  X, UserPlus, Pencil, Trash2, Check, Database, ArrowUp, ArrowDown,
  KeyRound, Copy, Ban, ShieldCheck, RefreshCw, Upload
} from 'lucide-react';
import {
  TURNOS,
  CICLO_4X2_OPCOES,
  calcularDataBasePorPosicao,
  gerarPreviewCiclo4x2,
  redimensionarImagemBase64,
} from '../utils/scheduleEngine';

const CARGOS_SUGERIDOS = [
  'Analista NOC',
  'Analista de Monitoramento',
  'Especialista em Observabilidade',
  'Monitoramento',
  'Observabilidade',
  'Coordenador / Gestor',
];

export default function TeamModal({
  equipe,
  usuariosAutorizados,
  onClose,
  onSaveMember,
  onReorderMembers,
  onDeleteMember,
  onToggleBlock,
  onRegenerateToken,
  onApproveAccess,
  onLoadDefault,
}) {
  const [editandoId, setEditandoId] = useState(null);
  const [nome, setNome] = useState('');
  const [cargo, setCargo] = useState('Analista NOC');
  const [email, setEmail] = useState('');
  const [fotoUrl, setFotoUrl] = useState('');
  const [turno, setTurno] = useState('manha');
  const [escala, setEscala] = useState('4x2');
  const [ordem, setOrdem] = useState(1);
  const [dataRef, setDataRef] = useState('2026-12-10');
  const [posicaoCiclo, setPosicaoCiclo] = useState(0);
  const [salvando, setSalvando] = useState(false);
  const [copiadoEmail, setCopiadoEmail] = useState('');

  const dataBaseCalculada = calcularDataBasePorPosicao(dataRef, escala === '4x2' ? posicaoCiclo : 0);
  const previewDias = gerarPreviewCiclo4x2(dataBaseCalculada, escala, 12);

  const preencherEdicao = (m) => {
    setEditandoId(m.id);
    setNome(m.nome);
    setCargo(m.cargo || 'Analista NOC');
    setEmail(m.email || '');
    setFotoUrl(m.fotoUrl || '');
    setTurno(m.turno);
    setEscala(m.escala);
    setOrdem(m.ordem || 1);
    setDataRef(m.dataBase || '2026-12-01');
    setPosicaoCiclo(0);
  };

  const limparFormulario = () => {
    setEditandoId(null);
    setNome('');
    setCargo('Analista NOC');
    setEmail('');
    setFotoUrl('');
    setTurno('manha');
    setEscala('4x2');
    setOrdem(equipe.filter((x) => x.turno === turno).length + 1);
    setPosicaoCiclo(0);
  };

  const handleUploadFoto = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const b64 = await redimensionarImagemBase64(file, 128);
      setFotoUrl(b64);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!nome.trim()) return;
    setSalvando(true);
    try {
      await onSaveMember({
        id: editandoId,
        nome: nome.trim(),
        cargo: cargo.trim() || 'Analista NOC',
        email: email.trim().toLowerCase(),
        fotoUrl: fotoUrl.trim(),
        turno,
        escala,
        ordem: Number(ordem) || 1,
        dataBase: dataBaseCalculada,
      });
      limparFormulario();
    } finally {
      setSalvando(false);
    }
  };

  const moverOrdem = async (listaTurno, index, direcao) => {
    const novoIdx = index + direcao;
    if (novoIdx < 0 || novoIdx >= listaTurno.length) return;
    const copia = [...listaTurno];
    const [removido] = copia.splice(index, 1);
    copia.splice(novoIdx, 0, removido);
    await onReorderMembers(copia);
  };

  const copiarConvite = (m, acesso) => {
    const texto = `Acesso Escala NOC 24x7\nLink: ${window.location.origin}${window.location.pathname}\nE-mail: ${m.email}\nToken de 1º Acesso: ${acesso.token}`;
    navigator.clipboard.writeText(texto);
    setCopiadoEmail(m.email);
    setTimeout(() => setCopiadoEmail(''), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 md:p-4">
      <div className="bg-[#0b1736] border border-blue-800/70 rounded-2xl w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-blue-900/60">
          <div>
            <h3 className="text-lg font-bold text-white">Gerenciar Equipe, Ordem Cronológica & Acessos</h3>
            <p className="text-xs text-blue-200/70">
              Cadastre colaboradores com cargo, e-mail e foto, defina a ordem das colunas e molde a sequência 4×2.
            </p>
          </div>
          <button onClick={onClose} className="text-blue-300/70 hover:text-white p-1">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Formulário de Cadastro / Edição */}
        <form onSubmit={handleSubmit} className="p-5 bg-[#060d1f] border-b border-blue-900/60 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-3">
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

            <div className="md:col-span-3">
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

            <div className="md:col-span-3">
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
                onChange={(e) => setTurno(e.target.value)}
                className="w-full bg-[#0b1736] border border-blue-900/70 rounded-xl px-2.5 py-2 text-xs text-white"
              >
                {TURNOS.map((t) => (
                  <option key={t.id} value={t.id}>{t.label}</option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block text-[11px] text-blue-200/80 mb-1">Ordem Coluna</label>
              <input
                type="number"
                min={1}
                max={50}
                value={ordem}
                onChange={(e) => setOrdem(e.target.value)}
                className="w-full bg-[#0b1736] border border-blue-900/70 rounded-xl px-2.5 py-2 text-xs text-white"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-[11px] text-blue-200/80 mb-1">Escala</label>
              <select
                value={escala}
                onChange={(e) => setEscala(e.target.value)}
                className="w-full bg-[#0b1736] border border-blue-900/70 rounded-xl px-2.5 py-2 text-xs text-white"
              >
                <option value="4x2">4×2</option>
                <option value="5x2">5×2</option>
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
              <label className="block text-[11px] text-blue-200/80 mb-1">Posição na Sequência 4×2</label>
              <select
                disabled={escala !== '4x2'}
                value={posicaoCiclo}
                onChange={(e) => setPosicaoCiclo(Number(e.target.value))}
                className="w-full bg-[#0b1736] border border-blue-900/70 rounded-xl px-2.5 py-2 text-xs text-white disabled:opacity-50"
              >
                {CICLO_4X2_OPCOES.map((op) => (
                  <option key={op.offset} value={op.offset}>{op.label}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Prévia visual da sequência contínua */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-1 text-[10px]">
              <span className="text-blue-300/70 mr-1">Projeção automática:</span>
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
                className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium py-2 px-4 rounded-xl"
              >
                {editandoId ? <Check className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
                {editandoId ? 'Salvar Alterações' : 'Cadastrar Colaborador'}
              </button>
            </div>
          </div>
        </form>

        {/* Lista da Equipe e Controle de Tokens / Bloqueio */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {equipe.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-sm text-blue-200/70 mb-3">Nenhum colaborador cadastrado ainda.</p>
              <button
                onClick={onLoadDefault}
                className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium px-4 py-2 rounded-xl"
              >
                <Database className="w-4 h-4" /> Carregar Equipe Padrão (14)
              </button>
            </div>
          ) : (
            TURNOS.map((t) => {
              const listaTurno = equipe.filter((m) => m.turno === t.id);
              if (listaTurno.length === 0) return null;
              return (
                <div key={t.id}>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-cyan-300/80 mb-2">
                    {t.label} ({listaTurno.length}) — Ordem Cronológica
                  </h4>
                  <div className="divide-y divide-blue-900/50 border border-blue-900/60 rounded-xl overflow-hidden">
                    {listaTurno.map((m, idx) => {
                      const acesso = usuariosAutorizados.find((u) => u.email === m.email?.toLowerCase());
                      const bloqueado = Boolean(acesso?.bloqueado);

                      return (
                        <div
                          key={m.id}
                          className={`flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 ${
                            bloqueado ? 'bg-rose-950/25' : 'bg-[#08132e] hover:bg-[#0d1d42]'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            {/* Botões de Ordem Cronológica */}
                            <div className="flex flex-col gap-0.5">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => moverOrdem(listaTurno, idx, -1)}
                                title="Mover para esquerda"
                                className="p-0.5 text-blue-300/70 hover:text-white disabled:opacity-25"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === listaTurno.length - 1}
                                onClick={() => moverOrdem(listaTurno, idx, 1)}
                                title="Mover para direita"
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
                                  {m.cargo || 'Analista NOC'}
                                </span>
                                {bloqueado && (
                                  <span className="text-[10px] bg-rose-600 text-white px-2 py-0.5 rounded-full font-bold">
                                    BLOQUEADO
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-blue-200/70">
                                {m.email || 'Sem e-mail vinculado'} • {m.escala} (Base: {m.dataBase?.split('-').reverse().join('/')})
                              </div>
                            </div>
                          </div>

                          {/* Token & Ações */}
                          <div className="flex flex-wrap items-center gap-1.5">
                            {acesso && (
                              <div className="flex items-center gap-1.5 bg-[#060d1f] border border-blue-900/70 rounded-lg px-2.5 py-1 text-[11px]">
                                <KeyRound className="w-3 h-3 text-amber-400" />
                                <span className="font-mono text-amber-300">{acesso.token}</span>
                                <span className={`text-[10px] px-1.5 rounded ${acesso.tokenUsado ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}>
                                  {acesso.tokenUsado ? 'Ativo' : 'Pendente'}
                                </span>
                                {!acesso.tokenUsado && (
                                  <button
                                    type="button"
                                    onClick={() => onApproveAccess(m.email)}
                                    title="Liberar acesso imediatamente"
                                    className="bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-semibold px-2 py-0.5 rounded transition"
                                  >
                                    Liberar
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => copiarConvite(m, acesso)}
                                  title="Copiar e-mail e token de acesso"
                                  className="text-blue-300 hover:text-white ml-1"
                                >
                                  {copiadoEmail === m.email ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (confirm(`Gerar novo Token de Acesso para ${m.nome}?`)) {
                                      onRegenerateToken(m.email);
                                    }
                                  }}
                                  title="Gerar novo token"
                                  className="text-blue-300 hover:text-amber-300"
                                >
                                  <RefreshCw className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}

                            {acesso && (
                              <button
                                type="button"
                                onClick={() => onToggleBlock(m.email, !bloqueado)}
                                title={bloqueado ? 'Desbloquear acesso' : 'Bloquear acesso'}
                                className={`p-1.5 rounded-lg border text-xs ${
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
                              title="Editar colaborador e sequência 4x2"
                              className="p-1.5 text-blue-300 hover:text-white rounded-lg hover:bg-blue-900/50"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                if (confirm(`Excluir ${m.nome} e revogar completamente o acesso?`)) {
                                  onDeleteMember(m);
                                }
                              }}
                              title="Excluir colaborador"
                              className="p-1.5 text-blue-300 hover:text-rose-400 rounded-lg hover:bg-blue-900/50"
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
      </div>
    </div>
  );
}