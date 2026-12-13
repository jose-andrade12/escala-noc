import React, { useMemo } from 'react';
import { Palmtree, CalendarCheck2, Clock, ArrowRight } from 'lucide-react';
import { TURNOS_PADRAO, consolidarPainelFerias, formatDateBR } from '../utils/scheduleEngine';
import HelpTip from './HelpTip';

export default function VacationsPanel({
  equipe,
  excecoesMap,
  dataReferencia,
  turnosArea = TURNOS_PADRAO,
  onSelectAnalista,
}) {
  const { emAndamento, proximas } = useMemo(
    () => consolidarPainelFerias(equipe, excecoesMap, dataReferencia, turnosArea),
    [equipe, excecoesMap, dataReferencia, turnosArea]
  );

  return (
    <section className="bg-[#0b1736]/90 border border-blue-900/60 rounded-2xl p-4 mb-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-lime-500/15 border border-lime-500/35 flex items-center justify-center">
            <Palmtree className="w-4 h-4 text-lime-300" />
          </div>
          <h2 className="text-xs font-bold uppercase tracking-wider text-white">
            Programação & Controle de Férias
          </h2>
          <HelpTip
            title="Painel de Férias"
            text="Agrupa automaticamente os períodos consecutivos lançados como Férias. Mostra quem está ausente na data selecionada, quantos dias dura o período, a data oficial de retorno e as próximas saídas programadas. Clique em um cartão para abrir o calendário mensal do colaborador."
          />
        </div>

        <div className="flex items-center gap-2 text-[11px]">
          <span className="bg-lime-500/15 border border-lime-500/35 text-lime-300 px-2.5 py-0.5 rounded-full font-medium">
            {emAndamento.length} em férias
          </span>
          <span className="bg-blue-950 border border-blue-800/70 text-cyan-200 px-2.5 py-0.5 rounded-full font-medium">
            {proximas.length} próximas
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Bloco 1: Em Férias Agora (borda padronizada igual aos demais boxes) */}
        <div className="bg-[#071128] border border-blue-900/60 rounded-xl p-3.5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] font-bold uppercase tracking-wider text-lime-300 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-lime-400 animate-pulse" />
              Em Férias Agora ({emAndamento.length})
            </span>
            <span className="text-[10px] text-blue-300/65">Ref: {formatDateBR(dataReferencia)}</span>
          </div>

          {emAndamento.length === 0 ? (
            <p className="text-xs text-blue-200/60 italic py-4 text-center">
              Nenhum colaborador em férias nesta data.
            </p>
          ) : (
            <div className="space-y-2.5">
              {emAndamento.map((f) => {
                const perc = Math.min(100, Math.round((f.diasDecorridos / f.dias) * 100));
                return (
                  <div
                    key={f.id}
                    onClick={() => onSelectAnalista?.(f.analista)}
                    title="Clique para abrir o calendário mensal deste colaborador"
                    className="bg-[#0d1d42] hover:bg-[#122654] border border-blue-900/60 rounded-xl p-3 cursor-pointer transition"
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {f.analista.fotoUrl ? (
                          <img
                            src={f.analista.fotoUrl}
                            alt={f.analista.nome}
                            className="w-8 h-8 rounded-full object-cover border border-lime-500/50"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-lime-500/15 border border-lime-500/40 flex items-center justify-center text-xs font-bold text-lime-300 shrink-0">
                            {f.analista.nome.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className="truncate">
                          <div className="text-xs font-bold text-white truncate">{f.analista.nome}</div>
                          <div className="text-[10px] text-blue-200/70">{f.turnoLabel}</div>
                        </div>
                      </div>

                      <span className="shrink-0 bg-lime-500/20 border border-lime-500/40 text-lime-300 text-[10px] font-bold px-2.5 py-0.5 rounded-full">
                        {f.dias} {f.dias === 1 ? 'dia' : 'dias'}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 bg-[#060d1f] rounded-lg px-2.5 py-1.5 text-[11px] border border-blue-900/60">
                      <div>
                        <span className="block text-[9px] uppercase text-blue-300/60">Saída</span>
                        <strong className="text-white">{formatDateBR(f.inicioISO)}</strong>
                      </div>
                      <div className="text-center">
                        <span className="block text-[9px] uppercase text-blue-300/60">Restantes</span>
                        <strong className="text-lime-300">
                          {f.diasRestantes === 0 ? 'Último dia' : `${f.diasRestantes} d`}
                        </strong>
                      </div>
                      <div className="text-right">
                        <span className="block text-[9px] uppercase text-blue-300/60">Retorno</span>
                        <strong className="text-cyan-300">{formatDateBR(f.retornoISO)}</strong>
                      </div>
                    </div>

                    {f.retornoUtilISO !== f.retornoISO && (
                      <div className="mt-1.5 text-[10px] text-cyan-300/80 text-right">
                        Retorno cai em folga/DSR • 1º dia de trabalho: <strong>{formatDateBR(f.retornoUtilISO)}</strong>
                      </div>
                    )}

                    <div className="w-full h-1 bg-blue-950 rounded-full mt-2 overflow-hidden">
                      <div className="bg-lime-400/80 h-full rounded-full" style={{ width: `${perc}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Bloco 2: Próximas Férias */}
        <div className="bg-[#071128] border border-blue-900/60 rounded-xl p-3.5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
              <CalendarCheck2 className="w-3.5 h-3.5" />
              Próximas Férias Programadas ({proximas.length})
            </span>
            <span className="text-[10px] text-blue-300/65">Ordem cronológica</span>
          </div>

          {proximas.length === 0 ? (
            <p className="text-xs text-blue-200/60 italic py-4 text-center">
              Nenhuma programação futura de férias lançada.
            </p>
          ) : (
            <div className="space-y-2 max-h-[250px] overflow-y-auto pr-1">
              {proximas.map((f) => (
                <div
                  key={f.id}
                  onClick={() => onSelectAnalista?.(f.analista)}
                  title="Clique para abrir o calendário mensal deste colaborador"
                  className="flex flex-wrap items-center justify-between gap-2 bg-[#0d1d42] hover:bg-[#122654] border border-blue-900/60 rounded-xl px-3 py-2.5 cursor-pointer transition"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-white truncate">{f.analista.nome}</span>
                      <span className="text-[10px] text-blue-300/70">({f.turnoLabel})</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-blue-200/80 mt-0.5">
                      <span>Saída: <strong className="text-white">{formatDateBR(f.inicioISO)}</strong></span>
                      <ArrowRight className="w-3 h-3 text-blue-400" />
                      <span>Retorno: <strong className="text-cyan-300">{formatDateBR(f.retornoISO)}</strong></span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[10px] bg-blue-950 border border-blue-800 text-cyan-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                      <Clock className="w-3 h-3" /> em {f.diasParaSair}d
                    </span>
                    <span className="text-[10px] bg-lime-500/20 border border-lime-500/40 text-lime-300 font-bold px-2 py-0.5 rounded-full">
                      {f.dias} {f.dias === 1 ? 'dia' : 'dias'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}