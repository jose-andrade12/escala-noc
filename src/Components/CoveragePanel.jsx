// src/components/CoveragePanel.jsx
import React from 'react';
import { ShieldCheck, AlertTriangle, ShieldAlert, Home, Building2 } from 'lucide-react';
import { TURNOS, avaliarCoberturaTurno } from '../utils/scheduleEngine';

export default function CoveragePanel({ dataSelecionada, equipe, excecoesMap }) {
  const estilosNivel = {
    verde: {
      border: 'border-emerald-500/40 bg-emerald-950/20',
      badge: 'bg-emerald-500/20 text-emerald-300',
      icon: <ShieldCheck className="w-5 h-5 text-emerald-400" />,
      texto: 'Cobertura Normal',
    },
    amarelo: {
      border: 'border-amber-500/40 bg-amber-950/20',
      badge: 'bg-amber-500/20 text-amber-300',
      icon: <AlertTriangle className="w-5 h-5 text-amber-400" />,
      texto: 'Atenção (Contingência)',
    },
    vermelho: {
      border: 'border-rose-500/50 bg-rose-950/30',
      badge: 'bg-rose-500/20 text-rose-300',
      icon: <ShieldAlert className="w-5 h-5 text-rose-400" />,
      texto: 'Risco Operacional',
    },
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      {TURNOS.map((turno) => {
        const membros = equipe.filter((a) => a.turno === turno.id);
        const cov = avaliarCoberturaTurno(turno.id, membros, dataSelecionada, excecoesMap);
        const st = estilosNivel[cov.nivel];

        return (
          <div key={turno.id} className={`rounded-xl border p-4 transition-all ${st.border}`}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                {turno.horario}
              </span>
              {st.icon}
            </div>
            <h3 className="font-bold text-slate-100 text-base mb-1">{turno.label}</h3>
            <div className="flex items-center gap-2 mb-3">
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${st.badge}`}>
                {st.texto} ({cov.ativos}/{membros.length})
              </span>
            </div>

            <div className="flex items-center gap-4 text-xs text-slate-300 border-t border-slate-800 pt-2">
              <span className="flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5 text-teal-400" /> {cov.presencial} Presencial
              </span>
              <span className="flex items-center gap-1">
                <Home className="w-3.5 h-3.5 text-purple-400" /> {cov.home} Home
              </span>
            </div>

            {cov.ausentes.length > 0 && (
              <p className="text-[11px] text-slate-400 mt-2 truncate">
                Ausentes: {cov.ausentes.map((x) => `${x.nome.split(' ')[0]} (${x.status})`).join(', ')}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}