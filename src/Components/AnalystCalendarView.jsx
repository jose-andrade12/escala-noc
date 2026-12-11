import React, { useMemo } from 'react';
import { Calendar, X, Palmtree, Clock } from 'lucide-react';
import {
  TURNOS,
  STATUS_CONFIG,
  calcularStatusDia,
  formatDateISO,
  formatDateBR,
  extrairBlocosFeriasAnalista,
} from '../utils/scheduleEngine';
import HelpTip from './HelpTip';

const CABECALHO_SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export default function AnalystCalendarView({
  analista,
  mesAtual,
  excecoesMap,
  dataInspecao,
  isAdmin,
  onSelectDate,
  onEditCell,
  onClose,
}) {
  const turnoObj = TURNOS.find((t) => t.id === analista.turno);
  const nomeMes = new Date(mesAtual.ano, mesAtual.mes, 1).toLocaleDateString('pt-BR', {
    month: 'long',
    year: 'numeric',
  });
  const hojeISO = formatDateISO(new Date());

  const { celulasCalendario, resumoStatus, feriasDoMes } = useMemo(() => {
    const primeiroDia = new Date(mesAtual.ano, mesAtual.mes, 1);
    const totalDias = new Date(mesAtual.ano, mesAtual.mes + 1, 0).getDate();
    const offsetInicio = primeiroDia.getDay();

    const contagem = {};
    Object.keys(STATUS_CONFIG).forEach((k) => {
      contagem[k] = 0;
    });

    const celulas = [];
    for (let i = 0; i < offsetInicio; i++) {
      celulas.push({ vazio: true, key: `empty-${i}` });
    }

    for (let dia = 1; dia <= totalDias; dia++) {
      const d = new Date(mesAtual.ano, mesAtual.mes, dia);
      const iso = formatDateISO(d);
      const info = calcularStatusDia(analista, iso, excecoesMap);
      contagem[info.status] = (contagem[info.status] || 0) + 1;
      celulas.push({
        vazio: false,
        key: iso,
        dia,
        iso,
        fimDeSemana: d.getDay() === 0 || d.getDay() === 6,
        info,
      });
    }

    const prefixoMes = `${mesAtual.ano}-${String(mesAtual.mes + 1).padStart(2, '0')}`;
    const blocos = extrairBlocosFeriasAnalista(analista, excecoesMap).filter(
      (b) => b.inicioISO.startsWith(prefixoMes) || b.fimISO.startsWith(prefixoMes)
    );

    return { celulasCalendario: celulas, resumoStatus: contagem, feriasDoMes: blocos };
  }, [analista, mesAtual, excecoesMap]);

  return (
    <section className="bg-[#0b1736] border border-cyan-500/50 rounded-2xl p-4 md:p-5 mb-5 shadow-2xl">
      {/* Cabeçalho do Colaborador */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-blue-900/60">
        <div className="flex items-center gap-3">
          {analista.fotoUrl ? (
            <img
              src={analista.fotoUrl}
              alt={analista.nome}
              className="w-12 h-12 rounded-full object-cover border-2 border-cyan-400"
            />
          ) : (
            <div className="w-12 h-12 rounded-full bg-blue-900 border border-cyan-400/60 flex items-center justify-center text-sm font-bold text-cyan-200">
              {analista.nome.slice(0, 2).toUpperCase()}
            </div>
          )}

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base md:text-lg font-bold text-white">{analista.nome}</h2>
              <span className="text-[11px] bg-blue-600/30 border border-blue-400/40 text-cyan-200 px-2.5 py-0.5 rounded-full font-medium">
                {analista.cargo || 'Analista NOC'}
              </span>
              <span className="text-[11px] bg-[#060d1f] border border-blue-800 text-blue-200 px-2.5 py-0.5 rounded-full">
                {turnoObj?.label} ({turnoObj?.horario}) • Escala {analista.escala}
              </span>
              <HelpTip
                title="Calendário Individual do Colaborador"
                text="Visão mensal detalhada da escala do colaborador selecionado. Mostra o status previsto para cada dia do mês, horário do turno, observações lançadas e resumo de férias. Gestores podem clicar em qualquer dia do calendário para editar."
              />
            </div>
            <p className="text-xs text-cyan-300 capitalize mt-0.5 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" /> Calendário de {nomeMes}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="flex items-center gap-1.5 bg-[#060d1f] hover:bg-blue-950 border border-blue-800 text-blue-200 hover:text-white text-xs px-3 py-2 rounded-xl transition"
        >
          <X className="w-4 h-4" /> Fechar Calendário Individual
        </button>
      </div>

      {/* Faixa de Férias do Colaborador no Mês (se houver) */}
      {feriasDoMes.length > 0 && (
        <div className="mb-4 p-3 rounded-xl bg-fuchsia-950/45 border border-fuchsia-400/50 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-fuchsia-200 font-semibold">
            <Palmtree className="w-4 h-4 text-fuchsia-300" />
            <span>Período de Férias Programado:</span>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-white">
            {feriasDoMes.map((f) => (
              <span key={f.id} className="bg-fuchsia-600/40 border border-fuchsia-300/50 px-3 py-1 rounded-lg">
                Saída: <strong>{formatDateBR(f.inicioISO)}</strong> • <strong>{f.dias} dias</strong> • Retorno:{' '}
                <strong className="text-emerald-300">{formatDateBR(f.retornoISO)}</strong>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Resumo de Dias no Mês */}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        {Object.entries(STATUS_CONFIG).map(([nome, cfg]) => {
          const qtd = resumoStatus[nome] || 0;
          if (qtd === 0) return null;
          return (
            <span
              key={nome}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium ${cfg.badge}`}
            >
              <span>{nome}:</span>
              <strong>{qtd} {qtd === 1 ? 'dia' : 'dias'}</strong>
            </span>
          );
        })}
      </div>

      {/* Grade de Calendário Mensal (7 colunas) */}
      <div className="grid grid-cols-7 gap-1.5 md:gap-2">
        {CABECALHO_SEMANA.map((diaSem, i) => (
          <div
            key={diaSem}
            className={`text-center text-[11px] font-bold uppercase py-1.5 rounded-lg bg-[#060d1f] border border-blue-900/50 ${
              i === 0 || i === 6 ? 'text-amber-400' : 'text-blue-300/80'
            }`}
          >
            {diaSem}
          </div>
        ))}

        {celulasCalendario.map((cell) => {
          if (cell.vazio) {
            return <div key={cell.key} className="min-h-[78px] rounded-xl bg-[#060d1f]/40 border border-blue-950/40" />;
          }

          const { status, obs, manual } = cell.info;
          const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.Trabalhando;
          const isFerias = status === 'Férias';
          const isHoje = cell.iso === hojeISO;
          const isInspecionado = cell.iso === dataInspecao;

          return (
            <div
              key={cell.key}
              onClick={() => {
                onSelectDate?.(cell.iso);
                if (isAdmin) {
                  onEditCell?.({
                    modo: 'unico',
                    analista,
                    data: cell.iso,
                    statusAtual: status,
                    obsAtual: obs,
                    manual,
                  });
                }
              }}
              className={`min-h-[84px] rounded-xl p-2 border flex flex-col justify-between transition ${
                isFerias
                  ? 'bg-fuchsia-950/55 border-fuchsia-400/70'
                  : 'bg-[#071128] border-blue-900/60 hover:border-blue-600'
              } ${isInspecionado ? 'ring-2 ring-cyan-400' : ''} ${isAdmin ? 'cursor-pointer' : ''}`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`text-xs font-bold ${
                    isHoje
                      ? 'bg-cyan-500 text-slate-950 px-1.5 py-0.5 rounded-md'
                      : cell.fimDeSemana
                      ? 'text-amber-400'
                      : 'text-blue-100'
                  }`}
                >
                  {String(cell.dia).padStart(2, '0')}
                </span>

                {manual && (
                  <span title="Alterado manualmente" className="w-2 h-2 rounded-full bg-white" />
                )}
              </div>

              <div className="my-1">
                <span className={`block text-center py-1 px-1 rounded-md border text-[10px] md:text-[11px] font-semibold truncate ${cfg.badge}`}>
                  {status}
                </span>
              </div>

              <div className="text-[10px] text-blue-300/70 truncate">
                {obs ? (
                  <span className="text-cyan-200" title={obs}>{obs}</span>
                ) : cfg.ativo ? (
                  <span className="inline-flex items-center gap-0.5">
                    <Clock className="w-2.5 h-2.5" /> {turnoObj?.horario}
                  </span>
                ) : (
                  <span>Descanso / Ausência</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}