import React, { useState } from 'react';
import { X, Save, RotateCcw, RefreshCw, AlertCircle } from 'lucide-react';
import { STATUS_CONFIG, formatDateBR } from '../utils/scheduleEngine';

const LISTA_STATUS = Object.keys(STATUS_CONFIG);

function executarComLimiteTempo(promise, ms = 8000) {
  let timerId;
  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(
      () =>
        reject(
          new Error(
            'Tempo limite excedido ao gravar no Firestore. Verifique se a cota diária gratuita foi atingida ou sua conexão.'
          )
        ),
      ms
    );
  });

  return Promise.race([promise, timeoutPromise]).finally(() => {
    clearTimeout(timerId);
  });
}

export default function EditModal({
  alvo,
  equipe = [],
  onClose,
  onSaveSingle,
  onRestore,
  onSaveRange,
  onStartSequence4x2,
}) {
  const isLote = alvo?.modo === 'lote';
  const escalaAlvo = alvo?.analista?.escala || '4x2';
  const mostrarBlocoCiclo = !isLote && escalaAlvo !== '5x2';

  const [analistaId, setAnalistaId] = useState(
    alvo?.analista?.id || equipe[0]?.id || ''
  );
  const [dataInicio, setDataInicio] = useState(alvo?.data || '');
  const [dataFim, setDataFim] = useState(alvo?.data || '');
  const [status, setStatus] = useState(alvo?.statusAtual || 'Férias');
  const [obs, setObs] = useState(alvo?.obsAtual || '');
  const [salvando, setSalvando] = useState(false);
  const [erroModal, setErroModal] = useState('');

  const handleSalvarUnico = async (e) => {
    e.preventDefault();
    if (!alvo?.analista?.id || !alvo?.data || salvando) return;
    setErroModal('');
    setSalvando(true);
    try {
      await executarComLimiteTempo(
        onSaveSingle(alvo.analista.id, alvo.data, status, obs)
      );
      onClose();
    } catch (err) {
      setErroModal(err?.message || 'Não foi possível salvar a alteração.');
    } finally {
      setSalvando(false);
    }
  };

  const handleSalvarLote = async (e) => {
    e.preventDefault();
    if (!analistaId || !dataInicio || !dataFim || salvando) return;
    if (dataFim < dataInicio) {
      setErroModal('A data final não pode ser anterior à data inicial.');
      return;
    }
    setErroModal('');
    setSalvando(true);
    try {
      await executarComLimiteTempo(
        onSaveRange(analistaId, dataInicio, dataFim, status, obs)
      );
      onClose();
    } catch (err) {
      setErroModal(err?.message || 'Não foi possível lançar o período.');
    } finally {
      setSalvando(false);
    }
  };

  const handleIniciarSequencia = async () => {
    if (!alvo?.analista?.id || !alvo?.data || salvando) return;
    setErroModal('');
    setSalvando(true);
    try {
      await executarComLimiteTempo(
        onStartSequence4x2(alvo.analista.id, alvo.data, true)
      );
      onClose();
    } catch (err) {
      setErroModal(err?.message || 'Não foi possível reiniciar a sequência.');
    } finally {
      setSalvando(false);
    }
  };

  const handleRestaurarAutomatico = async () => {
    if (!alvo?.analista?.id || !alvo?.data || salvando) return;
    setErroModal('');
    setSalvando(true);
    try {
      await executarComLimiteTempo(onRestore(alvo.analista.id, alvo.data));
      onClose();
    } catch (err) {
      setErroModal(err?.message || 'Não foi possível restaurar o status automático.');
    } finally {
      setSalvando(false);
    }
  };

  const renderGradeStatus = () => (
    <div className="grid grid-cols-2 gap-2">
      {LISTA_STATUS.map((st) => {
        const dotClass = STATUS_CONFIG[st]?.dot || 'bg-slate-400';
        const selecionado = status === st;
        return (
          <button
            type="button"
            key={st}
            onClick={() => setStatus(st)}
            className={`last:odd:col-span-2 flex items-center gap-2 px-3 py-2 rounded-xl border text-left font-medium transition ${
              selecionado
                ? 'bg-blue-600/35 border-cyan-400 text-white'
                : 'bg-[#060d1f] border-blue-900/70 text-blue-200/80 hover:border-blue-700'
            }`}
          >
            <span className={`w-2 h-2 rounded-full shrink-0 ${dotClass}`} />
            <span className="truncate">{st}</span>
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-[#0b1736] border border-blue-800/80 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
        {/* Cabeçalho */}
        <div className="px-5 py-4 bg-[#071128] border-b border-blue-900/60 flex items-center justify-between">
          <h3 className="text-base font-bold text-white">
            {isLote
              ? 'Lançar Férias / Ausência em Período'
              : `${alvo?.analista?.nome || 'Colaborador'} — ${formatDateBR(alvo?.data)}`}
          </h3>
          <button
            type="button"
            disabled={salvando}
            onClick={onClose}
            className="text-blue-300/70 hover:text-white disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {erroModal && (
          <div className="mx-5 mt-4 p-3 rounded-xl bg-rose-950/80 border border-rose-500/50 text-rose-200 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{erroModal}</span>
          </div>
        )}

        {isLote ? (
          <form onSubmit={handleSalvarLote} className="p-5 space-y-4 text-xs">
            <div>
              <label className="block text-blue-200/80 mb-1">Colaborador</label>
              <select
                required
                value={analistaId}
                onChange={(e) => setAnalistaId(e.target.value)}
                className="w-full bg-[#060d1f] border border-blue-800 rounded-xl px-3 py-2 text-white"
              >
                {equipe.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nome}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-blue-200/80 mb-1">Data Início</label>
                <input
                  type="date"
                  required
                  value={dataInicio}
                  onChange={(e) => {
                    const novaData = e.target.value;
                    setDataInicio(novaData);
                    if (dataFim && novaData > dataFim) {
                      setDataFim(novaData);
                    }
                  }}
                  className="w-full bg-[#060d1f] border border-blue-800 rounded-xl px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-blue-200/80 mb-1">Data Fim</label>
                <input
                  type="date"
                  required
                  min={dataInicio || undefined}
                  value={dataFim}
                  onChange={(e) => setDataFim(e.target.value)}
                  className="w-full bg-[#060d1f] border border-blue-800 rounded-xl px-3 py-2 text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-blue-200/80 mb-1.5">Status do Período</label>
              {renderGradeStatus()}
            </div>

            <div>
              <label className="block text-blue-200/80 mb-1">Observação (opcional)</label>
              <input
                type="text"
                maxLength={200}
                placeholder={
                  status === 'Feriado'
                    ? 'Ex: Recesso / Feriado prolongado'
                    : 'Ex: Férias anuais programadas'
                }
                value={obs}
                onChange={(e) => setObs(e.target.value)}
                className="w-full bg-[#060d1f] border border-blue-800 rounded-xl px-3 py-2 text-white"
              />
            </div>

            <div className="pt-2 border-t border-blue-900/60 flex justify-end gap-2">
              <button
                type="button"
                disabled={salvando}
                onClick={onClose}
                className="px-4 py-2 text-blue-300/75 hover:text-white disabled:opacity-40"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={salvando || !analistaId}
                className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white font-semibold px-4 py-2 rounded-xl transition"
              >
                <Save className="w-4 h-4" />
                <span>{salvando ? 'Salvando...' : 'Aplicar Período'}</span>
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleSalvarUnico} className="p-5 space-y-4 text-xs">
            {/* Bloco Reiniciar Sequência (exibido apenas para escalas cíclicas) */}
            {mostrarBlocoCiclo && (
              <div className="bg-[#060d1f] border border-blue-900/70 rounded-xl p-3 space-y-2">
                <p className="text-[11px] text-blue-200/80">
                  {escalaAlvo === '4x2' ? (
                    <>
                      Deseja iniciar o ciclo de <strong>4 dias trabalhados + Folga + DSR</strong> a partir desta data?
                    </>
                  ) : (
                    <>
                      Deseja reiniciar o ciclo da escala <strong>{escalaAlvo}</strong> a partir desta data?
                    </>
                  )}
                </p>
                <button
                  type="button"
                  disabled={salvando}
                  onClick={handleIniciarSequencia}
                  className="w-full flex items-center justify-center gap-1.5 bg-cyan-950/60 hover:bg-cyan-900/60 border border-cyan-500/40 text-cyan-200 font-semibold py-2 px-3 rounded-lg transition disabled:opacity-50"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  {escalaAlvo === '4x2'
                    ? 'Iniciar Sequência 4×2 (Dia 1 de 4) Aqui'
                    : `Iniciar Ciclo ${escalaAlvo} (Dia 1) Aqui`}
                </button>
              </div>
            )}

            {/* Grade de Status */}
            <div>
              <label className="block text-blue-200/80 mb-1.5">Status na Escala</label>
              {renderGradeStatus()}
            </div>

            {/* Observação */}
            <div>
              <label className="block text-blue-200/80 mb-1">Observação (opcional)</label>
              <input
                type="text"
                maxLength={200}
                placeholder={
                  status === 'Feriado'
                    ? 'Ex: Confraternização Universal (Ano Novo)'
                    : 'Ex: Compensando o feriado de Natal'
                }
                value={obs}
                onChange={(e) => setObs(e.target.value)}
                className="w-full bg-[#060d1f] border border-blue-800 rounded-xl px-3 py-2 text-white"
              />
            </div>

            {/* Botões de Ação */}
            <div className="pt-3 border-t border-blue-900/60 flex items-center justify-between gap-2">
              {alvo?.manual ? (
                <button
                  type="button"
                  disabled={salvando}
                  onClick={handleRestaurarAutomatico}
                  className="flex items-center gap-1 text-amber-300 hover:text-amber-200 text-[11px] font-medium disabled:opacity-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Restaurar Automático
                </button>
              ) : (
                <span />
              )}

              <button
                type="submit"
                disabled={salvando}
                className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white font-semibold px-4 py-2 rounded-xl transition"
              >
                <Save className="w-4 h-4" />
                <span>{salvando ? 'Salvando...' : 'Salvar'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}