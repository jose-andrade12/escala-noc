import React, { useState, useMemo } from 'react';
import {
  X, BookOpen, Search, Shield, Users, Calendar, Clock,
  Palmtree, KeyRound, WifiOff, Smartphone, Database,
  CheckCircle2, Info, LayoutGrid
} from 'lucide-react';

const TOPICOS_AJUDA = [
  {
    id: 'visao-geral',
    titulo: '1. Cabeçalho, Perfil & Presença Online',
    resumo: 'Navegação por mês, foto de perfil, troca de senha, usuários logados e instalação PWA.',
    apenasAdmin: false,
    icone: Shield,
    blocos: [
      {
        subtitulo: 'Card de Perfil (Foto e Senha)',
        itens: [
          'Clique sobre a sua foto ou iniciais no topo para enviar uma nova imagem de perfil (JPG, PNG ou WEBP) ou informar um link HTTPS.',
          'Analistas que entram com e-mail e senha visualizam o botão "Senha" ao lado do nome para redefinir a própria senha a qualquer momento.',
        ],
      },
      {
        subtitulo: 'Seletor de Mês & Quem Está Logado',
        itens: [
          'Use as setas "< Mês Ano >" no cabeçalho para navegar entre meses passados ou futuros; toda a escala 4×2 é projetada automaticamente.',
          'O indicador verde "X logados agora" exibe em tempo real quem está com o painel aberto no momento (Gestão e Analistas).',
        ],
      },
      {
        subtitulo: 'Aplicativo Instalável (PWA) & Modo Offline',
        itens: [
          'Clique em "Instalar App" (ou "Instalar" no celular) para adicionar o painel à tela inicial como aplicativo em tela cheia.',
          'Caso a internet caia durante o turno, o sistema mantém os dados em cache para consulta e exibe o selo "Offline" no topo.',
        ],
      },
    ],
  },
  {
    id: 'visao-agora-ferias',
    titulo: '2. Visão Agora & Controle de Férias',
    resumo: 'Cobertura em tempo real por turno, simulação de dias e acompanhamento de férias.',
    apenasAdmin: false,
    icone: Palmtree,
    blocos: [
      {
        subtitulo: 'Visão Agora (Cobertura 24×7)',
        itens: [
          'Mostra quem está ativo (Trabalhando, Presencial ou Home) e quem está ausente em cada turno na data selecionada.',
          'Semáforo de cobertura: Verde (Normal: 3 a 4 ativos), Âmbar (Atenção: 2 ativos) e Vermelho (Crítico: 0 ou 1 ativo).',
          'Clique em qualquer dia da grade mensal abaixo para simular a cobertura daquela data na Visão Agora. Use "Atualizar" para voltar à data de hoje.',
        ],
      },
      {
        subtitulo: 'Programação & Controle de Férias',
        itens: [
          'Agrupa automaticamente os dias consecutivos de férias de cada colaborador, exibindo data de saída, total de dias, dias restantes e data oficial de retorno.',
          'Quando a data de retorno cai em Folga ou DSR do ciclo 4×2, o painel indica também o primeiro dia efetivo de trabalho.',
          'Clique em qualquer cartão de férias para abrir imediatamente o Calendário Mensal Individual daquele colaborador.',
        ],
      },
    ],
  },
  {
    id: 'kpis-filtros-calendario',
    titulo: '3. KPIs, Filtros & Calendário Individual',
    resumo: 'Indicadores mensais, filtro de alertas e visualização mensal por colaborador.',
    apenasAdmin: false,
    icone: LayoutGrid,
    blocos: [
      {
        subtitulo: 'Cards de Indicadores (KPIs)',
        itens: [
          'Dias c/ Alerta (24×7): soma de dias no mês em que algum turno operacional fica com 2 ativos (Atenção) ou 0–1 ativo (Crítico).',
          'Presencial vs. Home: percentual de jornadas realizadas em Home Office frente às presenciais no mês.',
          'Férias & Compensações: total de dias-colaborador marcados como Férias ou Compensando no mês.',
          'Média Ativos / Turno: média diária de analistas trabalhando por turno operacional.',
        ],
      },
      {
        subtitulo: 'Filtros & Calendário Mensal do Colaborador',
        itens: [
          'Filtre por turno (Manhã, Tarde, Noite, Comercial) ou marque "Apenas dias c/ alerta" para isolar dias críticos.',
          'Ao selecionar ou digitar um nome no campo "Selecionar ou digitar analista..." (ou clicar no nome dele na grade), abre-se o Calendário Mensal Individual completo com o resumo de dias e horários.',
        ],
      },
    ],
  },
  {
    id: 'edicao-escala',
    titulo: '4. Edição da Escala & Lançamentos (Gestão)',
    resumo: 'Como alterar dias pontuais, lançar férias em lote, ajustar ciclo 4×2 e limpar o mês.',
    apenasAdmin: true,
    icone: Calendar,
    blocos: [
      {
        subtitulo: 'Ajuste Pontual em Célula',
        itens: [
          'Clique em qualquer célula da grade (ou do calendário individual) para alterar o status daquele dia (ex.: Home, Presencial, Folga, Compensando, Em Processo) e incluir uma observação.',
          'Células editadas manualmente exibem um ponto branco no canto superior direito. Para voltar ao cálculo automático, abra a célula e restaure o padrão.',
        ],
      },
      {
        subtitulo: 'Lançar Férias / Ausência em Período e Sequência 4×2',
        itens: [
          'Clique em "Férias/Ausência" no topo para aplicar um status a um intervalo de datas de uma só vez.',
          'Dentro do modal de edição de um analista, também é possível reiniciar a sequência automática 4×2 (4 dias trabalhando + Folga + DSR) a partir de uma nova data base.',
          'O botão "Limpar Mês" remove apenas os ajustes manuais do mês exibido, mantendo intacto o ciclo automático.',
        ],
      },
    ],
  },
  {
    id: 'equipe-acessos',
    titulo: '5. Equipe, Tokens de Acesso & Backups (Gestão)',
    resumo: 'Cadastro de colaboradores, cargos, ordem das colunas, tokens de 1º acesso e bloqueio.',
    apenasAdmin: true,
    icone: Users,
    blocos: [
      {
        subtitulo: 'Cadastro, Cargo e Ordem Cronológica',
        itens: [
          'Em "Equipe", cadastre ou edite nome, cargo/função, e-mail, foto, turno, tipo de escala (4×2 ou 5×2) e a posição atual na sequência 4×2.',
          'Use as setas para cima e para baixo na lista de cada turno para definir a ordem em que as colunas aparecem na grade principal.',
        ],
      },
      {
        subtitulo: 'Tokens de 1º Acesso & Bloqueio em Tempo Real',
        itens: [
          'Ao informar um e-mail para o colaborador, o sistema gera automaticamente um Token exclusivo (NOC-XXXX-XXXX-XXXX). Clique no ícone de copiar para enviar o convite.',
          'No primeiro acesso, o analista usa a aba "1º Acesso (Token)" para criar sua senha pessoal. Caso precise liberar manualmente, clique no botão verde "Liberar".',
          'O ícone amarelo de bloqueio revoga o acesso do analista imediatamente; se ele estiver logado, sua sessão é encerrada na hora.',
        ],
      },
      {
        subtitulo: 'Exportação CSV & Backup JSON',
        itens: [
          'Use "CSV" para baixar a planilha do mês atual e "Backup" / ícone de upload para salvar ou restaurar cópias completas de segurança da equipe e exceções.',
        ],
      },
    ],
  },
  {
    id: 'banco-horas',
    titulo: '6. Painel de Banco de Horas & Day Off',
    resumo: 'Controle de feriados trabalhados, compensações, Day Off anual e visibilidade para equipe.',
    apenasAdmin: false,
    icone: Clock,
    blocos: [
      {
        subtitulo: 'Como funciona o Banco de Horas',
        itens: [
          'Acesse pelo botão "Banco de Horas" na barra de filtros (disponível para os analistas sempre que o gestor liberar a visualização).',
          'A aba "Saldos & Day Off" consolida créditos de feriados trabalhados, folgas já baixadas, compensações programadas, saldo líquido atual e o status do Day Off anual.',
          'As abas "Matriz de Feriados" e "Programação de Compensações" detalham cada feriado do ano e as datas agendadas ou realizadas.',
        ],
      },
      {
        subtitulo: 'Preenchimento e Liberação (Exclusivo Gestão)',
        itens: [
          'Gestores podem cadastrar feriados no botão "Feriados", clicar em "Ajustar" em qualquer analista para lançar horas trabalhadas/compensações (com opção de espelhar na Escala 4×2) e alternar o botão "Oculto p/ Equipe" para "Liberado p/ Equipe".',
        ],
      },
    ],
  },
];

