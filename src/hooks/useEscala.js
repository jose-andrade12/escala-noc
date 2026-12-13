import { useState, useEffect, useRef } from 'react';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  serverTimestamp,
} from 'firebase/firestore';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
  updateProfile,
  deleteUser,
  signOut,
} from 'firebase/auth';
import { auth, db, ADMIN_EMAILS } from '../services/firebase';
import {
  EQUIPE_INICIAL,
  STATUS_CONFIG,
  TURNOS,
  parseLocalDate,
  formatDateISO,
  gerarTokenAcesso,
} from '../utils/scheduleEngine';

const OFFLINE_ADMIN_STORAGE_KEY = 'noc_escala_offline_admin_v1';
const OFFLINE_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const PRESENCE_HEARTBEAT_MS = 45 * 1000;
const PRESENCE_TIMEOUT_MS = 2 * 60 * 1000;
const MAX_PERIODO_DIAS = 366;
const BATCH_CHUNK_SIZE = 450;

const ADMIN_EMAILS_NORM = ADMIN_EMAILS.map((e) => String(e).trim().toLowerCase());
const TURNOS_VALIDOS = new Set(TURNOS.map((t) => t.id));
const STATUS_VALIDOS = new Set(Object.keys(STATUS_CONFIG));
const SAFE_ID_REGEX = /^[a-z0-9][a-z0-9-]{0,78}[a-z0-9]$|^[a-z0-9]$/i;

function validarEmailFormato(email) {
  return /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email);
}

function validarDataISO(dataStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dataStr || ''))) return false;
  const [y, m, d] = dataStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

