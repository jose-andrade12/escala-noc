import { useState, useEffect } from 'react';
import {
  collection,
  doc,
  onSnapshot,
  setDoc,
  deleteDoc,
  writeBatch,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../services/firebase';
import { EQUIPE_INICIAL, parseLocalDate, formatDateISO } from '../utils/scheduleEngine';

export function useEscala(user) {
  const [equipe, setEquipe] = useState([]);
  const [excecoesMap, setExcecoesMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [erroFirebase, setErroFirebase] = useState('');

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }

    const unsubEquipe = onSnapshot(
      collection(db, 'equipe'),
      (snap) => {
        const lista = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter((a) => a.ativo !== false);
        setEquipe(lista);
        setLoading(false);
        setErroFirebase('');
      },
      (err) => {
        setErroFirebase(`Erro ao ler equipe: ${err.message}`);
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
        setErroFirebase(`Erro ao ler exceções: ${err.message}`);
      }
    );

    return () => {
      unsubEquipe();
      unsubExcecoes();
    };
  }, [user]);

  const executarComTratamento = async (acao) => {
    try {
      setErroFirebase('');
      await acao();
    } catch (err) {
      console.error(err);
      const msg = `Falha no Firestore (${err.code || 'erro'}): ${err.message}`;
      setErroFirebase(msg);
      alert(msg);
    }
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
      const id =
        membro.id ||
        membro.nome
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9]+/g, '-');

      await setDoc(doc(db, 'equipe', id), {
        nome: membro.nome,
        cargo: membro.cargo || 'Analista NOC',
        turno: membro.turno,
        escala: membro.escala,
        dataBase: membro.dataBase,
        ativo: true,
      });
    });

  const removerMembroEquipe = (id) =>
    executarComTratamento(() => deleteDoc(doc(db, 'equipe', id)));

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
    equipe,
    excecoesMap,
    loading,
    erroFirebase,
    salvarExcecao,
    removerExcecao,
    lancarPeriodo,
    limparExcecoesMes,
    salvarMembroEquipe,
    removerMembroEquipe,
    popularEquipeInicial,
    restaurarBackupJSON,
  };
}