// src/hooks/useEscala.js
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

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }

    const unsubEquipe = onSnapshot(collection(db, 'equipe'), (snap) => {
      const lista = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .filter((a) => a.ativo !== false);
      setEquipe(lista);
      setLoading(false);
    });

    const unsubExcecoes = onSnapshot(collection(db, 'excecoes'), (snap) => {
      const mapa = {};
      snap.docs.forEach((d) => {
        mapa[d.id] = d.data();
      });
      setExcecoesMap(mapa);
    });

    return () => {
      unsubEquipe();
      unsubExcecoes();
    };
  }, [user]);

  const salvarExcecao = async (analistaId, data, status, obs = '') => {
    const chave = `${analistaId}_${data}`;
    await setDoc(doc(db, 'excecoes', chave), {
      analistaId,
      data,
      status,
      obs,
      atualizadoPor: user.email,
      atualizadoEm: serverTimestamp(),
    });
  };

  const removerExcecao = async (analistaId, data) => {
    await deleteDoc(doc(db, 'excecoes', `${analistaId}_${data}`));
  };

  const lancarPeriodo = async (analistaId, dataInicio, dataFim, status, obs = '') => {
    const batch = writeBatch(db);
    let atual = parseLocalDate(dataInicio);
    const fim = parseLocalDate(dataFim);

    while (atual <= fim) {
      const iso = formatDateISO(atual);
      const ref = doc(db, 'excecoes', `${analistaId}_${iso}`);
      batch.set(ref, {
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
  };

  const popularEquipeInicial = async () => {
    const batch = writeBatch(db);
    EQUIPE_INICIAL.forEach((membro) => {
      const { id, ...dados } = membro;
      batch.set(doc(db, 'equipe', id), dados);
    });
    await batch.commit();
  };

  return {
    equipe,
    excecoesMap,
    loading,
    salvarExcecao,
    removerExcecao,
    lancarPeriodo,
    popularEquipeInicial,
  };
}