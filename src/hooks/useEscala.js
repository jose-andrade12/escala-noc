import { useState, useEffect } from 'react';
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
  signOut,
} from 'firebase/auth';
import { auth, db, ADMIN_EMAILS } from '../services/firebase';
import {
  EQUIPE_INICIAL,
  parseLocalDate,
  formatDateISO,
  gerarTokenAcesso,
} from '../utils/scheduleEngine';

export function useEscala(user) {
  const [equipe, setEquipe] = useState([]);
  const [excecoesMap, setExcecoesMap] = useState({});
  const [usuariosAutorizados, setUsuariosAutorizados] = useState([]);
  const [perfilAtual, setPerfilAtual] = useState(null);
  const [loading, setLoading] = useState(true);
  const [erroAcesso, setErroAcesso] = useState('');
  const [erroFirebase, setErroFirebase] = useState('');

  const isAdmin = Boolean(user && ADMIN_EMAILS.includes(user.email?.toLowerCase()));

  // Monitora o próprio documento de permissão do usuário em tempo real
  useEffect(() => {
    if (!user) {
      setPerfilAtual(null);
      setEquipe([]);
      setExcecoesMap({});
      setUsuariosAutorizados([]);
      setLoading(false);
      return;
    }

    const emailNorm = user.email.toLowerCase();

    if (isAdmin) {
      const refAdmin = doc(db, 'usuarios_autorizados', emailNorm);
      const unsubAdminDoc = onSnapshot(refAdmin, (snap) => {
        const dados = snap.exists() ? snap.data() : {};
        setPerfilAtual({
          nome: dados.nome || user.displayName || 'Gestor NOC',
          email: emailNorm,
          fotoUrl: dados.fotoUrl || user.photoURL || '',
          role: 'admin',
        });
      });

      const unsubUsers = onSnapshot(collection(db, 'usuarios_autorizados'), (snap) => {
        setUsuariosAutorizados(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      });

      return () => {
        unsubAdminDoc();
        unsubUsers();
      };
    }

    // Para analistas: valida continuamente se o cadastro existe, está ativo e não foi bloqueado
    const refUser = doc(db, 'usuarios_autorizados', emailNorm);
    const unsubUser = onSnapshot(
      refUser,
      async (snap) => {
        if (!snap.exists()) {
          setErroAcesso('Seu e-mail não está autorizado pelo gestor da escala.');
          await signOut(auth);
          return;
        }
        const dados = snap.data();
        if (dados.bloqueado) {
          setErroAcesso('Seu acesso foi bloqueado pelo gestor. Entre em contato com a coordenação.');
          await signOut(auth);
          return;
        }
        if (!dados.tokenUsado) {
          setErroAcesso('Conta pendente de ativação via Token de Acesso.');
          await signOut(auth);
          return;
        }
        setErroAcesso('');
        setPerfilAtual({
          nome: dados.nome || user.displayName || emailNorm.split('@')[0],
          email: emailNorm,
          fotoUrl: dados.fotoUrl || user.photoURL || '',
          role: 'analista',
        });
      },
      async () => {
        setErroAcesso('Sem permissão de acesso. Solicite liberação ao gestor.');
        await signOut(auth);
      }
    );

    return () => unsubUser();
  }, [user, isAdmin]);

  // Carrega equipe e exceções somente após perfil validado
  useEffect(() => {
    if (!user || !perfilAtual) return;

    const unsubEquipe = onSnapshot(
      collection(db, 'equipe'),
      (snap) => {
        const lista = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter((a) => a.ativo !== false)
          .sort((a, b) => (Number(a.ordem) || 999) - (Number(b.ordem) || 999) || a.nome.localeCompare(b.nome));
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

    return () => {
      unsubEquipe();
      unsubExcecoes();
    };
  }, [user, perfilAtual]);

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

  // Ativação de conta do colaborador com E-mail + Token + Nova Senha
  const ativarContaComToken = async (emailRaw, tokenRaw, novaSenha) => {
    const email = emailRaw.trim().toLowerCase();
    const token = tokenRaw.trim().toUpperCase();

    if (ADMIN_EMAILS.includes(email)) {
      throw new Error('Use o login corporativo Google para a conta de gestão.');
    }

    let cred;
    try {
      cred = await createUserWithEmailAndPassword(auth, email, novaSenha);
    } catch (err) {
      if (err.code === 'auth/email-already-in-use') {
        try {
          cred = await signInWithEmailAndPassword(auth, email, novaSenha);
        } catch {
          throw new Error(
            'Este e-mail já possui uma senha anterior cadastrada no sistema. Use "Esqueci minha senha" na aba Entrar ou peça ao gestor para redefinir seu acesso.'
          );
        }
      } else {
        throw err;
      }
    }

    try {
      const ref = doc(db, 'usuarios_autorizados', email);
      const snap = await getDoc(ref);

      if (!snap.exists()) {
        await signOut(auth);
        throw new Error('E-mail não cadastrado pelo gestor. Solicite seu cadastro.');
      }

      const dados = snap.data();
      if (dados.bloqueado) {
        await signOut(auth);
        throw new Error('Este acesso está bloqueado pelo gestor.');
      }
      if (dados.tokenUsado) {
        await signOut(auth);
        throw new Error('Este token já foi utilizado. Entre na aba "Entrar" com seu e-mail e senha.');
      }
      if (dados.token !== token) {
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
    } catch (err) {
      if (auth.currentUser) await signOut(auth);
      throw err;
    }
  };

  const alterarSenhaPropria = async (senhaAtual, novaSenha) => {
    if (!auth.currentUser || !auth.currentUser.email) {
      throw new Error('Sessão inválida.');
    }
    const credential = EmailAuthProvider.credential(auth.currentUser.email, senhaAtual);
    await reauthenticateWithCredential(auth.currentUser, credential);
    await updatePassword(auth.currentUser, novaSenha);
  };

  const atualizarFotoPropria = async (novaFotoUrl) => {
    if (!user) return;
    const emailNorm = user.email.toLowerCase();
    await setDoc(
      doc(db, 'usuarios_autorizados', emailNorm),
      {
        email: emailNorm,
        nome: perfilAtual?.nome || user.displayName || emailNorm,
        fotoUrl: novaFotoUrl,
        ...(isAdmin ? { role: 'admin', bloqueado: false, tokenUsado: true } : {}),
      },
      { merge: true }
    );
  };

  const salvarExcecao = (analistaId, data, status, obs = '') =>
    executarComTratamento(() =>
      setDoc(doc(db, 'excecoes', `${analistaId}_${data}`), {
        analistaId,
        data,
        status,
        obs,
        atualizadoPor: user.email,
        atualizadoEm: serverTimestamp(),
      })
    );

  const removerExcecao = (analistaId, data) =>
    executarComTratamento(() => deleteDoc(doc(db, 'excecoes', `${analistaId}_${data}`)));

  // Molda a sequência 4x2 a partir de uma data específica e projeta para os meses seguintes
  const aplicarSequencia4x2APartirDe = (analistaId, dataInicioISO, limparOverridesFuturos = true) =>
    executarComTratamento(async () => {
      const batch = writeBatch(db);
      batch.update(doc(db, 'equipe', analistaId), {
        escala: '4x2',
        dataBase: dataInicioISO,
      });

      if (limparOverridesFuturos) {
        Object.entries(excecoesMap).forEach(([chave, val]) => {
          if (val.analistaId === analistaId && val.data >= dataInicioISO) {
            batch.delete(doc(db, 'excecoes', chave));
          }
        });
      }
      await batch.commit();
    });

  const lancarPeriodo = (analistaId, dataInicio, dataFim, status, obs = '') =>
    executarComTratamento(async () => {
      const batch = writeBatch(db);
      let atual = parseLocalDate(dataInicio);
      const fim = parseLocalDate(dataFim);

      while (atual <= fim) {
        const iso = formatDateISO(atual);
        batch.set(doc(db, 'excecoes', `${analistaId}_${iso}`), {
          analistaId,
          data: iso,
          status,
          obs,
          atualizadoPor: user.email,
          atualizadoEm: serverTimestamp(),
        });
        atual.setDate(atual.getDate() + 1);
      }
      await batch.commit();
    });

  const limparExcecoesMes = (ano, mesIndex) =>
    executarComTratamento(async () => {
      const prefixo = `${ano}-${String(mesIndex + 1).padStart(2, '0')}-`;
      const chaves = Object.keys(excecoesMap).filter((k) => excecoesMap[k]?.data?.startsWith(prefixo));
      if (chaves.length === 0) {
        alert('Não há lançamentos manuais neste mês para limpar.');
        return;
      }
      const batch = writeBatch(db);
      chaves.forEach((chave) => batch.delete(doc(db, 'excecoes', chave)));
      await batch.commit();
    });

  const salvarMembroEquipe = (membro) =>
    executarComTratamento(async () => {
      const batch = writeBatch(db);
      const id =
        membro.id ||
        membro.nome
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9]+/g, '-');

      const emailNorm = (membro.email || '').trim().toLowerCase();

      batch.set(doc(db, 'equipe', id), {
        nome: membro.nome.trim(),
        email: emailNorm,
        fotoUrl: membro.fotoUrl || '',
        cargo: membro.cargo || 'Analista NOC',
        turno: membro.turno,
        escala: membro.escala,
        ordem: Number(membro.ordem) || 1,
        dataBase: membro.dataBase,
        ativo: true,
      });

      // Se informou e-mail, cria ou atualiza também o controle de acesso com Token
      if (emailNorm && !ADMIN_EMAILS.includes(emailNorm)) {
        const existente = usuariosAutorizados.find((u) => u.email === emailNorm);
        batch.set(
          doc(db, 'usuarios_autorizados', emailNorm),
          {
            email: emailNorm,
            nome: membro.nome.trim(),
            fotoUrl: membro.fotoUrl || existente?.fotoUrl || '',
            analistaId: id,
            role: 'analista',
            bloqueado: existente?.bloqueado ?? false,
            token: existente?.token || gerarTokenAcesso(),
            tokenUsado: existente?.tokenUsado ?? false,
            atualizadoEm: serverTimestamp(),
          },
          { merge: true }
        );
      }

      await batch.commit();
    });

  const reordenarAnalistas = (listaAtualizada) =>
    executarComTratamento(async () => {
      const batch = writeBatch(db);
      listaAtualizada.forEach((item, idx) => {
        batch.update(doc(db, 'equipe', item.id), { ordem: idx + 1 });
      });
      await batch.commit();
    });

  const alternarBloqueioAcesso = (email, bloquear) =>
    executarComTratamento(() =>
      updateDoc(doc(db, 'usuarios_autorizados', email.toLowerCase()), {
        bloqueado: bloquear,
        atualizadoEm: serverTimestamp(),
      })
    );

  const regenerarTokenAcesso = (email) =>
    executarComTratamento(() =>
      updateDoc(doc(db, 'usuarios_autorizados', email.toLowerCase()), {
        token: gerarTokenAcesso(),
        tokenUsado: false,
        bloqueado: false,
        atualizadoEm: serverTimestamp(),
      })
    );

  const removerMembroEquipe = (membro) =>
    executarComTratamento(async () => {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'equipe', membro.id));
      if (membro.email) {
        batch.delete(doc(db, 'usuarios_autorizados', membro.email.toLowerCase()));
      }
      await batch.commit();
    });

  const popularEquipeInicial = () =>
    executarComTratamento(async () => {
      const batch = writeBatch(db);
      EQUIPE_INICIAL.forEach((membro) => {
        const { id, ...dados } = membro;
        batch.set(doc(db, 'equipe', id), dados);
      });
      await batch.commit();
    });

  const restaurarBackupJSON = (dados) =>
    executarComTratamento(async () => {
      const batch = writeBatch(db);
      if (Array.isArray(dados.equipe)) {
        dados.equipe.forEach((m) => {
          const { id, ...resto } = m;
          if (id) batch.set(doc(db, 'equipe', id), resto);
        });
      }
      if (dados.excecoes && typeof dados.excecoes === 'object') {
        Object.entries(dados.excecoes).forEach(([chave, val]) => {
          batch.set(doc(db, 'excecoes', chave), val);
        });
      }
      await batch.commit();
    });

  return {
    isAdmin,
    perfilAtual,
    equipe,
    excecoesMap,
    usuariosAutorizados,
    loading,
    erroAcesso,
    erroFirebase,
    ativarContaComToken,
    alterarSenhaPropria,
    atualizarFotoPropria,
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