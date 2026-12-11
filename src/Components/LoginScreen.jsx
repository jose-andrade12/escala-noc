import React, { useState } from 'react';
import { signInWithEmailAndPassword, signInWithPopup, sendPasswordResetEmail } from 'firebase/auth';
import { Shield, LogIn, KeyRound, Mail, Lock, AlertCircle, CheckCircle2 } from 'lucide-react';
import { auth, googleProvider } from '../services/firebase';

export default function LoginScreen({ erroAcesso, onAtivarToken }) {
  const [aba, setAba] = useState('colaborador'); // 'colaborador' | 'token' | 'gestao'
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [confirmarSenha, setConfirmarSenha] = useState('');
  const [token, setToken] = useState('');
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');

  const handleLoginEmail = async (e) => {
    e.preventDefault();
    setErro('');
    setSucesso('');
    setCarregando(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), senha);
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
    setCarregando(true);
    try {
      googleProvider.setCustomParameters({ prompt: 'select_account' });
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      if (err.code !== 'auth/popup-closed-by-user') {
        setErro('Não foi possível abrir a seleção de conta Google. Tente novamente.');
      }
    } finally {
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
      <div className="bg-[#0b1736] border border-blue-900/60 rounded-2xl p-7 max-w-md w-full shadow-2xl">
        <div className="text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-blue-600/20 border border-blue-500/40 flex items-center justify-center mx-auto mb-3">
            <Shield className="w-6 h-6 text-blue-400" />
          </div>
          <h1 className="text-xl font-bold text-white">Gestão de Escala 4×2 • NOC 24×7</h1>
          <p className="text-xs text-blue-200/70 mt-1">Monitoramento & Observabilidade</p>
        </div>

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
          <div className="space-y-4 text-center py-2">
            <p className="text-xs text-blue-200/80">
              Acesso exclusivo para a coordenação/gestão com permissão total de edição da escala e controle de equipe.
            </p>
            <button
              type="button"
              disabled={carregando}
              onClick={handleLoginGoogleGestao}
              className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 text-white font-medium py-2.5 px-4 rounded-xl text-xs transition"
            >
              <LogIn className="w-4 h-4" /> {carregando ? 'Abrindo contas...' : 'Escolher Conta Google da Gestão'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}