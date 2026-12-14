import React, { useState, useRef, useEffect } from 'react';
import { Users, ChevronDown, WifiOff, AlertTriangle } from 'lucide-react';

function sanitizarAvatar(url) {
  if (!url || typeof url !== 'string') return '';
  const limpa = url.trim();
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[a-zA-Z0-9+/=]+$/i.test(limpa)) {
    return limpa;
  }
  try {
    const parsed = new URL(limpa);
    if (parsed.protocol === 'https:') return parsed.toString();
  } catch {
    return '';
  }
  return '';
}

function formatarTempoAtividade(ultimoAcessoMs) {
  if (!ultimoAcessoMs) return 'Ativo agora';
  const diffSeg = Math.max(0, Math.floor((Date.now() - ultimoAcessoMs) / 1000));
  if (diffSeg < 60) return 'Ativo agora';
  const min = Math.floor(diffSeg / 60);
  return `há ${min} min`;
}

function obterFallbackRole(role) {
  if (role === 'admin') return 'Gestor Master';
  if (role === 'gestor') return 'Gestor';
  if (role === 'visualizador') return 'Visualizador';
  return 'Analista';
}

export default function OnlineUsersBadge({
  usuariosOnline = [],
  perfilAtual,
  equipe = [],
  usuariosAutorizados = [],
  areas = [],
  isMasterAdmin = false,
  erroPresenca = '',
  isOnline,
}) {
  const [aberto, setAberto] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    const fecharAoClicarFora = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setAberto(false);
      }
    };
    document.addEventListener('mousedown', fecharAoClicarFora);
    return () => document.removeEventListener('mousedown', fecharAoClicarFora);
  }, []);

  const listaConsolidada = React.useMemo(() => {
    const mapa = new Map();
    const cargosPorEmail = new Map();
    const areasNomes = new Map(areas.map((a) => [a.id, a.nome]));

    usuariosAutorizados.forEach((u) => {
      if (u.email && u.cargo) {
        cargosPorEmail.set(String(u.email).trim().toLowerCase(), String(u.cargo).trim());
      }
    });

    equipe.forEach((m) => {
      if (m.email && m.cargo) {
        cargosPorEmail.set(String(m.email).trim().toLowerCase(), String(m.cargo).trim());
      }
    });

    if (perfilAtual?.email) {
      const emailSelf = perfilAtual.email.toLowerCase();
      mapa.set(emailSelf, {
        email: emailSelf,
        nome: perfilAtual.nome || emailSelf,
        cargo: cargosPorEmail.get(emailSelf) || perfilAtual.cargo || '',
        fotoUrl: perfilAtual.fotoUrl || '',
        role: perfilAtual.role || 'analista',
        areaNome: '',
        ultimoAcessoMs: Date.now(),
        isSelf: true,
      });
    }

    usuariosOnline.forEach((u) => {
      const emailNorm = String(u.email || '').toLowerCase();
      if (!emailNorm) return;
      const existente = mapa.get(emailNorm);
      const cargoOficial =
        cargosPorEmail.get(emailNorm) || u.cargo || existente?.cargo || '';
      const areaNome =
        u.areaId && u.areaId !== 'todas' ? areasNomes.get(u.areaId) || u.areaId : '';

      mapa.set(emailNorm, {
        email: emailNorm,
        nome: u.nome || existente?.nome || emailNorm,
        cargo: cargoOficial,
        fotoUrl: u.fotoUrl || existente?.fotoUrl || '',
        role: u.role || existente?.role || 'analista',
        areaNome,
        ultimoAcessoMs: u.ultimoAcessoMs || Date.now(),
        isSelf: existente?.isSelf || false,
      });
    });

    return Array.from(mapa.values()).sort((a, b) => {
      if (a.isSelf) return -1;
      if (b.isSelf) return 1;
      return a.nome.localeCompare(b.nome);
    });
  }, [usuariosOnline, perfilAtual, equipe, usuariosAutorizados, areas]);

  const totalLogados = listaConsolidada.length;
  const avataresPreview = listaConsolidada.slice(0, 3);
  const primeiroUsuario = listaConsolidada[0];

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setAberto((v) => !v)}
        title="Ver usuários logados no painel agora"
        className="flex items-center justify-between sm:justify-start gap-2.5 bg-[#060d1f] hover:bg-[#0a1633] border border-blue-800/80 hover:border-cyan-500/50 rounded-xl px-3 py-1.5 transition w-full sm:w-auto"
      >
        <span className="relative flex h-2.5 w-2.5 shrink-0">
          {isOnline ? (
            <>
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-400" />
            </>
          ) : (
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-400" />
          )}
        </span>

        <div className="flex -space-x-2 overflow-hidden shrink-0">
          {avataresPreview.map((u) => {
            const foto = sanitizarAvatar(u.fotoUrl);
            return foto ? (
              <img
                key={u.email}
                src={foto}
                alt={u.nome}
                referrerPolicy="no-referrer"
                className="inline-block h-6 w-6 rounded-full ring-2 ring-[#060d1f] object-cover"
              />
            ) : (
              <div
                key={u.email}
                className="inline-flex h-6 w-6 rounded-full ring-2 ring-[#060d1f] bg-blue-900 text-[10px] font-bold text-cyan-200 items-center justify-center"
              >
                {u.nome.slice(0, 2).toUpperCase()}
              </div>
            );
          })}
        </div>

        <div className="text-left leading-tight">
          <div className="text-[11px] font-bold text-white flex items-center gap-1">
            <span>
              {totalLogados} {totalLogados === 1 ? 'logado agora' : 'logados agora'}
            </span>
          </div>
          <div className="text-[10px] text-blue-300/75 truncate max-w-[145px]">
            {primeiroUsuario ? primeiroUsuario.nome.split(' ')[0] : 'Sessão ativa'}
            {totalLogados > 1 ? ` +${totalLogados - 1} online` : ''}
          </div>
        </div>

        <ChevronDown
          className={`w-3.5 h-3.5 text-blue-300/70 transition-transform shrink-0 ${
            aberto ? 'rotate-180 text-cyan-300' : ''
          }`}
        />
      </button>

      {aberto && (
        <div className="absolute left-0 sm:left-auto sm:right-0 mt-2 w-88 max-w-[calc(100vw-24px)] bg-[#0b1736] border border-cyan-500/40 rounded-2xl shadow-2xl z-50 overflow-hidden">
          <div className="px-4 py-3 bg-[#060d1f] border-b border-blue-900/60 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-cyan-400" />
              <span className="text-xs font-bold text-white">Quem está logado</span>
            </div>
            <span className="text-[10px] font-semibold bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 px-2 py-0.5 rounded-full">
              {totalLogados} {totalLogados === 1 ? 'ativo' : 'ativos'}
            </span>
          </div>

          {!isOnline && (
            <div className="px-3.5 py-2 bg-amber-950/60 border-b border-amber-500/30 text-[11px] text-amber-200 flex items-center gap-1.5">
              <WifiOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>Modo offline: exibindo apenas a sessão local.</span>
            </div>
          )}

          {erroPresenca && (
            <div className="px-3.5 py-2 bg-rose-950/70 border-b border-rose-500/40 text-[11px] text-rose-200 flex items-start gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
              <span>{erroPresenca}</span>
            </div>
          )}

          <div className="max-h-64 overflow-y-auto divide-y divide-blue-900/40">
            {listaConsolidada.map((u) => {
              const foto = sanitizarAvatar(u.fotoUrl);
              const isGestao = u.role === 'admin' || u.role === 'gestor';
              const isVisualizador = u.role === 'visualizador';
              const cargoExibido = u.cargo && u.cargo.trim() ? u.cargo.trim() : obterFallbackRole(u.role);

              const badgeEstilo = isGestao
                ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                : isVisualizador
                ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40'
                : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40';

              return (
                <div
                  key={u.email}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-2.5 hover:bg-[#0d1d42]/70 transition"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="relative shrink-0">
                      {foto ? (
                        <img
                          src={foto}
                          alt={u.nome}
                          referrerPolicy="no-referrer"
                          className="w-8 h-8 rounded-full object-cover border border-blue-700"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-blue-900/80 border border-blue-700 flex items-center justify-center text-xs font-bold text-cyan-200">
                          {u.nome.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <span
                        className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-[#0b1736] ${
                          isOnline ? 'bg-emerald-400' : 'bg-amber-400'
                        }`}
                      />
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-white truncate">{u.nome}</span>
                        {u.isSelf && (
                          <span className="text-[9px] bg-blue-600/40 border border-blue-400/40 text-cyan-200 px-1.5 py-0.2 rounded">
                            Você
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-blue-300/75 truncate">{u.email}</div>
                    </div>
                  </div>

                  <div className="text-right shrink-0 max-w-[160px]">
                    <span
                      title={cargoExibido}
                      className={`inline-block max-w-full truncate text-[10px] font-semibold px-2 py-0.5 rounded-full border ${badgeEstilo}`}
                    >
                      {cargoExibido}
                    </span>
                    <div className="text-[9px] text-blue-300/60 mt-0.5">
                      {isMasterAdmin && u.areaNome && !u.isSelf ? `${u.areaNome} • ` : ''}
                      {isOnline ? formatarTempoAtividade(u.ultimoAcessoMs) : 'Offline'}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}