import React, { useState, useEffect } from 'react';
import { Clock, Calendar } from 'lucide-react';
import {
  TURNOS,
  STATUS_CONFIG,
  avaliarCoberturaTurno,
  obterTurnoVigenteAgora,
  formatDateShortBR,
} from '../utils/scheduleEngine';
import HelpTip from './HelpTip';

const DIAS_CURTOS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export default function CoveragePanel({ dataSelecionada, equipe, excecoesMap }) {
  const [agora, setAgora] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setAgora(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const [ano, mes, dia] = dataSelecionada.split('-').map(Number);
  const dataObj = new Date(ano, mes - 1, dia);
  const dataFormatada = `${String(dia).padStart(2, '0')}/${String(mes).padStart(2, '0')}/${ano} (${DIAS_CURTOS[dataObj.getDay()]})`;
  const horaFormatada = agora.toLocaleTimeString('pt-BR');
  const turnoVigente = obterTurnoVigenteAgora(agora);

  const pillNivel = {
    verde: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
    amarelo: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
    vermelho: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  };

  const textoNivel = {
    verde: 'Normal',
    amarelo: 'Atenção',
    vermelho: 'Crítico',
  };

  return (
    <section className="bg-[#0b1736]/90 border border-blue-900/60 rounded-2xl p-4 mb-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-xs font-bold uppercase tracking-wider text-white">Visão Agora</span>
          <span className="text-xs font-semibold text-cyan-300 flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5" /> {dataFormatada}
          </span>
          <HelpTip
            title="Visão Agora (Cobertura por Turno)"
            text="Mostra em tempo real quem está ativo e quem está ausente em cada turno na data selecionada (clique em qualquer dia na grade abaixo para simular). Normal = 3 a 4 ativos; Atenção = 2 ativos; Crítico = 0 ou 1 ativo. Colaboradores em Férias exibem saída, total de dias e data de retorno."
          />
        </div>

        <div className="flex items-center gap-2 bg-[#060d1f] border border-blue-900/70 px-3 py-1 rounded-full text-xs">
          <Clock className="w-3.5 h-3.5 text-blue-300" />
          <span className="font-mono text-white">{horaFormatada}</span>
          <span className="bg-blue-600/30 text-cyan-200 border border-blue-500/40 px-2 py-0.5 rounded-full font-medium">
            {turnoVigente}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {TURNOS.map((turno) => {
          const membros = equipe.filter((a) => a.turno === turno.id);
          const cov = avaliarCoberturaTurno(turno.id, membros, dataSelecionada, excecoesMap);
          const isVigente = turno.label === turnoVigente;

          return (
            <div
              key={turno.id}
              className={`rounded-xl border p-3.5 bg-[#071128] transition ${
                isVigente ? 'border-cyan-400/60 shadow-md shadow-blue-950/60' : 'border-blue-900/50'
              }`}
            >
              <div className="flex items-start justify-between gap-2 mb-3">
                <div>
                  <h3 className="font-bold text-sm text-white">{turno.label}</h3>
                  <p className="text-[11px] text-blue-200/65">{turno.horario}</p>
                </div>

                <span className={`text-[11px] px-2.5 py-0.5 rounded-full border font-medium ${pillNivel[cov.nivel]}`}>
                  ● {cov.ativos}/{cov.total} • {textoNivel[cov.nivel]}
                </span>
              </div>

              <div className="space-y-1.5 min-h-[76px]">
                {cov.ativosLista.length === 0 ? (
                  <p className="text-xs text-rose-400 italic py-2">Nenhum analista ativo neste turno</p>
                ) : (
                  cov.ativosLista.map((a) => {
                    const cfg = STATUS_CONFIG[a.status] || STATUS_CONFIG.Trabalhando;
                    return (
                      <div
                        key={a.id}
                        className="flex items-center justify-between bg-[#0d1d42] border border-blue-900/50 rounded-lg px-2.5 py-1.5 text-xs"
                      >
                        <span className="text-white font-medium truncate">{a.nome}</span>
                        <span className={`text-[10px] px-2 py-0.5 rounded border font-medium ${cfg.badge}`}>
                          {a.status}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="mt-3 pt-2.5 border-t border-blue-900/50">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-blue-300/60 mb-1.5">
                  Ausentes / Folga
                </p>
                {cov.ausentesLista.length === 0 ? (
                  <span className="text-[11px] text-blue-300/50">Equipe completa</span>
                ) : (
                  <div className="flex flex-col gap-1.5">
                    {cov.ausentesLista.map((a) => {
                      const isFerias = a.status === 'Férias';
                      const cfg = STATUS_CONFIG[a.status] || STATUS_CONFIG.Folga;
                      const f = a.feriasInfo;

                      if (isFerias) {
                        return (
                          <div
                            key={a.id}
                            className="bg-fuchsia-600/90 text-white border border-fuchsia-300 rounded-lg px-2.5 py-1.5 text-[11px] shadow-xs shadow-fuchsia-500/40"
                          >
                            <div className="flex items-center justify-between font-bold">
                              <span>{a.nome.split(' ')[0]} (Férias)</span>
                              {f && (
                                <span className="bg-fuchsia-950/60 px-1.5 py-0.5 rounded text-[10px]">
                                  {f.dias} {f.dias === 1 ? 'dia' : 'dias'}
                                </span>
                              )}
                            </div>
                            {f && (
                              <div className="text-[10px] text-fuchsia-100 mt-0.5">
                                Saída: <strong>{formatDateShortBR(f.inicioISO)}</strong> • Retorno:{' '}
                                <strong>{formatDateShortBR(f.retornoISO)}</strong>
                              </div>
                            )}
                          </div>
                        );
                      }

                      return (
                        <span
                          key={a.id}
                          className="inline-flex items-center gap-1.5 bg-[#0d1d42] border border-blue-900/60 rounded-md px-2 py-1 text-[11px] text-blue-100"
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
                          {a.nome.split(' ')[0]} <span className="text-blue-300/75">({a.status})</span>
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}