function sanitizarUrlAvatar(url) {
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

async function executarOperacoesEmLotes(operacoes) {
  for (let i = 0; i < operacoes.length; i += BATCH_CHUNK_SIZE) {
    const fatia = operacoes.slice(i, i + BATCH_CHUNK_SIZE);
    const batch = writeBatch(db);
    fatia.forEach((op) => {
      if (op.tipo === 'set') {
        batch.set(op.ref, op.dados, op.options || {});
      } else if (op.tipo === 'update') {
        batch.update(op.ref, op.dados);
      } else if (op.tipo === 'delete') {
        batch.delete(op.ref);
      }
    });
    await batch.commit();
  }
}

export function lerCacheAdminOffline() {
  try {
    const raw = localStorage.getItem(OFFLINE_ADMIN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const email = String(parsed?.email || '').trim().toLowerCase();
    const savedAt = parsed?.savedAt ? Date.parse(parsed.savedAt) : NaN;

    if (!email || !ADMIN_EMAILS_NORM.includes(email)) {
      localStorage.removeItem(OFFLINE_ADMIN_STORAGE_KEY);
      return null;
    }

    if (Number.isNaN(savedAt) || Date.now() - savedAt > OFFLINE_CACHE_TTL_MS) {
      localStorage.removeItem(OFFLINE_ADMIN_STORAGE_KEY);
      return null;
    }

    return {
      nome: String(parsed.nome || 'Gestor NOC').slice(0, 80),
      email,
      fotoUrl: sanitizarUrlAvatar(parsed.fotoUrl),
      role: 'admin',
      savedAt: parsed.savedAt,
    };
  } catch {
    return null;
  }
}

export function useEscala(user) {
  const [offlineAdmin, setOfflineAdmin] = useState(null);
  const [equipe, setEquipe] = useState([]);
  const [excecoesMap, setExcecoesMap] = useState({});
  const [usuariosAutorizados, setUsuariosAutorizados] = useState([]);
  const [presencaBruta, setPresencaBruta] = useState([]);
  const [usuariosOnline, setUsuariosOnline] = useState([]);

  // Estados do Banco de Horas
  const [bancoHorasVisivel, setBancoHorasVisivel] = useState(false);
  const [feriadosBanco, setFeriadosBanco] = useState([]);
  const [registrosBancoHoras, setRegistrosBancoHoras] = useState({});

  const [perfilAtual, setPerfilAtual] = useState(null);
  const [loading, setLoading] = useState(true);
  const [erroAcesso, setErroAcesso] = useState('');
  const [erroFirebase, setErroFirebase] = useState('');
  const ativandoTokenRef = useRef(false);

  const usuarioAtivo = user || offlineAdmin;
  const emailAtivo = usuarioAtivo?.email?.trim().toLowerCase() || '';
  const isAdmin = Boolean(
    emailAtivo &&
      ADMIN_EMAILS_NORM.includes(emailAtivo) &&
      (!user || user.emailVerified !== false)
  );

  useEffect(() => {
    if (user && offlineAdmin) {
      setOfflineAdmin(null);
    }
  }, [user, offlineAdmin]);

  const limparEstadoMemoria = () => {
    setPerfilAtual(null);
    setEquipe([]);
    setExcecoesMap({});
    setUsuariosAutorizados([]);
    setPresencaBruta([]);
    setUsuariosOnline([]);
    setBancoHorasVisivel(false);
    setFeriadosBanco([]);
    setRegistrosBancoHoras({});
  };

  useEffect(() => {
    if (!usuarioAtivo) {
      limparEstadoMemoria();
      setLoading(false);
      return;
    }

    if (!user && offlineAdmin) {
      setPerfilAtual({
        nome: offlineAdmin.nome || 'Gestor NOC',
        email: offlineAdmin.email,
        fotoUrl: sanitizarUrlAvatar(offlineAdmin.fotoUrl),
        role: 'admin',
        offlineMode: true,
      });
      return;
    }

    const emailNorm = user.email.trim().toLowerCase();

    if (isAdmin) {
      const perfilBase = {
        nome: user.displayName || 'Gestor NOC',
        email: emailNorm,
        fotoUrl: sanitizarUrlAvatar(user.photoURL || ''),
        role: 'admin',
      };
      setPerfilAtual(perfilBase);

      try {
        localStorage.setItem(
          OFFLINE_ADMIN_STORAGE_KEY,
          JSON.stringify({ ...perfilBase, savedAt: new Date().toISOString() })
        );
      } catch {
        // Ignora erro de quota
      }

      const refAdmin = doc(db, 'usuarios_autorizados', emailNorm);
      const unsubAdminDoc = onSnapshot(
        refAdmin,
        (snap) => {
          if (!snap.exists()) return;
          const dados = snap.data();
          const atualizado = {
            nome: dados.nome || user.displayName || 'Gestor NOC',
            email: emailNorm,
            fotoUrl: sanitizarUrlAvatar(dados.fotoUrl || user.photoURL || ''),
            role: 'admin',
          };
          setPerfilAtual(atualizado);
          try {
            localStorage.setItem(
              OFFLINE_ADMIN_STORAGE_KEY,
              JSON.stringify({ ...atualizado, savedAt: new Date().toISOString() })
            );
          } catch {
            // Ignora erro de quota
          }
        },
        () => {}
      );

      const unsubUsers = onSnapshot(
        collection(db, 'usuarios_autorizados'),
        (snap) => {
          setUsuariosAutorizados(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        },
        () => {}
      );

      return () => {
        unsubAdminDoc();
        unsubUsers();
      };
    }

    const refUser = doc(db, 'usuarios_autorizados', emailNorm);
    const unsubUser = onSnapshot(
      refUser,
      async (snap) => {
        if (!snap.exists()) {
          if (ativandoTokenRef.current) return;
          limparEstadoMemoria();
          setErroAcesso('Seu e-mail não está autorizado pelo gestor da escala.');
          await signOut(auth);
          return;
        }
        const dados = snap.data();
        if (dados.bloqueado) {
          limparEstadoMemoria();
          setErroAcesso('Seu acesso foi bloqueado pelo gestor. Entre em contato com a coordenação.');
          await signOut(auth);
          return;
        }
        if (!dados.tokenUsado) {
          if (ativandoTokenRef.current) return;
          limparEstadoMemoria();
          setErroAcesso('Conta pendente de ativação via Token de Acesso.');
          await signOut(auth);
          return;
        }
        setErroAcesso('');
        setPerfilAtual({
          nome: dados.nome || user.displayName || emailNorm.split('@')[0],
          email: emailNorm,
          fotoUrl: sanitizarUrlAvatar(dados.fotoUrl || user.photoURL || ''),
          role: 'analista',
        });
      },
      async () => {
        if (ativandoTokenRef.current) return;
        limparEstadoMemoria();
        setErroAcesso('Sem permissão de acesso. Solicite liberação ao gestor.');
        await signOut(auth);
      }
    );

    return () => unsubUser();
  }, [user, offlineAdmin, isAdmin]);

  // Assina dados da escala, presença e flag de visibilidade do Banco de Horas
  useEffect(() => {
    if (!usuarioAtivo || !perfilAtual) return;

    const unsubEquipe = onSnapshot(
      collection(db, 'equipe'),
      (snap) => {
        const lista = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter((a) => a.ativo !== false)
          .sort(
            (a, b) =>
              (Number(a.ordem) || 999) - (Number(b.ordem) || 999) ||
              String(a.nome || '').localeCompare(String(b.nome || ''))
          );
        setEquipe(lista);
        setLoading(false);
        setErroFirebase('');
      },
      (err) => {
        setErroFirebase(`Erro de leitura na equipe: ${err.message}`);
        setLoading(false);
      }
    );

    const unsubExcecoes = onSnapshot(
      collection(db, 'excecoes'),
      (snap) => {
        const mapa = {};
        snap.docs.forEach((d) => {
          mapa[d.id] = d.data();
        });
        setExcecoesMap(mapa);
      },
      (err) => {
        setErroFirebase(`Erro de leitura nas exceções: ${err.message}`);
      }
    );

    const unsubPresenca = onSnapshot(
      collection(db, 'presenca_online'),
      (snap) => {
        const lista = snap.docs.map((d) => {
          const data = d.data();
          const ts = data.ultimoAcesso?.toMillis ? data.ultimoAcesso.toMillis() : Date.now();
          return {
            email: d.id,
            nome: data.nome || d.id,
            fotoUrl: sanitizarUrlAvatar(data.fotoUrl || ''),
            role: data.role || 'analista',
            online: data.online !== false,
            ultimoAcessoMs: ts,
          };
        });
        setPresencaBruta(lista);
      },
      () => {}
    );

    const unsubConfigBanco = onSnapshot(
      doc(db, 'config_painel', 'banco_horas'),
      (snap) => {
        setBancoHorasVisivel(snap.exists() ? Boolean(snap.data().visivelEquipe) : false);
      },
      () => {
        setBancoHorasVisivel(false);
      }
    );

    return () => {
      unsubEquipe();
      unsubExcecoes();
      unsubPresenca();
      unsubConfigBanco();
    };
  }, [usuarioAtivo, perfilAtual]);

  // Isolamento: assina feriados e registros do Banco de Horas apenas se for Gestor ou se estiver liberado
  useEffect(() => {
    if (!usuarioAtivo || !perfilAtual) return;

    if (!isAdmin && !bancoHorasVisivel) {
      setFeriadosBanco([]);
      setRegistrosBancoHoras({});
      return;
    }

    const unsubFeriados = onSnapshot(
      collection(db, 'banco_horas_feriados'),
      (snap) => {
        const lista = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => String(a.data || '').localeCompare(String(b.data || '')));
        setFeriadosBanco(lista);
      },
      () => {
        setFeriadosBanco([]);
      }
    );

    const unsubRegistros = onSnapshot(
      collection(db, 'banco_horas_registros'),
      (snap) => {
        const mapa = {};
        snap.docs.forEach((d) => {
          mapa[d.id] = { id: d.id, ...d.data() };
        });
        setRegistrosBancoHoras(mapa);
      },
      () => {
        setRegistrosBancoHoras({});
      }
    );

    return () => {
      unsubFeriados();
      unsubRegistros();
    };
  }, [usuarioAtivo, perfilAtual, isAdmin, bancoHorasVisivel]);

  // Heartbeat de presença online
  useEffect(() => {
    if (!user || !perfilAtual) return;

    const emailNorm = user.email.trim().toLowerCase();
    const refPresenca = doc(db, 'presenca_online', emailNorm);

    const registrarPresenca = () => {
      if (!navigator.onLine) return;
      setDoc(refPresenca, {
        email: emailNorm,
        nome: String(perfilAtual.nome || emailNorm).slice(0, 80),
        fotoUrl: sanitizarUrlAvatar(perfilAtual.fotoUrl || ''),
        role: isAdmin ? 'admin' : 'analista',
        online: true,
        ultimoAcesso: serverTimestamp(),
      }).catch(() => {});
    };

    registrarPresenca();
    const intervalo = setInterval(registrarPresenca, PRESENCE_HEARTBEAT_MS);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        registrarPresenca();
      }
    };

    const handleBeforeUnload = () => {
      deleteDoc(refPresenca).catch(() => {});
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      clearInterval(intervalo);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [user, perfilAtual, isAdmin]);

  // Filtra presença recente
  useEffect(() => {
    const atualizarAtivos = () => {
      const agora = Date.now();
      const ativos = presencaBruta.filter(
        (u) => u.online && agora - u.ultimoAcessoMs <= PRESENCE_TIMEOUT_MS
      );
      setUsuariosOnline(ativos);
    };

    atualizarAtivos();
    const timer = setInterval(atualizarAtivos, 15000);
    return () => clearInterval(timer);
  }, [presencaBruta]);

  const exigirGestorOnline = () => {
    if (!user || !isAdmin || !navigator.onLine) {
      throw new Error('Operação não autorizada: requer sessão online de gestor.');
    }
  };

  const executarComTratamento = async (acao) => {
    try {
      setErroFirebase('');
      await acao();
    } catch (err) {
      console.error(err);
      const msg = `Operação bloqueada (${err.code || 'erro'}): ${err.message}`;
      setErroFirebase(msg);
      throw err;
    }
  };

  const iniciarSessaoOffline = (emailInformado) => {
    const cached = lerCacheAdminOffline();
    if (!cached) {
      throw new Error('Nenhuma conta Gmail de gestão válida encontrada no cache deste navegador.');
    }
    if (emailInformado && emailInformado.trim().toLowerCase() !== cached.email) {
      throw new Error(`O e-mail informado não corresponde à conta em cache (${cached.email}).`);
    }
    setErroAcesso('');
    setOfflineAdmin(cached);
  };

  const encerrarSessao = async () => {
    const emailAtual = auth.currentUser?.email?.trim().toLowerCase();
    if (emailAtual) {
      await deleteDoc(doc(db, 'presenca_online', emailAtual)).catch(() => {});
    }
    setOfflineAdmin(null);
    limparEstadoMemoria();
    try {
      localStorage.removeItem(OFFLINE_ADMIN_STORAGE_KEY);
    } catch {
      // Ignora erro de acesso ao storage
    }
    if (auth.currentUser) {
      await signOut(auth);
    }
  };

  const ativarContaComToken = async (emailRaw, tokenRaw, novaSenha) => {
    const email = String(emailRaw || '').trim().toLowerCase();
    const token = String(tokenRaw || '').trim().toUpperCase();

    if (!validarEmailFormato(email)) {
      throw new Error('Informe um endereço de e-mail válido.');
    }
    if (!/^[A-Z0-9-]{8,32}$/.test(token)) {
      throw new Error('Formato de token inválido.');
    }
    if (!novaSenha || novaSenha.length < 8 || novaSenha.length > 128) {
      throw new Error('A senha deve ter entre 8 e 128 caracteres.');
    }
    if (ADMIN_EMAILS_NORM.includes(email)) {
      throw new Error('Use o login corporativo Google para a conta de gestão.');
    }

    ativandoTokenRef.current = true;
    let cred;
    let contaRecemCriada = false;

    try {
      try {
        cred = await createUserWithEmailAndPassword(auth, email, novaSenha);
        contaRecemCriada = true;
      } catch (err) {
        if (err.code === 'auth/email-already-in-use') {
          try {
            cred = await signInWithEmailAndPassword(auth, email, novaSenha);
          } catch {
            throw new Error(
              'Este e-mail já possui uma senha cadastrada. Clique na aba "Entrar" ou peça ao gestor para liberar seu acesso.'
            );
          }
        } else {
          throw err;
        }
      }

      const ref = doc(db, 'usuarios_autorizados', email);
      const snap = await getDoc(ref);

      if (!snap.exists()) {
        if (contaRecemCriada && cred?.user) {
          await deleteUser(cred.user).catch(() => signOut(auth));
        } else {
          await signOut(auth);
        }
        throw new Error('E-mail não cadastrado pelo gestor. Solicite seu cadastro.');
      }

      const dados = snap.data();
      if (dados.bloqueado) {
        await signOut(auth);
        throw new Error('Este acesso está bloqueado pelo gestor.');
      }
      if (dados.tokenUsado) {
        await signOut(auth);
        throw new Error('Este token já foi utilizado. Acesse pela aba "Entrar" com seu e-mail e senha.');
      }
      if (String(dados.token || '').trim().toUpperCase() !== token) {
        await signOut(auth);
        throw new Error('Token inválido. Verifique o código enviado pelo gestor.');
      }

      await updateDoc(ref, {
        uid: cred.user.uid,
        tokenUsado: true,
        ativadoEm: serverTimestamp(),
      });

      if (dados.nome) {
        await updateProfile(cred.user, { displayName: dados.nome });
      }

      setPerfilAtual({
        nome: dados.nome || email.split('@')[0],
        email,
        fotoUrl: sanitizarUrlAvatar(dados.fotoUrl || ''),
        role: 'analista',
      });
    } catch (err) {
      if (auth.currentUser) await signOut(auth);
      throw err;
    } finally {
      ativandoTokenRef.current = false;
    }
  };

  const aprovarAcessoManual = (email) =>
    executarComTratamento(async () => {
      exigirGestorOnline();
      const emailNorm = String(email || '').trim().toLowerCase();
      if (!validarEmailFormato(emailNorm)) throw new Error('E-mail inválido.');

      await updateDoc(doc(db, 'usuarios_autorizados', emailNorm), {
        tokenUsado: true,
        bloqueado: false,
        ativadoEm: serverTimestamp(),
      });
    });

  const alterarSenhaPropria = async (senhaAtual, novaSenha) => {
    if (!auth.currentUser || !auth.currentUser.email) {
      throw new Error('Sessão inválida.');
    }
    if (!novaSenha || novaSenha.length < 8 || novaSenha.length > 128) {
      throw new Error('A nova senha deve ter entre 8 e 128 caracteres.');
    }
    if (senhaAtual === novaSenha) {
      throw new Error('A nova senha deve ser diferente da senha atual.');
    }
    const credential = EmailAuthProvider.credential(auth.currentUser.email, senhaAtual);
    await reauthenticateWithCredential(auth.currentUser, credential);
    await updatePassword(auth.currentUser, novaSenha);
  };

  const atualizarFotoPropria = async (novaFotoUrl) => {
    if (!user) throw new Error('É necessário estar online para atualizar a foto de perfil.');
    const emailNorm = user.email.trim().toLowerCase();
    const fotoLimpa = sanitizarUrlAvatar(novaFotoUrl);

    if (novaFotoUrl && !fotoLimpa) {
      throw new Error('URL de imagem inválida. Utilize link HTTPS ou envie um arquivo PNG/JPG/WEBP.');
    }

    if (isAdmin) {
      await setDoc(
        doc(db, 'usuarios_autorizados', emailNorm),
        {
          email: emailNorm,
          nome: perfilAtual?.nome || user.displayName || emailNorm,
          fotoUrl: fotoLimpa,
          role: 'admin',
          bloqueado: false,
          tokenUsado: true,
        },
        { merge: true }
      );
    } else {
      await updateDoc(doc(db, 'usuarios_autorizados', emailNorm), {
        fotoUrl: fotoLimpa,
        atualizadoEm: serverTimestamp(),
      });
    }
  };

  // --- OPERAÇÕES DO BANCO DE HORAS (SOMENTE GESTOR ONLINE) ---

  const alternarVisibilidadeBancoHoras = (visivel) =>
    executarComTratamento(async () => {
      exigirGestorOnline();
      await setDoc(
        doc(db, 'config_painel', 'banco_horas'),
        {
          visivelEquipe: Boolean(visivel),
          atualizadoPor: user.email,
          atualizadoEm: serverTimestamp(),
        },
        { merge: true }
      );
    });

  const salvarFeriadoBanco = (feriado) =>
    executarComTratamento(async () => {
      exigirGestorOnline();
      const data = String(feriado.data || '').trim();
      if (!validarDataISO(data)) throw new Error('Data do feriado inválida.');
      const ano = Number(data.slice(0, 4));
      const id = feriado.id && SAFE_ID_REGEX.test(feriado.id) ? feriado.id : `fer-${data}`;

      await setDoc(doc(db, 'banco_horas_feriados', id), {
        data,
        ano,
        descricao: String(feriado.descricao || 'Feriado').trim().slice(0, 80),
        atualizadoPor: user.email,
        atualizadoEm: serverTimestamp(),
      });
    });

  const removerFeriadoBanco = (feriadoId) =>
    executarComTratamento(async () => {
      exigirGestorOnline();
      if (!SAFE_ID_REGEX.test(String(feriadoId || ''))) throw new Error('ID de feriado inválido.');
      await deleteDoc(doc(db, 'banco_horas_feriados', feriadoId));
    });

  const salvarRegistroBancoHoras = (analistaId, ano, dados, datasParaSincronizarEscala = []) =>
    executarComTratamento(async () => {
      exigirGestorOnline();
      if (!SAFE_ID_REGEX.test(String(analistaId || ''))) throw new Error('Colaborador inválido.');
      const anoNum = Number(ano);
      if (!Number.isInteger(anoNum) || anoNum < 2020 || anoNum > 2100) {
        throw new Error('Ano inválido.');
      }

      const docId = `${analistaId}_${anoNum}`;
      const dayOffData = String(dados.dayOffData || '').trim().slice(0, 20);
      const dayOffStatus = ['pendente', 'agendado', 'utilizado'].includes(dados.dayOffStatus)
        ? dados.dayOffStatus
        : 'pendente';
      const dayOffDataUso = validarDataISO(dados.dayOffDataUso) ? dados.dayOffDataUso : '';

      const atuacoesLimpas = {};
      if (dados.atuacoes && typeof dados.atuacoes === 'object') {
        Object.entries(dados.atuacoes).forEach(([feriadoId, item]) => {
          if (!SAFE_ID_REGEX.test(feriadoId) || !item || typeof item !== 'object') return;
          const tipo = ['trabalhado', 'folga', 'ferias', 'atestado', 'nenhum'].includes(item.tipo)
            ? item.tipo
            : 'nenhum';
          const minutos = tipo === 'trabalhado' ? Math.min(1440, Math.max(0, Number(item.minutos) || 480)) : 0;
          atuacoesLimpas[feriadoId] = {
            tipo,
            minutos,
            compensado: tipo === 'trabalhado' ? Boolean(item.compensado) : false,
            obs: String(item.obs || '').trim().slice(0, 160),
          };
        });
      }

      const compensacoesLimpas = [];
      if (Array.isArray(dados.compensacoes)) {
        dados.compensacoes.slice(0, 60).forEach((c, idx) => {
          if (!c || typeof c !== 'object' || !validarDataISO(c.data)) return;
          compensacoesLimpas.push({
            id: String(c.id || `comp-${idx}-${c.data}`).slice(0, 50),
            data: c.data,
            minutos: Math.min(1440, Math.max(60, Number(c.minutos) || 480)),
            tipo: c.tipo === 'dayoff' ? 'dayoff' : 'banco',
            status: c.status === 'programado' ? 'programado' : 'realizado',
            obs: String(c.obs || '').trim().slice(0, 160),
          });
        });
      }

      const operacoes = [
        {
          tipo: 'set',
          ref: doc(db, 'banco_horas_registros', docId),
          dados: {
            analistaId,
            ano: anoNum,
            dayOffData,
            dayOffStatus,
            dayOffDataUso,
            saldoAnteriorMinutos: Math.max(-14400, Math.min(14400, Number(dados.saldoAnteriorMinutos) || 0)),
            atuacoes: atuacoesLimpas,
            compensacoes: compensacoesLimpas,
            atualizadoPor: user.email,
            atualizadoEm: serverTimestamp(),
          },
        },
      ];

      // Opcionalmente espelha as datas de compensação na escala principal como "Compensando"
      if (Array.isArray(datasParaSincronizarEscala)) {
        datasParaSincronizarEscala.forEach((dataISO) => {
          if (validarDataISO(dataISO)) {
            operacoes.push({
              tipo: 'set',
              ref: doc(db, 'excecoes', `${analistaId}_${dataISO}`),
              dados: {
                analistaId,
                data: dataISO,
                status: 'Compensando',
                obs: 'Compensação Banco de Horas',
                atualizadoPor: user.email,
                atualizadoEm: serverTimestamp(),
              },
            });
          }
        });
      }

      await executarOperacoesEmLotes(operacoes);
    });

  const importarBancoHorasPadrao2026 = (feriadosPadrao, registrosPorAnalista) =>
    executarComTratamento(async () => {
      exigirGestorOnline();
      const operacoes = [];

      feriadosPadrao.forEach((f) => {
        if (SAFE_ID_REGEX.test(f.id) && validarDataISO(f.data)) {
          operacoes.push({
            tipo: 'set',
            ref: doc(db, 'banco_horas_feriados', f.id),
            dados: {
              data: f.data,
              ano: 2026,
              descricao: String(f.descricao || 'Feriado 2026').slice(0, 80),
              atualizadoPor: user.email,
              atualizadoEm: serverTimestamp(),
            },
          });
        }
      });

      registrosPorAnalista.forEach((reg) => {
        if (SAFE_ID_REGEX.test(reg.analistaId)) {
          operacoes.push({
            tipo: 'set',
            ref: doc(db, 'banco_horas_registros', `${reg.analistaId}_2026`),
            dados: {
              ...reg,
              ano: 2026,
              atualizadoPor: user.email,
              atualizadoEm: serverTimestamp(),
            },
          });
        }
      });

      await executarOperacoesEmLotes(operacoes);
    });

  // --- OPERAÇÕES DA ESCALA PRINCIPAL ---

  const salvarExcecao = (analistaId, data, status, obs = '') =>
    executarComTratamento(async () => {
      exigirGestorOnline();
      if (!SAFE_ID_REGEX.test(String(analistaId || ''))) throw new Error('Colaborador inválido.');
      if (!validarDataISO(data)) throw new Error('Data inválida.');
      if (!STATUS_VALIDOS.has(status)) throw new Error('Status inválido.');

      await setDoc(doc(db, 'excecoes', `${analistaId}_${data}`), {
        analistaId,
        data,
        status,
        obs: String(obs || '').trim().slice(0, 200),
        atualizadoPor: user.email,
        atualizadoEm: serverTimestamp(),
      });
    });

  const removerExcecao = (analistaId, data) =>
    executarComTratamento(async () => {
      exigirGestorOnline();
      if (!SAFE_ID_REGEX.test(String(analistaId || '')) || !validarDataISO(data)) {
        throw new Error('Parâmetros inválidos.');
      }
      await deleteDoc(doc(db, 'excecoes', `${analistaId}_${data}`));
    });

  const aplicarSequencia4x2APartirDe = (analistaId, dataInicioISO, limparOverridesFuturos = true) =>
    executarComTratamento(async () => {
      exigirGestorOnline();
      if (!SAFE_ID_REGEX.test(String(analistaId || ''))) throw new Error('Colaborador inválido.');
      if (!validarDataISO(dataInicioISO)) throw new Error('Data de início inválida.');

      const operacoes = [
        {
          tipo: 'update',
          ref: doc(db, 'equipe', analistaId),
          dados: { escala: '4x2', dataBase: dataInicioISO },
        },
      ];

      if (limparOverridesFuturos) {
        Object.entries(excecoesMap).forEach(([chave, val]) => {
          if (val.analistaId === analistaId && val.data >= dataInicioISO) {
            operacoes.push({
              tipo: 'delete',
              ref: doc(db, 'excecoes', chave),
            });
          }
        });
      }

      await executarOperacoesEmLotes(operacoes);
    });

  const lancarPeriodo = (analistaId, dataInicio, dataFim, status, obs = '') =>
    executarComTratamento(async () => {
      exigirGestorOnline();
      if (!SAFE_ID_REGEX.test(String(analistaId || ''))) throw new Error('Colaborador inválido.');
      if (!validarDataISO(dataInicio) || !validarDataISO(dataFim)) throw new Error('Período inválido.');
      if (!STATUS_VALIDOS.has(status)) throw new Error('Status inválido.');

      let atual = parseLocalDate(dataInicio);
      const fim = parseLocalDate(dataFim);
      if (atual > fim) throw new Error('A data inicial não pode ser posterior à data final.');

      const diffDias = Math.round((fim - atual) / (1000 * 60 * 60 * 24)) + 1;
      if (diffDias > MAX_PERIODO_DIAS) {
        throw new Error(`O período máximo permitido por lançamento é de ${MAX_PERIODO_DIAS} dias.`);
      }

      const obsLimpa = String(obs || '').trim().slice(0, 200);
      const operacoes = [];

      while (atual <= fim) {
        const iso = formatDateISO(atual);
        operacoes.push({
          tipo: 'set',
          ref: doc(db, 'excecoes', `${analistaId}_${iso}`),
          dados: {
            analistaId,
            data: iso,
            status,
            obs: obsLimpa,
            atualizadoPor: user.email,
            atualizadoEm: serverTimestamp(),
          },
        });
        atual.setDate(atual.getDate() + 1);
      }

      await executarOperacoesEmLotes(operacoes);
    });

  const limparExcecoesMes = (ano, mesIndex) =>
    executarComTratamento(async () => {
      exigirGestorOnline();
      const prefixo = `${ano}-${String(mesIndex + 1).padStart(2, '0')}-`;
      const chaves = Object.keys(excecoesMap).filter((k) => excecoesMap[k]?.data?.startsWith(prefixo));
      if (chaves.length === 0) {
        alert('Não há lançamentos manuais neste mês para limpar.');
        return;
      }

      const operacoes = chaves.map((chave) => ({
        tipo: 'delete',
        ref: doc(db, 'excecoes', chave),
      }));
      await executarOperacoesEmLotes(operacoes);
    });

  const salvarMembroEquipe = (membro) =>
    executarComTratamento(async () => {
      exigirGestorOnline();
      const nomeLimpo = String(membro.nome || '').trim().slice(0, 80);
      if (!nomeLimpo) throw new Error('O nome do colaborador é obrigatório.');

      const id =
        membro.id ||
        nomeLimpo
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9]+/g, '-');

      if (!SAFE_ID_REGEX.test(id)) throw new Error('Identificador de colaborador inválido.');

      const emailNorm = String(membro.email || '').trim().toLowerCase().slice(0, 120);
      if (emailNorm && !validarEmailFormato(emailNorm)) {
        throw new Error('Formato de e-mail inválido.');
      }

      const fotoLimpa = sanitizarUrlAvatar(membro.fotoUrl);
      const turnoValido = TURNOS_VALIDOS.has(membro.turno) ? membro.turno : 'manha';
      const escalaValida = membro.escala === '5x2' ? '5x2' : '4x2';
      const dataBaseValida = validarDataISO(membro.dataBase) ? membro.dataBase : '2026-12-01';

      const operacoes = [];
      const anterior = equipe.find((m) => m.id === id);
      const emailAnterior = String(anterior?.email || '').trim().toLowerCase();

      if (emailAnterior && emailAnterior !== emailNorm && !ADMIN_EMAILS_NORM.includes(emailAnterior)) {
        operacoes.push({
          tipo: 'delete',
          ref: doc(db, 'usuarios_autorizados', emailAnterior),
        });
      }

      operacoes.push({
        tipo: 'set',
        ref: doc(db, 'equipe', id),
        dados: {
          nome: nomeLimpo,
          email: emailNorm,
          fotoUrl: fotoLimpa,
          cargo: String(membro.cargo || 'Analista NOC').trim().slice(0, 80),
          turno: turnoValido,
          escala: escalaValida,
          ordem: Math.min(200, Math.max(1, Number(membro.ordem) || 1)),
          dataBase: dataBaseValida,
          ativo: true,
        },
      });

      if (emailNorm && !ADMIN_EMAILS_NORM.includes(emailNorm)) {
        const existente = usuariosAutorizados.find((u) => u.email === emailNorm);
        operacoes.push({
          tipo: 'set',
          ref: doc(db, 'usuarios_autorizados', emailNorm),
          dados: {
            email: emailNorm,
            nome: nomeLimpo,
            fotoUrl: fotoLimpa || existente?.fotoUrl || '',
            analistaId: id,
            role: 'analista',
            bloqueado: existente?.bloqueado ?? false,
            token: existente?.token || gerarTokenAcesso(),
            tokenUsado: existente?.tokenUsado ?? false,
            atualizadoEm: serverTimestamp(),
          },
          options: { merge: true },
        });
      }

      await executarOperacoesEmLotes(operacoes);
    });

  const reordenarAnalistas = (listaAtualizada) =>
    executarComTratamento(async () => {
      exigirGestorOnline();
      const operacoes = listaAtualizada.map((item, idx) => ({
        tipo: 'update',
        ref: doc(db, 'equipe', item.id),
        dados: { ordem: idx + 1 },
      }));
      await executarOperacoesEmLotes(operacoes);
    });

  const alternarBloqueioAcesso = (email, bloquear) =>
    executarComTratamento(async () => {
      exigirGestorOnline();
      const emailNorm = String(email || '').trim().toLowerCase();
      if (ADMIN_EMAILS_NORM.includes(emailNorm)) {
        throw new Error('Não é permitido bloquear uma conta de gestão.');
      }
      await updateDoc(doc(db, 'usuarios_autorizados', emailNorm), {
        bloqueado: Boolean(bloquear),
        atualizadoEm: serverTimestamp(),
      });
      if (bloquear) {
        await deleteDoc(doc(db, 'presenca_online', emailNorm)).catch(() => {});
      }
    });

  const regenerarTokenAcesso = (email) =>
    executarComTratamento(async () => {
      exigirGestorOnline();
      const emailNorm = String(email || '').trim().toLowerCase();
      if (ADMIN_EMAILS_NORM.includes(emailNorm)) {
        throw new Error('Contas de gestão autenticam via Google.');
      }
      await updateDoc(doc(db, 'usuarios_autorizados', emailNorm), {
        token: gerarTokenAcesso(),
        tokenUsado: false,
        bloqueado: false,
        atualizadoEm: serverTimestamp(),
      });
    });

  const removerMembroEquipe = (membro) =>
    executarComTratamento(async () => {
      exigirGestorOnline();
      const operacoes = [
        {
          tipo: 'delete',
          ref: doc(db, 'equipe', membro.id),
        },
      ];
      const emailNorm = String(membro.email || '').trim().toLowerCase();
      if (emailNorm && !ADMIN_EMAILS_NORM.includes(emailNorm)) {
        operacoes.push({
          tipo: 'delete',
          ref: doc(db, 'usuarios_autorizados', emailNorm),
        });
        operacoes.push({
          tipo: 'delete',
          ref: doc(db, 'presenca_online', emailNorm),
        });
      }
      await executarOperacoesEmLotes(operacoes);
    });

  const popularEquipeInicial = () =>
    executarComTratamento(async () => {
      exigirGestorOnline();
      const operacoes = EQUIPE_INICIAL.map((membro) => {
        const { id, ...dados } = membro;
        return {
          tipo: 'set',
          ref: doc(db, 'equipe', id),
          dados,
        };
      });
      await executarOperacoesEmLotes(operacoes);
    });

  const restaurarBackupJSON = (dados) =>
    executarComTratamento(async () => {
      exigirGestorOnline();
      const operacoes = [];

      if (Array.isArray(dados.equipe)) {
        dados.equipe.forEach((m) => {
          const { id, ...resto } = m;
          if (id && SAFE_ID_REGEX.test(id)) {
            operacoes.push({
              tipo: 'set',
              ref: doc(db, 'equipe', id),
              dados: resto,
            });
          }
        });
      }

      if (dados.excecoes && typeof dados.excecoes === 'object') {
        Object.entries(dados.excecoes).forEach(([chave, val]) => {
          if (/^[a-z0-9-]+_\d{4}-\d{2}-\d{2}$/i.test(chave)) {
            operacoes.push({
              tipo: 'set',
              ref: doc(db, 'excecoes', chave),
              dados: val,
            });
          }
        });
      }

      await executarOperacoesEmLotes(operacoes);
    });

  return {
    usuarioAtivo,
    isAdmin,
    perfilAtual,
    equipe,
    excecoesMap,
    usuariosAutorizados,
    usuariosOnline,
    bancoHorasVisivel,
    feriadosBanco,
    registrosBancoHoras,
    loading,
    erroAcesso,
    erroFirebase,
    iniciarSessaoOffline,
    encerrarSessao,
    ativarContaComToken,
    aprovarAcessoManual,
    alterarSenhaPropria,
    atualizarFotoPropria,
    alternarVisibilidadeBancoHoras,
    salvarFeriadoBanco,
    removerFeriadoBanco,
    salvarRegistroBancoHoras,
    importarBancoHorasPadrao2026,
    salvarExcecao,
    removerExcecao,
    aplicarSequencia4x2APartirDe,
    lancarPeriodo,
    limparExcecoesMes,
    salvarMembroEquipe,
    reordenarAnalistas,
    alternarBloqueioAcesso,
    regenerarTokenAcesso,
    removerMembroEquipe,
    popularEquipeInicial,
    restaurarBackupJSON,
  };
}