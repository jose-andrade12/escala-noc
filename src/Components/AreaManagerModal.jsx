import React, { useState } from 'react';
import { X, Layers, Plus, Trash2, Check, Pencil, Shield } from 'lucide-react';
import { AREA_PADRAO_ID, PALETA_HEADERS_TURNO } from '../utils/scheduleEngine';
import HelpTip from './HelpTip';

const TURNO_TEMPLATE = {
  label: '',
  horario: '08:00 às 17:00',
  corHeader: 'bg-[#0d2847] text-cyan-200 border-cyan-700/50',
  minNormal: 2,
  minAtencao: 1,
  operacional24x7: true,
};

export default function AreaManagerModal({
  areas,
  areaAtualId,
  onSelectArea,
  onSaveArea,
  onDeleteArea,
  onClose,
}) {
  const [editandoId, setEditandoId] = useState(null);
  const [nome, setNome] = useState('');
  const [subtitulo, setSubtitulo] = useState('');
  const [turnos, setTurnos] = useState([
    { ...TURNO_TEMPLATE, label: 'Turno Manhã', horario: '06:00 às 15:00' },
    { ...TURNO_TEMPLATE, label: 'Turno Tarde', horario: '14:00 às 23:00', corHeader: 'bg-[#172554] text-indigo-200 border-indigo-700/50' },
  ]);
  const [salvando, setSalvando] = useState(false);

  const limparForm = () => {
    setEditandoId(null);
    setNome('');
    setSubtitulo('');
    setTurnos([
      { ...TURNO_TEMPLATE, label: 'Turno Manhã', horario: '06:00 às 15:00' },
      { ...TURNO_TEMPLATE, label: 'Turno Tarde', horario: '14:00 às 23:00', corHeader: 'bg-[#172554] text-indigo-200 border-indigo-700/50' },
    ]);
  };

  const iniciarEdicao = (area) => {
    setEditandoId(area.id);
    setNome(area.nome);
    setSubtitulo(area.subtitulo || '');
    setTurnos(JSON.parse(JSON.stringify(area.turnos || [])));
  };

  const atualizarTurno = (idx, patch) => {
    setTurnos((prev) => prev.map((t, i) => (i === idx ? { ...t, ...patch } : t)));
  };

  const adicionarTurno = () => {
    const cor = PALETA_HEADERS_TURNO[turnos.length % PALETA_HEADERS_TURNO.length].classe;
    setTurnos((prev) => [
      ...prev,
      { ...TURNO_TEMPLATE, label: `Turno ${prev.length + 1}`, corHeader: cor },
    ]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!nome.trim() || turnos.length === 0) return;
    setSalvando(true);
    try {
      await onSaveArea({
        id: editandoId,
        nome: nome.trim(),
        subtitulo: subtitulo.trim() || 'Gestão de Escala & Cobertura',
        turnos,
      });
      limparForm();
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4">
      <div className="bg-[#0b1736] border border-blue-800/80 rounded-2xl w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="px-5 py-4 bg-[#071128] border-b border-blue-900/70 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/40 flex items-center justify-center">
              <Layers className="w-5 h-5 text-cyan-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-white">
                  Gerenciar Áreas & Operações
                </h2>
                <HelpTip
                  title="Multi-Áreas Isoladas"
                  text="Crie áreas diferentes (ex.: Service Desk, Infraestrutura Cloud, Segurança, Suporte N2). Cada área possui sua própria equipe, turnos, escala, banco de horas e perfis de visualização totalmente isolados."
                />
              </div>
              <p className="text-xs text-blue-200/70">
                Crie departamentos independentes e personalize os turnos de cada operação
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 bg-[#060d1f] hover:bg-rose-950/60 text-blue-300 hover:text-rose-300 rounded-xl border border-blue-900/70"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-5 text-xs">
          {/* Lista de Áreas Existentes */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-300 mb-2">
              Áreas Cadastradas ({areas.length})
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {areas.map((a) => {
                const ativa = a.id === areaAtualId;
                return (
                  <div
                    key={a.id}
                    className={`p-3 rounded-xl border flex items-center justify-between gap-2 transition ${
                      ativa
                        ? 'bg-blue-900/35 border-cyan-400/70'
                        : 'bg-[#060d1f] border-blue-900/70 hover:border-blue-700'
                    }`}
                  >
                    <div
                      onClick={() => {
                        onSelectArea(a.id);
                        onClose();
                      }}
                      className="min-w-0 flex-1 cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-white truncate">{a.nome}</span>
                        {ativa && (
                          <span className="text-[10px] bg-cyan-500 text-slate-950 font-bold px-2 py-0.2 rounded-full">
                            Ativa
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-blue-300/75 truncate">{a.subtitulo}</div>
                      <div className="text-[10px] text-blue-300/60 mt-1">
                        {(a.turnos || []).length} turnos configurados
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => iniciarEdicao(a)}
                        title="Editar turnos e nome desta área"
                        className="p-1.5 text-blue-300 hover:text-white rounded-lg hover:bg-blue-900/50"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      {a.id !== AREA_PADRAO_ID && (
                        <button
                          type="button"
                          onClick={() => {
                            if (confirm(`Excluir a área "${a.nome}"?`)) {
                              onDeleteArea(a.id);
                            }
                          }}
                          title="Excluir área"
                          className="p-1.5 text-blue-300 hover:text-rose-400 rounded-lg hover:bg-blue-900/50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Formulário Criar / Editar Área */}
          <form onSubmit={handleSubmit} className="bg-[#060d1f] border border-blue-900/70 rounded-2xl p-4 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                {editandoId ? `Editando Área: ${nome}` : 'Criar Nova Área / Departamento'}
              </h3>
              {editandoId && (
                <button
                  type="button"
                  onClick={limparForm}
                  className="text-[11px] text-blue-300 hover:text-white underline"
                >
                  Cancelar edição
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-blue-200/80 mb-1">Nome da Área</label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Service Desk N1, Segurança, Cloud..."
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  className="w-full bg-[#0b1736] border border-blue-800 rounded-xl px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-blue-200/80 mb-1">Subtítulo / Descrição</label>
                <input
                  type="text"
                  placeholder="Ex: Atendimento Corporativo • 24×7"
                  value={subtitulo}
                  onChange={(e) => setSubtitulo(e.target.value)}
                  className="w-full bg-[#0b1736] border border-blue-800 rounded-xl px-3 py-2 text-white"
                />
              </div>
            </div>

            {/* Configuração de Turnos da Área */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-blue-200">
                  Turnos desta Área ({turnos.length})
                </span>
                <button
                  type="button"
                  onClick={adicionarTurno}
                  className="inline-flex items-center gap-1 bg-blue-600/25 hover:bg-blue-600 border border-blue-500/50 text-cyan-200 hover:text-white text-[11px] px-2.5 py-1 rounded-lg"
                >
                  <Plus className="w-3.5 h-3.5" /> Adicionar Turno
                </button>
              </div>

              <div className="space-y-2">
                {turnos.map((t, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-[#0b1736] border border-blue-900/70 rounded-xl p-2.5"
                  >
                    <div className="sm:col-span-3">
                      <label className="block text-[10px] text-blue-300/70 mb-0.5">Nome do Turno</label>
                      <input
                        type="text"
                        required
                        placeholder="Ex: Plantão Diurno"
                        value={t.label}
                        onChange={(e) => atualizarTurno(idx, { label: e.target.value })}
                        className="w-full bg-[#060d1f] border border-blue-800 rounded-lg px-2 py-1 text-white"
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <label className="block text-[10px] text-blue-300/70 mb-0.5">Horário</label>
                      <input
                        type="text"
                        required
                        placeholder="07:00 às 19:00"
                        value={t.horario}
                        onChange={(e) => atualizarTurno(idx, { horario: e.target.value })}
                        className="w-full bg-[#060d1f] border border-blue-800 rounded-lg px-2 py-1 text-white"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[10px] text-blue-300/70 mb-0.5">Mín. Normal</label>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={t.minNormal ?? 2}
                        onChange={(e) => atualizarTurno(idx, { minNormal: Number(e.target.value) })}
                        className="w-full bg-[#060d1f] border border-blue-800 rounded-lg px-2 py-1 text-white"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[10px] text-blue-300/70 mb-0.5">Mín. Atenção</label>
                      <input
                        type="number"
                        min={0}
                        max={20}
                        value={t.minAtencao ?? 1}
                        onChange={(e) => atualizarTurno(idx, { minAtencao: Number(e.target.value) })}
                        className="w-full bg-[#060d1f] border border-blue-800 rounded-lg px-2 py-1 text-white"
                      />
                    </div>

                    <div className="sm:col-span-2 flex items-center justify-end gap-1.5 pt-3 sm:pt-0">
                      <select
                        value={t.corHeader}
                        onChange={(e) => atualizarTurno(idx, { corHeader: e.target.value })}
                        className="bg-[#060d1f] border border-blue-800 rounded-lg px-1.5 py-1 text-[10px] text-blue-100"
                      >
                        {PALETA_HEADERS_TURNO.map((c) => (
                          <option key={c.id} value={c.classe}>
                            {c.label}
                          </option>
                        ))}
                      </select>

                      {turnos.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setTurnos((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-1 text-rose-300 hover:text-rose-200"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={salvando}
                className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold px-4 py-2 rounded-xl"
              >
                <Check className="w-4 h-4" />
                {salvando ? 'Salvando...' : editandoId ? 'Salvar Alterações da Área' : 'Criar e Abrir Área'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}