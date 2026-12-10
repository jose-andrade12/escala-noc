import React, { useState } from 'react';
import { X, Lock, Camera, Check, Upload } from 'lucide-react';
import { redimensionarImagemBase64 } from '../utils/scheduleEngine';

export function ChangePasswordModal({ onClose, onChangePassword }) {
  const [senhaAtual, setSenhaAtual] = useState('');
  const [novaSenha, setNovaSenha] = useState('');
  const [confirmar, setConfirmar] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErro('');
    if (novaSenha.length < 8) {
      setErro('A nova senha deve ter no mínimo 8 caracteres.');
      return;
    }
    if (novaSenha !== confirmar) {
      setErro('A confirmação de senha não confere.');
      return;
    }
    setSalvando(true);
    try {
      await onChangePassword(senhaAtual, novaSenha);
      alert('Senha alterada com sucesso!');
      onClose();
    } catch (err) {
      setErro('Senha atual incorreta ou sessão expirada. Faça login novamente e tente de novo.');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-[#0b1736] border border-blue-800/70 rounded-2xl w-full max-w-sm p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Lock className="w-4 h-4 text-blue-400" /> Alterar Minha Senha
          </h3>
          <button onClick={onClose} className="text-blue-300/70 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {erro && (
          <div className="mb-3 p-2.5 rounded-xl bg-rose-950/70 border border-rose-500/50 text-rose-200 text-xs">
            {erro}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-xs text-blue-200/80 mb-1">Senha Atual</label>
            <input
              type="password"
              required
              value={senhaAtual}
              onChange={(e) => setSenhaAtual(e.target.value)}
              className="w-full bg-[#060d1f] border border-blue-900/70 rounded-xl px-3 py-2 text-xs text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-blue-200/80 mb-1">Nova Senha (mín. 8 caracteres)</label>
            <input
              type="password"
              required
              minLength={8}
              value={novaSenha}
              onChange={(e) => setNovaSenha(e.target.value)}
              className="w-full bg-[#060d1f] border border-blue-900/70 rounded-xl px-3 py-2 text-xs text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-blue-200/80 mb-1">Confirmar Nova Senha</label>
            <input
              type="password"
              required
              minLength={8}
              value={confirmar}
              onChange={(e) => setConfirmar(e.target.value)}
              className="w-full bg-[#060d1f] border border-blue-900/70 rounded-xl px-3 py-2 text-xs text-white"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="px-3 py-2 text-xs text-blue-200/70 hover:text-white">
              Cancelar
            </button>
            <button
              type="submit"
              disabled={salvando}
              className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium px-4 py-2 rounded-xl"
            >
              <Check className="w-4 h-4" /> {salvando ? 'Salvando...' : 'Salvar Nova Senha'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function UpdatePhotoModal({ perfil, onClose, onSavePhoto }) {
  const [fotoUrl, setFotoUrl] = useState(perfil?.fotoUrl || '');
  const [salvando, setSalvando] = useState(false);

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const base64 = await redimensionarImagemBase64(file, 128);
      setFotoUrl(base64);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSalvando(true);
    try {
      await onSavePhoto(fotoUrl.trim());
      onClose();
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-[#0b1736] border border-blue-800/70 rounded-2xl w-full max-w-sm p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Camera className="w-4 h-4 text-blue-400" /> Foto de Perfil
          </h3>
          <button onClick={onClose} className="text-blue-300/70 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex flex-col items-center gap-3">
            {fotoUrl ? (
              <img src={fotoUrl} alt="Prévia" className="w-20 h-20 rounded-full object-cover border-2 border-blue-400" />
            ) : (
              <div className="w-20 h-20 rounded-full bg-blue-900/60 border border-blue-700 flex items-center justify-center text-xl font-bold text-blue-200">
                {(perfil?.nome || 'U').slice(0, 2).toUpperCase()}
              </div>
            )}

            <label className="inline-flex items-center gap-1.5 cursor-pointer bg-[#060d1f] hover:bg-blue-950 border border-blue-800 px-3 py-1.5 rounded-xl text-xs text-blue-200">
              <Upload className="w-3.5 h-3.5" /> Enviar foto do computador
              <input type="file" accept="image/*" onChange={handleFile} className="hidden" />
            </label>
          </div>

          <div>
            <label className="block text-xs text-blue-200/80 mb-1">Ou cole o link (URL) da foto</label>
            <input
              type="text"
              placeholder="https://..."
              value={fotoUrl}
              onChange={(e) => setFotoUrl(e.target.value)}
              className="w-full bg-[#060d1f] border border-blue-900/70 rounded-xl px-3 py-2 text-xs text-white"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="px-3 py-2 text-xs text-blue-200/70 hover:text-white">
              Cancelar
            </button>
            <button
              type="submit"
              disabled={salvando}
              className="bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium px-4 py-2 rounded-xl"
            >
              {salvando ? 'Salvando...' : 'Salvar Foto'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}