export default function SelfHelpModal({
  isAdmin,
  podeAcessarBancoHoras,
  onClose,
  initialTopic = 'all',
}) {
  const [busca, setBusca] = useState('');
  const [topicoFiltro, setTopicoFiltro] = useState(initialTopic);

  const topicosVisiveis = useMemo(() => {
    const termo = busca.trim().toLowerCase();

    return TOPICOS_AJUDA.filter((t) => {
      if (t.apenasAdmin && !isAdmin) return false;
      if (t.id === 'banco-horas' && !podeAcessarBancoHoras) return false;
      if (topicoFiltro !== 'all' && t.id !== topicoFiltro) return false;

      if (!termo) return true;
      const matchTitulo = t.titulo.toLowerCase().includes(termo) || t.resumo.toLowerCase().includes(termo);
      const matchBlocos = t.blocos.some(
        (b) =>
          b.subtitulo.toLowerCase().includes(termo) ||
          b.itens.some((i) => i.toLowerCase().includes(termo))
      );
      return matchTitulo || matchBlocos;
    }).map((t) => {
      // Filtra sub-itens exclusivos da gestão quando visualizado por analista
      if (isAdmin) return t;
      return {
        ...t,
        blocos: t.blocos.filter((b) => !b.subtitulo.includes('Exclusivo Gestão')),
      };
    });
  }, [isAdmin, podeAcessarBancoHoras, busca, topicoFiltro]);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4">
      <div className="bg-[#0b1736] border border-cyan-500/40 rounded-2xl w-full max-w-5xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Cabeçalho */}
        <div className="px-4 sm:px-6 py-4 bg-[#071128] border-b border-blue-900/70 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5 text-cyan-300" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-white">
                  Central de Autoajuda • Escala NOC 24×7
                </h2>
                <span
                  className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                    isAdmin
                      ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/40'
                      : 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40'
                  }`}
                >
                  {isAdmin ? 'Guia Completo (Gestão)' : 'Guia do Colaborador (Analista)'}
                </span>
              </div>
              <p className="text-xs text-blue-200/70">
                Explicação detalhada de todos os painéis, indicadores e fluxos de operação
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

        {/* Barra de Pesquisa e Filtro Rápido por Módulo */}
        <div className="px-4 sm:px-6 py-3 bg-[#08132e] border-b border-blue-900/60 space-y-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-blue-300/70 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Pesquisar dúvida (ex: férias, token, 4x2, banco de horas, offline, backup, senha)..."
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              className="w-full bg-[#060d1f] border border-blue-800/80 rounded-xl pl-10 pr-9 py-2 text-xs text-white placeholder:text-blue-300/50 focus:outline-none focus:border-cyan-400"
            />
            {busca && (
              <button
                type="button"
                onClick={() => setBusca('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-blue-300/70 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5 text-[11px]">
            <button
              type="button"
              onClick={() => setTopicoFiltro('all')}
              className={`px-2.5 py-1 rounded-lg font-medium transition ${
                topicoFiltro === 'all'
                  ? 'bg-blue-600 text-white'
                  : 'bg-[#060d1f] text-blue-200/75 hover:text-white border border-blue-900/60'
              }`}
            >
              Todos os Módulos
            </button>
            {TOPICOS_AJUDA.filter((t) => (!t.apenasAdmin || isAdmin) && (t.id !== 'banco-horas' || podeAcessarBancoHoras)).map(
              (t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTopicoFiltro(t.id)}
                  className={`px-2.5 py-1 rounded-lg font-medium transition ${
                    topicoFiltro === t.id
                      ? 'bg-blue-600 text-white'
                      : 'bg-[#060d1f] text-blue-200/75 hover:text-white border border-blue-900/60'
                  }`}
                >
                  {t.titulo.replace(/^\d+\.\s*/, '')}
                </button>
              )
            )}
          </div>
        </div>

        {/* Conteúdo dos Tópicos */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-4">
          {topicosVisiveis.length === 0 ? (
            <div className="text-center py-12 bg-[#08132e] rounded-2xl border border-blue-900/60 text-xs text-blue-200/70">
              Nenhum tópico encontrado para &ldquo;{busca}&rdquo;. Tente outro termo ou clique em &ldquo;Todos os Módulos&rdquo;.
            </div>
          ) : (
            topicosVisiveis.map((topico) => {
              const Icone = topico.icone || Info;
              return (
                <div
                  key={topico.id}
                  className="bg-[#08132e] border border-blue-900/60 rounded-2xl p-4 sm:p-5 space-y-3.5"
                >
                  <div className="flex items-start justify-between gap-2 border-b border-blue-900/50 pb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-blue-600/20 border border-blue-500/40 flex items-center justify-center shrink-0">
                        <Icone className="w-4 h-4 text-cyan-300" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-white">{topico.titulo}</h3>
                        <p className="text-[11px] text-blue-300/75">{topico.resumo}</p>
                      </div>
                    </div>

                    {topico.apenasAdmin && (
                      <span className="shrink-0 text-[10px] font-semibold bg-cyan-500/15 border border-cyan-400/40 text-cyan-200 px-2 py-0.5 rounded-full">
                        Gestão
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {topico.blocos.map((bloco, idx) => (
                      <div
                        key={idx}
                        className="bg-[#060d1f] border border-blue-900/60 rounded-xl p-3.5 space-y-2"
                      >
                        <h4 className="text-xs font-bold text-cyan-300">{bloco.subtitulo}</h4>
                        <ul className="space-y-1.5 text-[11px] leading-relaxed text-blue-100/90">
                          {bloco.itens.map((item, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Rodapé */}
        <div className="px-4 sm:px-6 py-3 bg-[#071128] border-t border-blue-900/70 flex flex-wrap items-center justify-between gap-2 text-[11px] text-blue-300/75">
          <span className="flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 text-cyan-400" />
            Dica: passe o mouse ou toque nos ícones <strong>(?)</strong> espalhados pelos painéis para explicações rápidas.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold px-4 py-1.5 rounded-xl transition"
          >
            Fechar Autoajuda
          </button>
        </div>
      </div>
    </div>
  );
}