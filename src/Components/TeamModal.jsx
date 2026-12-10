import React, { useState } from 'react';
import { X, UserPlus, Pencil, Trash2, Check, Database } from 'lucide-react';
import { TURNOS } from '../utils/scheduleEngine';

export default function TeamModal({ equipe, onClose, onSaveMember, onDeleteMember, onLoadDefault }) {
  const [editandoId, setEditandoId] = useState(null);
  const [nome, setNome] = useState('');
  const [cargo, setCargo] = useState('Analista NOC');
  const [turno, setTurno] = useState('manha');
  const [escala, setEscala] = useState('4x2');
  const [dataBase, setDataBase] = useState('2026-12-01');
  const [salvando, setSalvando] = useState(false);

  const preencherEdicao = (m) => {
    setEditandoId(m.id);
    setNome(m.nome);
    setCargo(m.cargo || 'Analista NOC');
    setTurno(m.turno);
    setEscala(m.escala);
    setDataBase(m.dataBase || '2026-12-01');
  };

  const limparFormulario = () => {
    setEditandoId(null);
    setNome('');
    setCargo('Analista NOC');
    setTurno('manha');
    setEscala('4x2');
    setDataBase('2026-12-01');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!nome.trim()) return;
    setSalvando(true);
    try {
      await onSaveMember({ id: editandoId, nome: nome.trim(), cargo, turno, escala, dataBase });
      limparFormulario();
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div>
            <h3 className="text-lg font-bold text-white">Gerenciar Equipe & Ciclos 4x2</h3>
            <p className="text-xs text-slate-400">
              Ajuste a data de início do ciclo 4x2 (Dia 1 de trabalho) para alinhar a projeção automática.
            </p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1">
            <X className="w-5 h-5"/>
          </button>
        </div>

        {/* Formulário de Cadastro / Edição */}
        <form onSubmit={handleSubmit} className="p-5 bg-slate-950/60 border-b border-slate-800 grid grid-cols-1 md:grid-cols-6 gap-3 items-end">
          <div className="md:col-span-2">
            <label className="block text-[11px] text-slate-400 mb-1">Nome do Analista</label>
            <input
              type="text"
              required
              placeholder="Ex: Marcos Gregorio"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
            />
          </div>

          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Turno</label>
            <select
              value={turno}
              onChange={(e) => setTurno(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-white"
            >
              {TURNOS.map((t) => (
                <option key={t.id} value={t.id}>{t.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Escala</label>
            <select
              value={escala}
              onChange={(e) => setEscala(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-white"
            >
              <option value="4x2">4x2</option>
              <option value="5x2">5x2</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Início Ciclo (Dia 1)</label>
            <input
              type="date"
              required
              value={dataBase}
              onChange={(e) => setDataBase(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-white"
            />
          </div>

          <div className="flex gap-1.5">
            <button
              type="submit"
              disabled={salvando}
              className="flex-1 flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium py-2 px-3 rounded-lg"
            >
              {editandoId ? <Check className="w-4 h-4"/> : <UserPlus className="w-4 h-4"/>}
              {editandoId ? 'Salvar' : 'Adicionar'}
            </button>
            {editandoId && (
              <button
                type="button"
                onClick={limparFormulario}
                className="px-2.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs"
              >
                Cancelar
              </button>
            )}
          </div>
        </form>

        {/* Lista da Equipe */}
        <div className="p-5 overflow-y-auto flex-1 space-y-2">
          {equipe.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-sm text-slate-400 mb-3">Nenhum analista cadastrado no Firestore ainda.</p>
              <button
                onClick={onLoadDefault}
                className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium px-4 py-2 rounded-lg"
              >
                <Database className="w-4 h-4"/> Carregar Equipe Padrão (14)
              </button>
            </div>
          ) : (
            TURNOS.map((t) => {
              const listaTurno = equipe.filter((m) => m.turno === t.id);
              if (listaTurno.length === 0) return null;
              return (
                <div key={t.id} className="mb-4">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                    {t.label} ({listaTurno.length})
                  </h4>
                  <div className="divide-y divide-slate-800/80 border border-slate-800 rounded-xl overflow-hidden">
                    {listaTurno.map((m) => (
                      <div key={m.id} className="flex items-center justify-between px-4 py-2.5 bg-slate-900/80 hover:bg-slate-800/60">
                        <div>
                          <span className="font-semibold text-sm text-white">{m.nome}</span>
                          <span className="ml-2 text-xs text-slate-400">
                            {m.escala} • Base ciclo: {m.dataBase?.split('-').reverse().join('/')}
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => preencherEdicao(m)}
                            title="Editar analista / ciclo"
                            className="p-1.5 text-slate-400 hover:text-indigo-400 rounded-lg hover:bg-slate-800"
                          >
                            <Pencil className="w-4 h-4"/>
                          </button>
                          <button
                            onClick={() => {
                              if (confirm(`Remover ${m.nome} da escala?`)) onDeleteMember(m.id);
                            }}
                            title="Remover"
                            className="p-1.5 text-slate-400 hover:text-rose-400 rounded-lg hover:bg-slate-800"
                          >
                            <Trash2 className="w-4 h-4"/>
                          </button>
                        </div>
                      </div>
                    ))}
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