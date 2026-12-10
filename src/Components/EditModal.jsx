import React, { useState } from 'react';
import { X, RotateCcw, Save, CalendarRange, Repeat } from 'lucide-react';
import { STATUS_CONFIG } from '../utils/scheduleEngine';

export default function EditModal({
  alvo,
  equipe,
  onClose,
  onSaveSingle,
  onRestore,
  onSaveRange,
  onStartSequence4x2,
}) {
  const isLote = alvo.modo === 'lote';
  const [analistaId, setAnalistaId] = useState(alvo.analista?.id || equipe[0]?.id || '');
  const [status, setStatus] = useState(alvo.statusAtual || 'Férias');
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

  const handleMoldarSequencia = async () => {
    const dataFormatada = alvo.data.split('-').reverse().join('/');
    if (
      !confirm(
        `Definir ${dataFormatada} como Dia 1 de 4 da sequência de trabalho de ${alvo.analista.nome}?\n\nIsso moldará automaticamente 4 dias trabalhando + Folga + DSR a partir desta data para este mês e todos os próximos.`
      )
    ) {
      return;
    }
    setSalvando(true);
    try {
      await onStartSequence4x2(alvo.analista.id, alvo.data, true);
      onClose();
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-[#0b1736] border border-blue-800/70 rounded-2xl w-full max-w-md p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            {isLote ? <CalendarRange className="w-5 h-5 text-cyan-400" /> : null}
            {isLote
              ? 'Lançar Férias / Ausência em Período'
              : `${alvo.analista.nome} — ${alvo.data.split('-').reverse().join('/')}`}
          </h3>
          <button onClick={onClose} className="text-blue-300/70 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Botão Rápido para Moldar a Sequência 4x2 */}
        {!isLote && alvo.analista.escala === '4x2' && (
          <div className="mb-4 p-3 rounded-xl bg-[#060d1f] border border-cyan-700/50">
            <p className="text-[11px] text-blue-200/80 mb-2">
              Deseja iniciar o ciclo de <strong>4 dias trabalhados + Folga + DSR</strong> a partir desta data?
            </p>
            <button
              type="button"
              disabled={salvando}
              onClick={handleMoldarSequencia}
              className="w-full flex items-center justify-center gap-1.5 bg-cyan-600/25 hover:bg-cyan-600/40 border border-cyan-500/50 text-cyan-200 text-xs font-semibold py-2 px-3 rounded-lg transition"
            >
              <Repeat className="w-3.5 h-3.5" /> Iniciar Sequência 4×2 (Dia 1 de 4) Aqui
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {isLote && (
            <>
              <div>
                <label className="block text-xs text-blue-200/80 mb-1">Colaborador</label>
                <select
                  value={analistaId}
                  onChange={(e) => setAnalistaId(e.target.value)}
                  className="w-full bg-[#060d1f] border border-blue-900/70 rounded-xl px-3 py-2 text-xs text-white"
                >
                  {equipe.map((a) => (
                    <option key={a.id} value={a.id}>{a.nome}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-blue-200/80 mb-1">Data Início</label>
                  <input
                    type="date"
                    required
                    value={dataInicio}
                    onChange={(e) => setDataInicio(e.target.value)}
                    className="w-full bg-[#060d1f] border border-blue-900/70 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-blue-200/80 mb-1">Data Fim</label>
                  <input
                    type="date"
                    required
                    value={dataFim}
                    onChange={(e) => setDataFim(e.target.value)}
                    className="w-full bg-[#060d1f] border border-blue-900/70 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="block text-xs text-blue-200/80 mb-1.5">Status na Escala</label>
            <div className="grid grid-cols-2 gap-2">
              {Object.keys(STATUS_CONFIG).map((st) => (
                <button
                  type="button"
                  key={st}
                  onClick={() => setStatus(st)}
                  className={`text-left px-3 py-2 rounded-xl border text-xs font-medium transition ${
                    status === st
                      ? st === 'Férias'
                        ? 'border-fuchsia-300 bg-fuchsia-600 text-white font-bold'
                        : 'border-blue-400 bg-blue-600/30 text-white'
                      : 'border-blue-900/60 bg-[#060d1f] text-blue-200/80 hover:border-blue-700'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs text-blue-200/80 mb-1">Observação (opcional)</label>
            <input
              type="text"
              placeholder="Ex: Férias programadas / Cobrindo folga"
              value={obs}
              onChange={(e) => setObs(e.target.value)}
              className="w-full bg-[#060d1f] border border-blue-900/70 rounded-xl px-3 py-2 text-xs text-white"
            />
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-blue-900/60">
            {!isLote && alvo.manual ? (
              <button
                type="button"
                onClick={async () => {
                  await onRestore(alvo.analista.id, alvo.data);
                  onClose();
                }}
                className="flex items-center gap-1.5 text-xs text-amber-400 hover:text-amber-300"
              >
                <RotateCcw className="w-4 h-4" /> Voltar ao automático
              </button>
            ) : <span />}

            <button
              type="submit"
              disabled={salvando}
              className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium px-4 py-2 rounded-xl"
            >
              <Save className="w-4 h-4" /> {salvando ? 'Salvando...' : 'Salvar Alteração'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}