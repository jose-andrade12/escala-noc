import React, { useMemo } from 'react';
import { Calendar, X, Palmtree, Clock } from 'lucide-react';
import {
  TURNOS_PADRAO,
  STATUS_CONFIG,
  calcularStatusDia,
  formatDateISO,
  formatDateBR,
  extrairBlocosFeriasAnalista,
} from '../utils/scheduleEngine';
import HelpTip from './HelpTip';

const CABECALHO_SEMANA = [
  { curto: 'D', completo: 'Dom' },
  { curto: 'S', completo: 'Seg' },
  { curto: 'T', completo: 'Ter' },
  { curto: 'Q', completo: 'Qua' },
  { curto: 'Q', completo: 'Qui' },
  { curto: 'S', completo: 'Sex' },
  { curto: 'S', completo: 'Sáb' },
];

const LABEL_CURTA_MOBILE = {
  Trabalhando: 'Trab',
  Presencial: 'Pres',
  Home: 'Home',
  Folga: 'Folga',
  DSR: 'DSR',
  Férias: 'Férias',
  Compensando: 'Comp',
  'Em Processo': 'Proc',
};

function sanitizarUrlFoto(url) {
  if (!url || typeof url !== 'string') return '';
  const limpa = url.trim();
  if (
    limpa.length <= 160000 &&
    /^data:image\/(jpeg|jpg|png|webp);base64,[a-zA-Z0-9+/=]+$/i.test(limpa)
  ) {
    return limpa;
  }
  try {
    const parsed = new URL(limpa);
    if (
      parsed.protocol === 'https:' &&
      !parsed.username &&
      !parsed.password &&
      limpa.length <= 500
    ) {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

export default function AnalystCalendarView({
  analista,
  mesAtual,
  excecoesMap,
  dataInspecao,
  turnosArea = TURNOS_PADRAO,
  isAdmin,
  onSelectDate,
  onEditCell,
  onClose,
}) {
  const turnoObj = turnosArea.find((t) => t.id === analista.turno);
  const fotoSegura = sanitizarUrlFoto(analista.fotoUrl);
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
    const blocos = extrairBlocosFeriasAnalista(analista, excecoesMap, turnosArea).filter(
      (b) => b.inicioISO.startsWith(prefixoMes) || b.fimISO.startsWith(prefixoMes)
    );

    return { celulasCalendario: celulas, resumoStatus: contagem, feriasDoMes: blocos };
  }, [analista, mesAtual, excecoesMap, turnosArea]);

  return (
    <section className="bg-[#0b1736] border border-cyan-500/50 rounded-2xl p-3 sm:p-5 mb-5 shadow-2xl">
      {/* Cabeçalho do Colaborador */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-4 border-b border-blue-900/60">
        <div className="flex items-center gap-3 min-w-0">
          {fotoSegura ? (
            <img
              src={fotoSegura}
              alt={analista.nome}
              referrerPolicy="no-referrer"
              className="w-11 h-11 sm:w-12 sm:h-12 rounded-full object-cover border-2 border-cyan-400 shrink-0"
            />
          ) : (
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-blue-900 border border-cyan-400/60 flex items-center justify-center text-sm font-bold text-cyan-200 shrink-0">
              {analista.nome.slice(0, 2).toUpperCase()}
            </div>
          )}

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <h2 className="text-sm sm:text-lg font-bold text-white truncate">{analista.nome}</h2>
              <span className="text-[10px] sm:text-[11px] bg-blue-600/30 border border-blue-400/40 text-cyan-200 px-2 py-0.5 rounded-full font-medium">
                {analista.cargo || 'Analista'}
              </span>
              <HelpTip
                title="Calendário Individual do Colaborador"
                text="Visão mensal detalhada da escala do colaborador selecionado. Mostra o status previsto para cada dia do mês, horário do turno da área, observações lançadas e resumo de férias."
              />
            </div>
            <p className="text-[11px] sm:text-xs text-blue-200/80 mt-0.5">
              {turnoObj ? `${turnoObj.label} (${turnoObj.horario})` : analista.turno} • Escala {analista.escala}
            </p>
            <p className="text-[11px] sm:text-xs text-cyan-300 capitalize mt-0.5 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" /> Calendário de {nomeMes}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="self-start sm:self-auto flex items-center justify-center gap-1.5 bg-[#060d1f] hover:bg-blue-950 border border-blue-800 text-blue-200 hover:text-white text-xs px-3 py-2 rounded-xl transition w-full sm:w-auto"
        >
          <X className="w-4 h-4" /> Fechar Calendário
        </button>
      </div>

      {/* Faixa de Férias do Colaborador no Mês */}
      {feriasDoMes.length > 0 && (
        <div className="mb-4 p-3 rounded-xl bg-fuchsia-950/45 border border-fuchsia-400/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-fuchsia-200 font-semibold">
            <Palmtree className="w-4 h-4 text-fuchsia-300 shrink-0" />
            <span>Período de Férias Programado:</span>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-white">
            {feriasDoMes.map((f) => (
              <span key={f.id} className="bg-fuchsia-600/40 border border-fuchsia-300/50 px-2.5 py-1 rounded-lg text-[11px]">
                Saída: <strong>{formatDateBR(f.inicioISO)}</strong> • <strong>{f.dias} dias</strong> • Retorno:{' '}
                <strong className="text-emerald-300">{formatDateBR(f.retornoISO)}</strong>
                {f.retornoUtilISO && f.retornoUtilISO !== f.retornoISO && (
                  <span className="text-cyan-200 ml-1">
                    (1º trab: <strong>{formatDateBR(f.retornoUtilISO)}</strong>)
                  </span>
                )}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Resumo de Dias no Mês */}
      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-4">
        {Object.entries(STATUS_CONFIG).map(([nome, cfg]) => {
          const qtd = resumoStatus[nome] || 0;
          if (qtd === 0) return null;
          return (
            <span
              key={nome}
              className={`inline-flex items-center gap-1 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg border text-[11px] sm:text-xs font-medium ${cfg.badge}`}
            >
              <span>{nome}:</span>
              <strong>{qtd}d</strong>
            </span>
          );
        })}
      </div>

      {/* Grade de Calendário Mensal (Responsiva Mobile + Desktop) */}
      <div className="grid grid-cols-7 gap-1 sm:gap-2">
        {CABECALHO_SEMANA.map((diaSem, i) => (
          <div
            key={i}
            className={`text-center text-[10px] sm:text-[11px] font-bold uppercase py-1.5 rounded-lg bg-[#060d1f] border border-blue-900/50 ${
              i === 0 || i === 6 ? 'text-amber-400' : 'text-blue-300/80'
            }`}
          >
            <span className="sm:hidden">{diaSem.curto}</span>
            <span className="hidden sm:inline">{diaSem.completo}</span>
          </div>
        ))}

        {celulasCalendario.map((cell) => {
          if (cell.vazio) {
            return <div key={cell.key} className="min-h-[60px] sm:min-h-[84px] rounded-lg sm:rounded-xl bg-[#060d1f]/40 border border-blue-950/40" />;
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
              className={`min-h-[62px] sm:min-h-[84px] rounded-lg sm:rounded-xl p-1 sm:p-2 border flex flex-col justify-between transition ${
                isFerias
                  ? 'bg-fuchsia-950/55 border-fuchsia-400/70'
                  : 'bg-[#071128] border-blue-900/60 hover:border-blue-600'
              } ${isInspecionado ? 'ring-2 ring-cyan-400' : ''} ${isAdmin ? 'cursor-pointer' : ''}`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`text-[11px] sm:text-xs font-bold ${
                    isHoje
                      ? 'bg-cyan-500 text-slate-950 px-1 sm:px-1.5 py-0.5 rounded'
                      : cell.fimDeSemana
                      ? 'text-amber-400'
                      : 'text-blue-100'
                  }`}
                >
                  {String(cell.dia).padStart(2, '0')}
                </span>

                {manual && (
                  <span title="Alterado manualmente" className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-white" />
                )}
              </div>

              <div className="my-0.5 sm:my-1">
                <span className={`block text-center py-0.5 sm:py-1 px-0.5 sm:px-1 rounded border text-[9px] sm:text-[11px] font-semibold truncate ${cfg.badge}`}>
                  <span className="sm:hidden">{LABEL_CURTA_MOBILE[status] || status}</span>
                  <span className="hidden sm:inline">{status}</span>
                </span>
              </div>

              <div className="hidden sm:block text-[10px] text-blue-300/70 truncate">
                {obs ? (
                  <span className="text-cyan-200" title={obs}>{obs}</span>
                ) : cfg.ativo ? (
                  <span className="inline-flex items-center gap-0.5">
                    <Clock className="w-2.5 h-2.5" /> {turnoObj?.horario || 'Turno Ativo'}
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