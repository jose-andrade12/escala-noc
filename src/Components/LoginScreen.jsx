import React, { useState, useEffect } from 'react';
import {
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  sendPasswordResetEmail,
} from 'firebase/auth';
import {
  Shield, LogIn, KeyRound, Mail, Lock, AlertCircle,
  CheckCircle2, WifiOff, ExternalLink, BookOpen
} from 'lucide-react';
import { auth, googleProvider } from '../services/firebase';
import { lerCacheAdminOffline } from '../hooks/useEscala';

export default function LoginScreen({
  erroAcesso,
  onAtivarToken,
  onLoginOffline,
  onLoginSuccess,
}) {
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const cachedAdmin = lerCacheAdminOffline();
  const [aba, setAba] = useState(() => (!navigator.onLine && cachedAdmin ? 'gestao' : 'colaborador'));
  const [ajudaLoginAberta, setAjudaLoginAberta] = useState(false);
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [confirmarSenha, setConfirmarSenha] = useState('');
  const [token, setToken] = useState('');
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => {
      setIsOnline(false);
      if (lerCacheAdminOffline()) setAba('gestao');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const handleLoginEmail = async (e) => {
    e.preventDefault();
    setErro('');
    setSucesso('');
    if (!navigator.onLine) {
      setErro('Sem conexão com a internet. Para acesso offline da gestão, utilize a aba "Gestão".');
      return;
    }
    setCarregando(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), senha);
      if (cred?.user) onLoginSuccess?.(cred.user);
    } catch {
      setErro('E-mail ou senha inválidos, ou conta ainda não ativada com Token.');
    } finally {
      setCarregando(false);
    }
  };

  const handleAtivarToken = async (e) => {
    e.preventDefault();
    setErro('');
    setSucesso('');
    if (!navigator.onLine) {
      setErro('É necessário conexão com a internet para validar o Token no primeiro acesso.');
      return;
    }
    if (senha.length < 8) {
      setErro('A senha deve ter pelo menos 8 caracteres.');
      return;
    }
    if (senha !== confirmarSenha) {
      setErro('As senhas digitadas não coincidem.');
      return;
    }
    setCarregando(true);
    try {
      await onAtivarToken(email, token, senha);
    } catch (err) {
      setErro(err.message || 'Não foi possível validar o token.');
    } finally {
      setCarregando(false);
    }
  };

  const handleLoginGoogleGestao = async () => {
    setErro('');
    setSucesso('');

    if (!navigator.onLine) {
      try {
        onLoginOffline?.();
      } catch (err) {
        setErro(err.message);
      }
      return;
    }

    setCarregando(true);
    try {
      googleProvider.setCustomParameters({ prompt: 'select_account' });
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred?.user) {
        onLoginSuccess?.(cred.user);
      }
    } catch (err) {
      if (err.code === 'auth/network-request-failed' && cachedAdmin) {
        try {
          onLoginOffline?.();
          return;
        } catch (offlineErr) {
          setErro(offlineErr.message);
        }
      } else if (
        err.code === 'auth/popup-blocked' ||
        err.code === 'auth/popup-closed-by-user' ||
        err.code === 'auth/cancelled-popup-request'
      ) {
        setErro(
          'A janela pop-up foi bloqueada ou fechada pelo navegador. Clique em "Entrar na Mesma Aba (Redirecionar)" logo abaixo.'
        );
      } else {
        setErro(`Falha ao autenticar (${err.code || 'erro'}): ${err.message}`);
      }
    } finally {
      setCarregando(false);
    }
  };

  const handleLoginGoogleRedirect = async () => {
    setErro('');
    setCarregando(true);
    try {
      googleProvider.setCustomParameters({ prompt: 'select_account' });
      await signInWithRedirect(auth, googleProvider);
    } catch (err) {
      setErro(`Erro no redirecionamento (${err.code || 'erro'}): ${err.message}`);
      setCarregando(false);
    }
  };

  const handleRecuperarSenha = async () => {
    if (!email.trim()) {
      setErro('Digite seu e-mail no campo acima para enviar o link de redefinição.');
      return;
    }
    setErro('');
    try {
      await sendPasswordResetEmail(auth, email.trim().toLowerCase());
      setSucesso('E-mail de redefinição enviado! Verifique sua caixa de entrada.');
    } catch {
      setErro('Não foi possível enviar o e-mail de redefinição.');
    }
  };

  return (
    <div className="min-h-screen bg-[#060d1f] flex items-center justify-center p-4">
      <div className="bg-[#0b1736] border border-blue-900/60 rounded-2xl p-6 sm:p-7 max-w-md w-full shadow-2xl relative">
        <div className="flex justify-end mb-2">
          <button
            type="button"
            onClick={() => setAjudaLoginAberta((v) => !v)}
            className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-lg border transition ${
              ajudaLoginAberta
                ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                : 'bg-[#060d1f] hover:bg-blue-950 border-blue-800 text-cyan-200'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" /> {ajudaLoginAberta ? 'Fechar Ajuda' : 'Autoajuda'}
          </button>
        </div>

        <div className="text-center mb-5">
          <div className="w-12 h-12 rounded-2xl bg-blue-600/20 border border-blue-500/40 flex items-center justify-center mx-auto mb-3">
            <Shield className="w-6 h-6 text-blue-400" />
          </div>
          <h1 className="text-xl font-bold text-white">Gestão de Escala 4×2 • NOC 24×7</h1>
          <p className="text-xs text-blue-200/70 mt-1">Monitoramento & Observabilidade</p>
        </div>

        {ajudaLoginAberta && (
          <div className="mb-4 p-3.5 rounded-xl bg-[#060d1f] border border-cyan-500/40 text-[11px] text-blue-100/90 space-y-2">
            <div className="font-bold text-cyan-300 uppercase tracking-wider">Como acessar o painel:</div>
            <p>
              <strong>1. Já possui senha (Aba Entrar):</strong> digite o e-mail cadastrado e sua senha. Caso tenha esquecido, clique em <em>Esqueci minha senha</em>.
            </p>
            <p>
              <strong>2. Primeiro acesso (Aba 1º Acesso):</strong> informe seu e-mail cadastrado pelo gestor, o código <strong>NOC-XXXX-XXXX-XXXX</strong> recebido e crie uma senha de no mínimo 8 caracteres.
            </p>
            <p>
              <strong>3. Coordenação (Aba Gestão):</strong> utilize <em>Escolher Conta Google da Gestão</em>. Sem internet, o navegador libera o acesso offline em cache.
            </p>
          </div>
        )}

        {!isOnline && (
          <div className="mb-4 p-3 rounded-xl bg-amber-950/70 border border-amber-500/50 text-amber-200 text-xs flex items-start gap-2">
            <WifiOff className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span>
              <strong>Sem conexão com a internet.</strong>{' '}
              {cachedAdmin
                ? `Você pode entrar offline usando a conta Gmail em cache (${cachedAdmin.email}).`
                : 'Conecte-se à internet pelo menos uma vez para armazenar os dados localmente.'}
            </span>
          </div>
        )}

        {(erro || erroAcesso) && (
          <div className="mb-4 p-3 rounded-xl bg-rose-950/70 border border-rose-500/50 text-rose-200 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{erro || erroAcesso}</span>
          </div>
        )}

        {sucesso && (
          <div className="mb-4 p-3 rounded-xl bg-emerald-950/70 border border-emerald-500/50 text-emerald-200 text-xs flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>{sucesso}</span>
          </div>
        )}

        {/* Abas de Acesso */}
        <div className="grid grid-cols-3 gap-1 bg-[#060d1f] p-1 rounded-xl border border-blue-900/50 mb-5 text-xs">
          <button
            type="button"
            onClick={() => { setAba('colaborador'); setErro(''); setSucesso(''); }}
            className={`py-2 rounded-lg font-medium transition ${
              aba === 'colaborador' ? 'bg-blue-600 text-white' : 'text-blue-200/70 hover:text-white'
            }`}
          >
            Entrar
          </button>
          <button
            type="button"
            onClick={() => { setAba('token'); setErro(''); setSucesso(''); }}
            className={`py-2 rounded-lg font-medium transition ${
              aba === 'token' ? 'bg-blue-600 text-white' : 'text-blue-200/70 hover:text-white'
            }`}
          >
            1º Acesso (Token)
          </button>
          <button
            type="button"
            onClick={() => { setAba('gestao'); setErro(''); setSucesso(''); }}
            className={`py-2 rounded-lg font-medium transition ${
              aba === 'gestao' ? 'bg-blue-600 text-white' : 'text-blue-200/70 hover:text-white'
            }`}
          >
            Gestão
          </button>
        </div>

        {aba === 'colaborador' && (
          <form onSubmit={handleLoginEmail} className="space-y-3.5">
            <div>
              <label className="block text-xs text-blue-200/80 mb-1">E-mail Cadastrado</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-blue-400/60 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  placeholder="analista@empresa.com.br"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-[#060d1f] border border-blue-900/70 rounded-xl pl-9 pr-3 py-2.5 text-xs text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-blue-200/80 mb-1">Senha</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-blue-400/60 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  className="w-full bg-[#060d1f] border border-blue-900/70 rounded-xl pl-9 pr-3 py-2.5 text-xs text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={carregando}
              className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 text-white font-medium py-2.5 px-4 rounded-xl text-xs transition"
            >
              <LogIn className="w-4 h-4" /> {carregando ? 'Validando...' : 'Acessar Escala'}
            </button>

            <div className="text-center pt-1">
              <button
                type="button"
                onClick={handleRecuperarSenha}
                className="text-[11px] text-blue-300/80 hover:text-white underline"
              >
                Esqueci minha senha
              </button>
            </div>
          </form>
        )}

        {aba === 'token' && (
          <form onSubmit={handleAtivarToken} className="space-y-3">
            <p className="text-[11px] text-blue-200/75 bg-[#060d1f] p-2.5 rounded-xl border border-blue-900/50">
              Informe o e-mail cadastrado pelo gestor, o <strong>Token de Acesso</strong> recebido e defina sua senha pessoal.
            </p>

            <div>
              <label className="block text-xs text-blue-200/80 mb-1">E-mail Cadastrado</label>
              <input
                type="email"
                required
                placeholder="seu-email@dominio.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-[#060d1f] border border-blue-900/70 rounded-xl px-3 py-2 text-xs text-white"
              />
            </div>

            <div>
              <label className="block text-xs text-blue-200/80 mb-1">Token de Acesso</label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-amber-400/80 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  placeholder="NOC-XXXX-XXXX-XXXX"
                  value={token}
                  onChange={(e) => setToken(e.target.value.toUpperCase())}
                  className="w-full bg-[#060d1f] border border-blue-900/70 rounded-xl pl-9 pr-3 py-2 text-xs font-mono text-amber-300"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs text-blue-200/80 mb-1">Criar Senha (mín. 8)</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  className="w-full bg-[#060d1f] border border-blue-900/70 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-blue-200/80 mb-1">Confirmar Senha</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={confirmarSenha}
                  onChange={(e) => setConfirmarSenha(e.target.value)}
                  className="w-full bg-[#060d1f] border border-blue-900/70 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={carregando}
              className="w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-medium py-2.5 px-4 rounded-xl text-xs transition"
            >
              <KeyRound className="w-4 h-4" /> {carregando ? 'Ativando...' : 'Validar Token e Entrar'}
            </button>
          </form>
        )}

        {aba === 'gestao' && (
          <div className="space-y-3 text-center py-2">
            <p className="text-xs text-blue-200/80">
              Acesso exclusivo para a coordenação/gestão com permissão total de edição da escala e controle de equipe.
            </p>

            {isOnline ? (
              <>
                <button
                  type="button"
                  disabled={carregando}
                  onClick={handleLoginGoogleGestao}
                  className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 text-white font-medium py-2.5 px-4 rounded-xl text-xs transition"
                >
                  <LogIn className="w-4 h-4" /> {carregando ? 'Abrindo contas...' : 'Escolher Conta Google da Gestão'}
                </button>

                <button
                  type="button"
                  disabled={carregando}
                  onClick={handleLoginGoogleRedirect}
                  className="w-full flex items-center justify-center gap-1.5 bg-[#060d1f] hover:bg-blue-950 border border-blue-800/80 text-blue-200 text-xs py-2 px-4 rounded-xl transition"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-cyan-400" /> Entrar na Mesma Aba (Redirecionar)
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={!cachedAdmin}
                onClick={() => onLoginOffline?.()}
                className="w-full flex items-center justify-center gap-2 bg-amber-600 hover:bg-amber-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-medium py-2.5 px-4 rounded-xl text-xs transition"
              >
                <WifiOff className="w-4 h-4" />
                {cachedAdmin
                  ? `Entrar Offline (${cachedAdmin.email})`
                  : 'Nenhuma conta Gmail em cache neste navegador'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}