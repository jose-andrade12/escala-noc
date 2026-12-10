// src/components/EditModal.jsx
import React, { useState } from 'react';
import { X, RotateCcw, Save, CalendarRange } from 'lucide-react';
import { STATUS_CONFIG } from '../utils/scheduleEngine';

export default function EditModal({ alvo, equipe, onClose, onSaveSingle, onRestore, onSaveRange }) {
  const isLote = alvo.modo === 'lote';
  const [analistaId, setAnalistaId] = useState(alvo.analista?.id || equipe[0]?.id || '');
  const [status, setStatus] = useState(alvo.statusAtual || 'Home');
  const [obs, setObs] = useState(alvo.obsAtual || '');
  const [dataInicio, setDataInicio] = useState(alvo.data || '');
  const [dataFim, setDataFim] = useState(alvo.data || '');
  const [salvando, setSalvando] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSalvando(true);
    try {
      if (isLote) {
        await onSaveRange(analistaId, dataInicio, dataFim, status, obs);
      } else {
        await onSaveSingle(alvo.analista.id, alvo.data, status, obs);
      }
      onClose();
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            {isLote ? <CalendarRange className="w-5 h-5 text-indigo-400" /> : null}
            {isLote ? 'Lançar Férias / Período' : `${alvo.analista.nome} — ${alvo.data}`}
          </h3>
          <button onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {isLote && (
            <>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Analista</label>
                <select
                  value={analistaId}
                  onChange={(e) => setAnalistaId(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
                >
                  {equipe.map((a) => (
                    <option key={a.id} value={a.id}>{a.nome}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Data Início</label>
                  <input
                    type="date"
                    required
                    value={dataInicio}
                    onChange={(e) => setDataInicio(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Data Fim</label>
                  <input
                    type="date"
                    required
                    value={dataFim}
                    onChange={(e) => setDataFim(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="block text-xs text-slate-400 mb-1">Status na Escala</label>
            <div className="grid grid-cols-2 gap-2">
              {Object.keys(STATUS_CONFIG).map((st) => (
                <button
                  type="button"
                  key={st}
                  onClick={() => setStatus(st)}
                  className={`text-left px-3 py-2 rounded-lg border text-xs font-medium transition ${
                    status === st
                      ? 'border-indigo-500 bg-indigo-500/20 text-white'
                      : 'border-slate-800 bg-slate-800/50 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Observação (opcional)</label>
            <input
              type="text"
              placeholder="Ex: Cobrindo folga / Compensando feriado"
              value={obs}
              onChange={(e) => setObs(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
            />
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-800">
            {!isLote && alvo.manual ? (
              <button
                type="button"
                onClick={async () => {
                  await onRestore(alvo.analista.id, alvo.data);
                  onClose();
                }}
                className="flex items-center gap-1.5 text-xs text-amber-400 hover:text-amber-300"
              >
                <RotateCcw className="w-4 h-4" /> Voltar ao 4x2 automático
              </button>
            ) : <span />}

            <button
              type="submit"
              disabled={salvando}
              className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium px-4 py-2 rounded-lg"
            >
              <Save className="w-4 h-4" /> {salvando ? 'Salvando...' : 'Salvar Alteração'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}