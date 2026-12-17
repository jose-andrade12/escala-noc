import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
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
  AREA_PADRAO_ID,
  AREA_PADRAO_NOC,
  EQUIPE_INICIAL,
  ESCALAS_DISPONIVEIS,
  STATUS_CONFIG,
  parseLocalDate,
  formatDateISO,
  gerarTokenAcesso,
} from '../utils/scheduleEngine';

const OFFLINE_ADMIN_STORAGE_KEY = 'noc_escala_offline_admin_v1';
const SCHEMA_MIGRATED_KEY = 'noc_schema_migrated_v2';
const OFFLINE_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const PRESENCE_HEARTBEAT_MS = 10 * 60 * 1000; // 10 min (preserva cota diária em telas 24x7)
const PRESENCE_THROTTLE_MS = 5 * 60 * 1000;   // Intervalo mínimo de 5 min ao alternar abas
const PRESENCE_TIMEOUT_MS = 25 * 60 * 1000;   // Mantém status ativo por até 25 min
const WRITE_TIMEOUT_MS = 7000;                // Destrava UI caso o Firestore enfileire por cota/rede
const BATCH_WRITE_TIMEOUT_MS = 25000;         // Folga para operações com múltiplos batches sequenciais
const MAX_PERIODO_DIAS = 366;
const MAX_PLANTAO_ENTRADAS = 3500;
const BATCH_CHUNK_SIZE = 450;

const TITULO_PLANTONISTAS_INICIAL = 'ESCALA DE PLANTONISTAS';
const LEGENDA_PLANTONISTAS_INICIAL =
  'P = PLANTÃO // INÍCIO ÀS 18:00 DE SEXTA ATÉ ÀS 07:00 DE SEGUNDA';

const ADMIN_EMAILS_NORM = ADMIN_EMAILS.map((e) => String(e).trim().toLowerCase());
const ESCALAS_VALIDAS = new Set(ESCALAS_DISPONIVEIS.map((e) => e.id));
const STATUS_VALIDOS = new Set(Object.keys(STATUS_CONFIG));
const SAFE_ID_REGEX = /^[a-z0-9][a-z0-9-]{0,78}[a-z0-9]$|^[a-z0-9]$/i;
const ANO_MES_REGEX = /^\d{4}-\d{2}$/;

const PLANTONISTAS_EQUIPE_PADRAO = {
  titulo: 'PLANTONISTAS MICROSOFT CA',
  legenda: 'P = PLANTÃO // O PLANTÃO INICIA AS 18:00 DE SEX E VAI ATÉ AS 07:00 DE SEG',
  membros: [
    { id: 'wiberg-de-araujo-cardoso', nome: 'Wiberg de Araujo Cardoso', cargo: 'Rede' },
    { id: 'adailton-oliveria-souza', nome: 'Adailton Oliveria Souza', cargo: 'Microsoft' },
    { id: 'andre-luis-de-lima', nome: 'André Luis de Lima', cargo: 'Microsoft' },
  ],
};

const PLANTONISTAS_PLANTOES_DEZ_2026 = {
  'wiberg-de-araujo-cardoso_04': 'P',
  'wiberg-de-araujo-cardoso_05': 'P',
  'wiberg-de-araujo-cardoso_06': 'P',
  'wiberg-de-araujo-cardoso_07': 'P',
  'wiberg-de-araujo-cardoso_11': 'P',
  'wiberg-de-araujo-cardoso_12': 'P',
  'wiberg-de-araujo-cardoso_13': 'P',
  'wiberg-de-araujo-cardoso_14': 'P',
  'wiberg-de-araujo-cardoso_18': 'P',
  'wiberg-de-araujo-cardoso_19': 'P',
  'wiberg-de-araujo-cardoso_20': 'P',
  'wiberg-de-araujo-cardoso_21': 'P',
  'wiberg-de-araujo-cardoso_25': 'P',
  'wiberg-de-araujo-cardoso_26': 'P',
  'wiberg-de-araujo-cardoso_27': 'P',
  'wiberg-de-araujo-cardoso_28': 'P',
  'adailton-oliveria-souza_11': 'P',
  'adailton-oliveria-souza_12': 'P',
  'adailton-oliveria-souza_13': 'P',
  'adailton-oliveria-souza_14': 'P',
  'adailton-oliveria-souza_25': 'P',
  'adailton-oliveria-souza_26': 'P',
  'adailton-oliveria-souza_27': 'P',
  'adailton-oliveria-souza_28': 'P',
  'andre-luis-de-lima_04': 'P',
  'andre-luis-de-lima_05': 'P',
  'andre-luis-de-lima_06': 'P',
  'andre-luis-de-lima_07': 'P',
  'andre-luis-de-lima_18': 'P',
  'andre-luis-de-lima_19': 'P',
  'andre-luis-de-lima_20': 'P',
  'andre-luis-de-lima_21': 'P',
};

function normalizarAreaId(areaId) {
  const val = String(areaId || '').trim().toLowerCase();
  return val || AREA_PADRAO_ID;
}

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

function resolverCargoPadrao(role) {
  if (role === 'admin') return 'Gestor Master';
  if (role === 'gestor') return 'Gestor';
  if (role === 'visualizador') return 'Visualizador';
  return 'Analista';
}

function extrairTimestampMs(valor) {
  if (!valor) return null;
  if (typeof valor.toMillis === 'function') return valor.toMillis();
  if (typeof valor.seconds === 'number') return valor.seconds * 1000;
  if (typeof valor === 'number') return valor;
  return null;
}

function formatarErroFirestore(err, contexto) {
  if (err?.code === 'resource-exhausted') {
    return 'Cota diária gratuita do Firebase Firestore atingida. Novas gravações serão normalizadas após a renovação diária da cota.';
  }
  return `${contexto}: ${err?.message || 'Erro inesperado'}`;
}

function comTimeoutGravacao(promise, ms = WRITE_TIMEOUT_MS) {
  let timerId;
  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(
      () =>
        reject({
          code: 'resource-exhausted',
          message: 'Tempo limite excedido ao gravar no Firestore.',
        }),
      ms
    );
  });

  return Promise.race([promise, timeoutPromise]).finally(() => {
    clearTimeout(timerId);
  });
}

function criarSlugSeguro(texto) {
  return String(texto || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 70);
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
      cargo: String(parsed.cargo || 'Gestor Master').slice(0, 80),
      fotoUrl: sanitizarUrlAvatar(parsed.fotoUrl),
      role: 'admin',
      areaId: 'todas',
      savedAt: parsed.savedAt,
    };
  } catch {
    return null;
  }
}

export function useEscala(user) {
  const [offlineAdmin, setOfflineAdmin] = useState(null);

  const [areasCustomizadas, setAreasCustomizadas] = useState([]);
  const [areaAtualId, setAreaAtualId] = useState(AREA_PADRAO_ID);

  const [equipeBruta, setEquipeBruta] = useState([]);
  const [excecoesBrutas, setExcecoesBrutas] = useState({});
  const [usuariosAutorizados, setUsuariosAutorizados] = useState([]);
  const [presencaBruta, setPresencaBruta] = useState([]);
  const [usuariosOnline, setUsuariosOnline] = useState([]);
  const [erroPresenca, setErroPresenca] = useState('');

  const [bancoHorasVisivel, setBancoHorasVisivel] = useState(false);
  const [feriadosBrutos, setFeriadosBrutos] = useState([]);
  const [registrosBancoBrutos, setRegistrosBancoBrutos] = useState({});

  // Estados do módulo Plantonistas (isolados por área e carregados sob demanda)
  const [plantonistasPermissoes, setPlantonistasPermissoes] = useState({});
  const [plantonistasEquipe, setPlantonistasEquipe] = useState({
    titulo: TITULO_PLANTONISTAS_INICIAL,
    legenda: LEGENDA_PLANTONISTAS_INICIAL,
    membros: [],
  });
  const [plantonistasMeses, setPlantonistasMeses] = useState({});
  const [plantonistasCarregando, setPlantonistasCarregando] = useState(false);
  const plantonistasCacheRef = useRef({ areaId: AREA_PADRAO_ID, equipeOk: false, mesesOk: new Set() });

  const [perfilAtual, setPerfilAtual] = useState(null);
  const [loading, setLoading] = useState(true);
  const [erroAcesso, setErroAcesso] = useState('');
  const [erroFirebase, setErroFirebase] = useState('');

  const ativandoTokenRef = useRef(false);
  const backfillExecutadoRef = useRef(false);
  const vistoLocalmenteRef = useRef(new Map());
  const ultimaGravacaoPresencaRef = useRef(0);
  const perfilRef = useRef(null);

  const usuarioAtivo = user || offlineAdmin;
  const emailAtivo = usuarioAtivo?.email?.trim().toLowerCase() || '';

  const isMasterAdmin = Boolean(
    emailAtivo &&
      ADMIN_EMAILS_NORM.includes(emailAtivo) &&
      (!user || user.emailVerified !== false)
  );

  const isDelegatedGestor = Boolean(!isMasterAdmin && perfilAtual?.role === 'gestor');
  const isAdmin = Boolean(isMasterAdmin || isDelegatedGestor);

  // Permissão individual para o painel Plantonistas
  const permissaoPlantonistas = isMasterAdmin
    ? 'editar'
    : plantonistasPermissoes[emailAtivo] || 'nenhum';
  const podeAcessarPlantonistas = Boolean(
    isMasterAdmin || permissaoPlantonistas === 'visualizar' || permissaoPlantonistas === 'editar'
  );
  const podeEditarPlantonistas = Boolean(
    (isMasterAdmin || permissaoPlantonistas === 'editar') && user && navigator.onLine
  );

  const perfilEfetivo = useMemo(() => {
    if (!perfilAtual) return null;
    if (isMasterAdmin) return perfilAtual;

    const emailNorm = perfilAtual.email?.trim().toLowerCase();
    const membroEquipe = equipeBruta.find(
      (m) => m.email && m.email.trim().toLowerCase() === emailNorm
    );

    if (membroEquipe?.cargo && String(membroEquipe.cargo).trim()) {
      return {
        ...perfilAtual,
        cargo: String(membroEquipe.cargo).trim(),
      };
    }
    return perfilAtual;
  }, [perfilAtual, equipeBruta, isMasterAdmin]);

  useEffect(() => {
    perfilRef.current = perfilEfetivo;
  }, [perfilEfetivo]);

  const areas = useMemo(() => {
    const mapa = new Map();
    mapa.set(AREA_PADRAO_ID, AREA_PADRAO_NOC);
    areasCustomizadas.forEach((a) => {
      if (!a?.id) return;
      mapa.set(a.id, {
        ...a,
        turnos: Array.isArray(a.turnos) && a.turnos.length > 0 ? a.turnos : AREA_PADRAO_NOC.turnos,
      });
    });
    return Array.from(mapa.values());
  }, [areasCustomizadas]);

  const areasDisponiveisUsuario = useMemo(() => {
    if (!perfilEfetivo) return [];
    if (isMasterAdmin || perfilEfetivo.areaId === 'todas') return areas;
    const areaPermitida = normalizarAreaId(perfilEfetivo.areaId);
    return areas.filter((a) => a.id === areaPermitida);
  }, [areas, isMasterAdmin, perfilEfetivo]);

  useEffect(() => {
    if (!perfilEfetivo) return;
    if (!isMasterAdmin && perfilEfetivo.areaId && perfilEfetivo.areaId !== 'todas') {
      const permitida = normalizarAreaId(perfilEfetivo.areaId);
      if (areaAtualId !== permitida) setAreaAtualId(permitida);
      return;
    }
    if (areasDisponiveisUsuario.length > 0 && !areasDisponiveisUsuario.some((a) => a.id === areaAtualId)) {
      setAreaAtualId(areasDisponiveisUsuario[0].id);
    }
  }, [perfilEfetivo, isMasterAdmin, areasDisponiveisUsuario, areaAtualId]);

  // Limpa cache em memória dos Plantonistas ao trocar de área
  useEffect(() => {
    plantonistasCacheRef.current = { areaId: areaAtualId, equipeOk: false, mesesOk: new Set() };
    setPlantonistasEquipe({
      titulo: TITULO_PLANTONISTAS_INICIAL,
      legenda: LEGENDA_PLANTONISTAS_INICIAL,
      membros: [],
    });
    setPlantonistasMeses({});
  }, [areaAtualId]);

  const areaAtual = useMemo(
    () => areas.find((a) => a.id === areaAtualId) || AREA_PADRAO_NOC,
    [areas, areaAtualId]
  );

  useEffect(() => {
    if (user && offlineAdmin) {
      setOfflineAdmin(null);
    }
  }, [user, offlineAdmin]);

  const limparEstadoMemoria = () => {
    setPerfilAtual(null);
    perfilRef.current = null;
    setAreasCustomizadas([]);
    setAreaAtualId(AREA_PADRAO_ID);
    setEquipeBruta([]);
    setExcecoesBrutas({});
    setUsuariosAutorizados([]);
    setPresencaBruta([]);
    setUsuariosOnline([]);
    setErroPresenca('');
    vistoLocalmenteRef.current.clear();
    ultimaGravacaoPresencaRef.current = 0;
    setBancoHorasVisivel(false);
    setFeriadosBrutos([]);
    setRegistrosBancoBrutos({});
    setPlantonistasPermissoes({});
    setPlantonistasEquipe({
      titulo: TITULO_PLANTONISTAS_INICIAL,
      legenda: LEGENDA_PLANTONISTAS_INICIAL,
      membros: [],
    });
    setPlantonistasMeses({});
    plantonistasCacheRef.current = { areaId: AREA_PADRAO_ID, equipeOk: false, mesesOk: new Set() };
  };

  useEffect(() => {
    if (!isMasterAdmin || !user || !navigator.onLine || backfillExecutadoRef.current) return;
    backfillExecutadoRef.current = true;

    try {
      if (localStorage.getItem(SCHEMA_MIGRATED_KEY) === '1') return;
    } catch {
      // Continua se storage estiver indisponível
    }

    const normalizarColecoesLegadas = async () => {
      try {
        const colecoes = ['equipe', 'excecoes', 'banco_horas_feriados', 'banco_horas_registros'];
        const operacoes = [];
        const membrosPorEmail = new Map();

        for (const nomeCol of colecoes) {
          const snap = await getDocs(collection(db, nomeCol));
          snap.docs.forEach((d) => {
            const data = d.data();
            if (!data.areaId) {
              operacoes.push({
                tipo: 'update',
                ref: doc(db, nomeCol, d.id),
                dados: { areaId: AREA_PADRAO_ID },
              });
            }
            if (nomeCol === 'equipe' && data.email && data.cargo) {
              membrosPorEmail.set(String(data.email).trim().toLowerCase(), String(data.cargo).trim());
            }
          });
        }

        if (membrosPorEmail.size > 0) {
          const usersSnap = await getDocs(collection(db, 'usuarios_autorizados'));
          usersSnap.docs.forEach((d) => {
            const uData = d.data();
            const emailNorm = d.id.trim().toLowerCase();
            const cargoEquipe = membrosPorEmail.get(emailNorm);
            if (cargoEquipe && uData.cargo !== cargoEquipe) {
              operacoes.push({
                tipo: 'update',
                ref: doc(db, 'usuarios_autorizados', d.id),
                dados: { cargo: cargoEquipe },
              });
            }
          });
        }

        if (operacoes.length > 0) {
          await executarOperacoesEmLotes(operacoes);
        }

        try {
          localStorage.setItem(SCHEMA_MIGRATED_KEY, '1');
        } catch {
          // Ignora quota
        }
      } catch {
        // Tentará novamente em uma próxima sessão caso falhe
      }
    };

    normalizarColecoesLegadas();
  }, [isMasterAdmin, user]);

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
        cargo: offlineAdmin.cargo || 'Gestor Master',
        fotoUrl: sanitizarUrlAvatar(offlineAdmin.fotoUrl),
        role: 'admin',
        areaId: 'todas',
        offlineMode: true,
      });
      return;
    }

    const emailNorm = user.email.trim().toLowerCase();

    if (isMasterAdmin) {
      const perfilBase = {
        nome: user.displayName || 'Gestor NOC',
        email: emailNorm,
        cargo: 'Gestor Master',
        fotoUrl: sanitizarUrlAvatar(user.photoURL || ''),
        role: 'admin',
        areaId: 'todas',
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
            cargo: String(dados.cargo || 'Gestor Master').trim(),
            fotoUrl: sanitizarUrlAvatar(dados.fotoUrl || user.photoURL || ''),
            role: 'admin',
            areaId: 'todas',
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

        const roleNormalizado =
          dados.role === 'gestor'
            ? 'gestor'
            : dados.role === 'visualizador'
            ? 'visualizador'
            : 'analista';
        const areaUsuario = dados.areaId === 'todas' ? 'todas' : normalizarAreaId(dados.areaId);
        const cargoUsuario = String(dados.cargo || resolverCargoPadrao(roleNormalizado)).trim();

        setErroAcesso('');
        setPerfilAtual({
          nome: dados.nome || user.displayName || emailNorm.split('@')[0],
          email: emailNorm,
          cargo: cargoUsuario,
          fotoUrl: sanitizarUrlAvatar(dados.fotoUrl || user.photoURL || ''),
          role: roleNormalizado,
          areaId: areaUsuario,
        });
      },
      (err) => {
        if (ativandoTokenRef.current) return;
        if (err?.code === 'resource-exhausted') {
          setErroFirebase(formatarErroFirestore(err, 'Limite de leitura'));
          return;
        }
        limparEstadoMemoria();
        setErroAcesso('Sem permissão de acesso. Solicite liberação ao gestor.');
        signOut(auth).catch(() => {});
      }
    );

    return () => unsubUser();
  }, [user, offlineAdmin, isMasterAdmin]);

  const perfilEmailKey = perfilAtual?.email || '';
  const perfilRoleKey = perfilAtual?.role || '';
  const perfilAreaKey = perfilAtual?.areaId || '';

  useEffect(() => {
    if (!usuarioAtivo || !perfilEmailKey) return;

    const acessoGlobal = isMasterAdmin || perfilAreaKey === 'todas';
    const areaRestrita = normalizarAreaId(perfilAreaKey);

    let unsubAreas = () => {};
    if (acessoGlobal) {
      unsubAreas = onSnapshot(
        collection(db, 'areas'),
        (snap) => setAreasCustomizadas(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
        () => {}
      );
    } else if (areaRestrita !== AREA_PADRAO_ID) {
      unsubAreas = onSnapshot(
        doc(db, 'areas', areaRestrita),
        (snap) => setAreasCustomizadas(snap.exists() ? [{ id: snap.id, ...snap.data() }] : []),
        () => {}
      );
    } else {
      setAreasCustomizadas([]);
    }

    const qEquipe = acessoGlobal
      ? collection(db, 'equipe')
      : query(collection(db, 'equipe'), where('areaId', '==', areaRestrita));

    const unsubEquipe = onSnapshot(
      qEquipe,
      (snap) => {
        const lista = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter((a) => a.ativo !== false);
        setEquipeBruta(lista);
        setLoading(false);
        setErroFirebase('');
      },
      (err) => {
        setErroFirebase(formatarErroFirestore(err, 'Erro de leitura na equipe'));
        setLoading(false);
      }
    );

    const qExcecoes = acessoGlobal
      ? collection(db, 'excecoes')
      : query(collection(db, 'excecoes'), where('areaId', '==', areaRestrita));

    const unsubExcecoes = onSnapshot(
      qExcecoes,
      (snap) => {
        const mapa = {};
        snap.docs.forEach((d) => {
          mapa[d.id] = d.data();
        });
        setExcecoesBrutas(mapa);
        setErroFirebase('');
      },
      (err) => {
        setErroFirebase(formatarErroFirestore(err, 'Erro de leitura nas exceções'));
      }
    );

    // Consulta isolada por área alinhada com a regra estática de presenca_online
    const qPresenca = acessoGlobal
      ? collection(db, 'presenca_online')
      : query(collection(db, 'presenca_online'), where('areaId', 'in', [areaRestrita, 'todas']));

    let primeiraCargaPresenca = true;
    const unsubPresenca = onSnapshot(
      qPresenca,
      (snap) => {
        setErroPresenca('');
        const agora = Date.now();

        snap.docChanges().forEach((change) => {
          if (change.type === 'removed') {
            vistoLocalmenteRef.current.delete(change.doc.id);
          } else if (!primeiraCargaPresenca || !snap.metadata.fromCache) {
            vistoLocalmenteRef.current.set(change.doc.id, agora);
          }
        });
        primeiraCargaPresenca = false;

        const lista = snap.docs.map((d) => {
          const data = d.data();
          const serverMs = extrairTimestampMs(data.ultimoAcesso);
          const localSeenMs = vistoLocalmenteRef.current.get(d.id);
          const efetivoMs = Math.max(serverMs || 0, localSeenMs || 0) || agora;

          return {
            email: d.id,
            nome: data.nome || d.id,
            cargo: String(data.cargo || '').trim(),
            fotoUrl: sanitizarUrlAvatar(data.fotoUrl || ''),
            role: data.role || 'analista',
            areaId: data.areaId || AREA_PADRAO_ID,
            online: data.online !== false,
            ultimoAcessoMs: efetivoMs,
          };
        });
        setPresencaBruta(lista);
      },
      (err) => {
        setErroPresenca(formatarErroFirestore(err, 'Presença'));
      }
    );

    return () => {
      unsubAreas();
      unsubEquipe();
      unsubExcecoes();
      unsubPresenca();
    };
  }, [usuarioAtivo, perfilEmailKey, perfilAreaKey, isMasterAdmin]);

  // Config de visibilidade do Banco de Horas + Permissões individuais de Plantonistas (apenas 2 docs)
  useEffect(() => {
    if (!usuarioAtivo || !perfilEmailKey) return;

    const docConfigId = areaAtualId === AREA_PADRAO_ID ? 'banco_horas' : `banco_horas_${areaAtualId}`;
    const unsubConfigBanco = onSnapshot(
      doc(db, 'config_painel', docConfigId),
      (snap) => {
        setBancoHorasVisivel(snap.exists() ? Boolean(snap.data().visivelEquipe) : false);
      },
      () => {
        setBancoHorasVisivel(false);
      }
    );

    const unsubConfigPlantonistas = onSnapshot(
      doc(db, 'config_painel', `plantonistas_${areaAtualId}`),
      (snap) => {
        if (!snap.exists()) {
          setPlantonistasPermissoes({});
          return;
        }
        const rawPerms = snap.data()?.permissoes;
        setPlantonistasPermissoes(
          rawPerms && typeof rawPerms === 'object' && !Array.isArray(rawPerms) ? rawPerms : {}
        );
      },
      () => {
        setPlantonistasPermissoes({});
      }
    );

    return () => {
      unsubConfigBanco();
      unsubConfigPlantonistas();
    };
  }, [usuarioAtivo, perfilEmailKey, areaAtualId]);

  useEffect(() => {
    if (!usuarioAtivo || !perfilEmailKey) return;

    if (!isAdmin && !bancoHorasVisivel) {
      setFeriadosBrutos([]);
      setRegistrosBancoBrutos({});
      return;
    }

    const acessoGlobal = isMasterAdmin || (isAdmin && perfilAreaKey === 'todas');
    const areaConsulta = isAdmin ? normalizarAreaId(perfilAreaKey) : areaAtualId;

    const qFeriados = acessoGlobal
      ? collection(db, 'banco_horas_feriados')
      : query(collection(db, 'banco_horas_feriados'), where('areaId', '==', areaConsulta));

    const unsubFeriados = onSnapshot(
      qFeriados,
      (snap) => {
        setFeriadosBrutos(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      },
      () => {
        setFeriadosBrutos([]);
      }
    );

    const qRegistros = acessoGlobal
      ? collection(db, 'banco_horas_registros')
      : query(collection(db, 'banco_horas_registros'), where('areaId', '==', areaConsulta));

    const unsubRegistros = onSnapshot(
      qRegistros,
      (snap) => {
        const mapa = {};
        snap.docs.forEach((d) => {
          mapa[d.id] = { id: d.id, ...d.data() };
        });
        setRegistrosBancoBrutos(mapa);
      },
      () => {
        setRegistrosBancoBrutos({});
      }
    );

    return () => {
      unsubFeriados();
      unsubRegistros();
    };
  }, [usuarioAtivo, perfilEmailKey, perfilRoleKey, perfilAreaKey, isAdmin, isMasterAdmin, bancoHorasVisivel, areaAtualId]);

  const equipe = useMemo(
    () =>
      equipeBruta
        .filter((a) => normalizarAreaId(a.areaId) === areaAtualId)
        .sort(
          (a, b) =>
            (Number(a.ordem) || 999) - (Number(b.ordem) || 999) ||
            String(a.nome || '').localeCompare(String(b.nome || ''))
        ),
    [equipeBruta, areaAtualId]
  );

  const excecoesMap = useMemo(() => {
    const mapa = {};
    Object.entries(excecoesBrutas).forEach(([chave, val]) => {
      if (normalizarAreaId(val?.areaId) === areaAtualId) {
        mapa[chave] = val;
      }
    });
    return mapa;
  }, [excecoesBrutas, areaAtualId]);

  const feriadosBanco = useMemo(
    () =>
      feriadosBrutos
        .filter((f) => normalizarAreaId(f.areaId) === areaAtualId)
        .sort((a, b) => String(a.data || '').localeCompare(String(b.data || ''))),
    [feriadosBrutos, areaAtualId]
  );

  const registrosBancoHoras = useMemo(() => {
    const mapa = {};
    Object.entries(registrosBancoBrutos).forEach(([chave, val]) => {
      if (normalizarAreaId(val?.areaId) === areaAtualId) {
        const chaveNormalizada =
          val.analistaId && val.ano ? `${val.analistaId}_${val.ano}` : chave;
        mapa[chaveNormalizada] = val;
      }
    });
    return mapa;
  }, [registrosBancoBrutos, areaAtualId]);

  // Heartbeat de presença otimizado para 24x7 (envia apenas com aba ativa e respeita throttle)
  useEffect(() => {
    if (!user || !perfilEmailKey) return;

    const emailNorm = user.email.trim().toLowerCase();
    const refPresenca = doc(db, 'presenca_online', emailNorm);

    const registrarPresenca = (forcar = false) => {
      if (!navigator.onLine || !auth.currentUser) return;
      const agora = Date.now();
      if (!forcar && agora - ultimaGravacaoPresencaRef.current < PRESENCE_THROTTLE_MS) {
        return;
      }
      ultimaGravacaoPresencaRef.current = agora;

      const atual = perfilRef.current || {};
      const roleAtual = isMasterAdmin ? 'admin' : atual.role || 'analista';
      const nomeSeguro = String(atual.nome || emailNorm).trim().slice(0, 80) || emailNorm;
      const areaSegura = isMasterAdmin
        ? normalizarAreaId(areaAtualId)
        : atual.areaId === 'todas'
        ? 'todas'
        : normalizarAreaId(atual.areaId);

      setDoc(refPresenca, {
        email: emailNorm,
        nome: nomeSeguro,
        cargo: String(atual.cargo || resolverCargoPadrao(roleAtual)).trim().slice(0, 80),
        fotoUrl: sanitizarUrlAvatar(atual.fotoUrl || ''),
        role: roleAtual,
        areaId: areaSegura,
        online: true,
        ultimoAcesso: serverTimestamp(),
      }).catch((err) => {
        setErroPresenca(formatarErroFirestore(err, 'Presença'));
      });
    };

    registrarPresenca(true);
    const intervalo = setInterval(() => {
      if (document.visibilityState === 'visible') {
        registrarPresenca(true);
      }
    }, PRESENCE_HEARTBEAT_MS);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        registrarPresenca(false);
      }
    };

    const handleFocus = () => {
      registrarPresenca(false);
    };

    const handleBeforeUnload = () => {
      deleteDoc(refPresenca).catch(() => {});
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      clearInterval(intervalo);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [user, perfilEmailKey, isMasterAdmin, areaAtualId]);

  // Filtra usuários com sessão ativa recente e isola por área
  useEffect(() => {
    const atualizarAtivos = () => {
      const agora = Date.now();
      const ativos = presencaBruta.filter((u) => {
        if (!u.online || agora - u.ultimoAcessoMs > PRESENCE_TIMEOUT_MS) return false;
        if (isMasterAdmin || perfilAreaKey === 'todas') return true;
        return u.areaId === 'todas' || normalizarAreaId(u.areaId) === areaAtualId;
      });
      setUsuariosOnline(ativos);
    };

    atualizarAtivos();
    const timer = setInterval(atualizarAtivos, 20000);
    return () => clearInterval(timer);
  }, [presencaBruta, isMasterAdmin, perfilAreaKey, areaAtualId]);

  const exigirGestorOnline = () => {
    if (!user || !isAdmin || !navigator.onLine) {
      throw new Error('Operação não autorizada: requer sessão online de gestão.');
    }
  };

  const exigirMasterOnline = () => {
    if (!user || !isMasterAdmin || !navigator.onLine) {
      throw new Error('Operação restrita exclusivamente ao Administrador Master.');
    }
  };

  const exigirEditorPlantonistasOnline = () => {
    if (!user || !navigator.onLine || !(isMasterAdmin || permissaoPlantonistas === 'editar')) {
      throw new Error('Operação não autorizada: requer permissão de Gestão/Edição em Plantonistas.');
    }
  };

  const executarComTratamento = async (acao, timeoutMs = WRITE_TIMEOUT_MS) => {
    try {
      setErroFirebase('');
      await comTimeoutGravacao(acao(), timeoutMs);
    } catch (err) {
      console.error(err);
      const msg = formatarErroFirestore(err, 'Operação bloqueada');
      setErroFirebase(msg);
      throw new Error(msg);
    }
  };

  // --- OPERAÇÕES DO MÓDULO PLANTONISTAS ---

  const carregarDadosPlantonistas = useCallback(
    async (anoMes, forcar = false) => {
      if (!usuarioAtivo || !podeAcessarPlantonistas || !ANO_MES_REGEX.test(String(anoMes || ''))) {
        return;
      }

      const cache = plantonistasCacheRef.current;
      const precisaEquipe = forcar || cache.areaId !== areaAtualId || !cache.equipeOk;
      const precisaMes = forcar || cache.areaId !== areaAtualId || !cache.mesesOk.has(anoMes);

      if (!precisaEquipe && !precisaMes) return;

      setPlantonistasCarregando(true);
      try {
        const promessas = [];

        if (precisaEquipe) {
          promessas.push(
            getDoc(doc(db, 'plantonistas_equipe', areaAtualId)).then((snap) => {
              if (snap.exists()) {
                const d = snap.data();
                setPlantonistasEquipe({
                  titulo: String(d.titulo || TITULO_PLANTONISTAS_INICIAL).slice(0, 100),
                  legenda: String(d.legenda || LEGENDA_PLANTONISTAS_INICIAL).slice(0, 200),
                  membros: Array.isArray(d.membros) ? d.membros : [],
                });
              } else {
                setPlantonistasEquipe({
                  titulo: TITULO_PLANTONISTAS_INICIAL,
                  legenda: LEGENDA_PLANTONISTAS_INICIAL,
                  membros: [],
                });
              }
              plantonistasCacheRef.current.areaId = areaAtualId;
              plantonistasCacheRef.current.equipeOk = true;
            })
          );
        }

        if (precisaMes) {
          promessas.push(
            getDoc(doc(db, 'plantonistas_escala', areaAtualId, 'meses', anoMes)).then((snap) => {
              const plantoes = snap.exists() && snap.data()?.plantoes ? snap.data().plantoes : {};
              setPlantonistasMeses((prev) => ({ ...prev, [anoMes]: plantoes }));
              plantonistasCacheRef.current.areaId = areaAtualId;
              plantonistasCacheRef.current.mesesOk.add(anoMes);
            })
          );
        }

        await Promise.all(promessas);
      } catch (err) {
        setErroFirebase(formatarErroFirestore(err, 'Falha ao carregar Plantonistas'));
      } finally {
        setPlantonistasCarregando(false);
      }
    },
    [usuarioAtivo, podeAcessarPlantonistas, areaAtualId]
  );

  const salvarPermissoesPlantonistas = (mapaPermissoes) =>
    executarComTratamento(async () => {
      exigirMasterOnline();
      const limpo = {};

      if (mapaPermissoes && typeof mapaPermissoes === 'object') {
        Object.entries(mapaPermissoes).forEach(([emailRaw, nivel]) => {
          const emailNorm = String(emailRaw || '').trim().toLowerCase();
          if (
            validarEmailFormato(emailNorm) &&
            !ADMIN_EMAILS_NORM.includes(emailNorm) &&
            (nivel === 'visualizar' || nivel === 'editar')
          ) {
            limpo[emailNorm] = nivel;
          }
        });
      }

      await setDoc(doc(db, 'config_painel', `plantonistas_${areaAtualId}`), {
        areaId: areaAtualId,
        permissoes: limpo,
        atualizadoPor: user.email,
        atualizadoEm: serverTimestamp(),
      });
    });

  const salvarConfigEquipePlantonistas = ({ titulo, legenda, membros }) =>
    executarComTratamento(async () => {
      exigirEditorPlantonistasOnline();

      const tituloLimpo = String(titulo || TITULO_PLANTONISTAS_INICIAL).trim().slice(0, 100);
      const legendaLimpa = String(legenda || LEGENDA_PLANTONISTAS_INICIAL).trim().slice(0, 200);
      const idsVistos = new Set();
      const membrosLimpos = [];

      if (Array.isArray(membros)) {
        membros.slice(0, 100).forEach((m) => {
          const nome = String(m?.nome || '').trim().slice(0, 80);
          if (!nome) return;
          const cargo = String(m?.cargo || 'Geral').trim().slice(0, 60);
          let id = m?.id && SAFE_ID_REGEX.test(m.id) ? String(m.id).toLowerCase() : criarSlugSeguro(nome);
          if (!id || !SAFE_ID_REGEX.test(id)) id = `plantonista-${membrosLimpos.length + 1}`;
          if (idsVistos.has(id)) return;
          idsVistos.add(id);
          membrosLimpos.push({ id, nome, cargo });
        });
      }

      await setDoc(doc(db, 'plantonistas_equipe', areaAtualId), {
        areaId: areaAtualId,
        titulo: tituloLimpo,
        legenda: legendaLimpa,
        membros: membrosLimpos,
        atualizadoPor: user.email,
        atualizadoEm: serverTimestamp(),
      });

      setPlantonistasEquipe({
        titulo: tituloLimpo,
        legenda: legendaLimpa,
        membros: membrosLimpos,
      });
      plantonistasCacheRef.current.equipeOk = true;
    });

  const salvarEscalaPlantonistasMes = (anoMes, novoMapaPlantoes) =>
    executarComTratamento(async () => {
      exigirEditorPlantonistasOnline();
      if (!ANO_MES_REGEX.test(String(anoMes || ''))) {
        throw new Error('Competência (Ano/Mês) inválida.');
      }

      const limpo = {};
      if (novoMapaPlantoes && typeof novoMapaPlantoes === 'object') {
        Object.entries(novoMapaPlantoes).forEach(([chave, val]) => {
          if (/^[a-z0-9-]+_\d{2}$/i.test(chave) && val) {
            limpo[chave] = typeof val === 'string' ? val.slice(0, 10) : 'P';
          }
        });
      }

      if (Object.keys(limpo).length > MAX_PLANTAO_ENTRADAS) {
        throw new Error(`Limite máximo de ${MAX_PLANTAO_ENTRADAS} marcações mensais excedido.`);
      }

      await setDoc(doc(db, 'plantonistas_escala', areaAtualId, 'meses', anoMes), {
        areaId: areaAtualId,
        anoMes,
        plantoes: limpo,
        atualizadoPor: user.email,
        atualizadoEm: serverTimestamp(),
      });

      setPlantonistasMeses((prev) => ({ ...prev, [anoMes]: limpo }));
      plantonistasCacheRef.current.mesesOk.add(anoMes);
    });

  const importarPlantonistasPadrao = (anoMes) =>
    executarComTratamento(async () => {
      exigirEditorPlantonistasOnline();
      const targetMes = ANO_MES_REGEX.test(String(anoMes || '')) ? anoMes : '2026-12';

      const operacoes = [
        {
          tipo: 'set',
          ref: doc(db, 'plantonistas_equipe', areaAtualId),
          dados: {
            areaId: areaAtualId,
            titulo: PLANTONISTAS_EQUIPE_PADRAO.titulo,
            legenda: PLANTONISTAS_EQUIPE_PADRAO.legenda,
            membros: PLANTONISTAS_EQUIPE_PADRAO.membros,
            atualizadoPor: user.email,
            atualizadoEm: serverTimestamp(),
          },
        },
      ];

      if (targetMes === '2026-12') {
        operacoes.push({
          tipo: 'set',
          ref: doc(db, 'plantonistas_escala', areaAtualId, 'meses', '2026-12'),
          dados: {
            areaId: areaAtualId,
            anoMes: '2026-12',
            plantoes: PLANTONISTAS_PLANTOES_DEZ_2026,
            atualizadoPor: user.email,
            atualizadoEm: serverTimestamp(),
          },
        });
      }

      await executarOperacoesEmLotes(operacoes);

      setPlantonistasEquipe({
        titulo: PLANTONISTAS_EQUIPE_PADRAO.titulo,
        legenda: PLANTONISTAS_EQUIPE_PADRAO.legenda,
        membros: PLANTONISTAS_EQUIPE_PADRAO.membros,
      });
      plantonistasCacheRef.current.equipeOk = true;

      if (targetMes === '2026-12') {
        setPlantonistasMeses((prev) => ({
          ...prev,
          '2026-12': { ...PLANTONISTAS_PLANTOES_DEZ_2026 },
        }));
        plantonistasCacheRef.current.mesesOk.add('2026-12');
      }
    });

  // --- SESSÃO E AUTENTICAÇÃO ---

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
    const emailAtual = (auth.currentUser?.email || user?.email || offlineAdmin?.email || '')
      .trim()
      .toLowerCase();

    if (emailAtual && auth.currentUser && navigator.onLine) {
      await Promise.race([
        deleteDoc(doc(db, 'presenca_online', emailAtual)).catch(() => {}),
        new Promise((resolve) => setTimeout(resolve, 600)),
      ]);
    }

    setOfflineAdmin(null);
    limparEstadoMemoria();

    try {
      localStorage.removeItem(OFFLINE_ADMIN_STORAGE_KEY);
    } catch {
      // Ignora erro de acesso ao storage
    }

    try {
      await signOut(auth);
    } catch (err) {
      console.warn('Aviso no signOut:', err);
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
      throw new Error('Use o login corporativo Google para a conta master.');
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

      await comTimeoutGravacao(
        updateDoc(ref, {
          uid: cred.user.uid,
          tokenUsado: true,
          ativadoEm: serverTimestamp(),
        })
      );

      if (dados.nome) {
        await updateProfile(cred.user, { displayName: dados.nome });
      }

      const roleNormalizado =
        dados.role === 'gestor'
          ? 'gestor'
          : dados.role === 'visualizador'
          ? 'visualizador'
          : 'analista';
      const areaUsuario = dados.areaId === 'todas' ? 'todas' : normalizarAreaId(dados.areaId);
      const cargoUsuario = String(dados.cargo || resolverCargoPadrao(roleNormalizado)).trim();

      setPerfilAtual({
        nome: dados.nome || email.split('@')[0],
        email,
        cargo: cargoUsuario,
        fotoUrl: sanitizarUrlAvatar(dados.fotoUrl || ''),
        role: roleNormalizado,
        areaId: areaUsuario,
      });
    } catch (err) {
      if (auth.currentUser) await signOut(auth);
      throw err?.message ? new Error(formatarErroFirestore(err, 'Falha na ativação')) : err;
    } finally {
      ativandoTokenRef.current = false;
    }
  };

  const aprovarAcessoManual = (email) =>
    executarComTratamento(async () => {
      exigirMasterOnline();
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

    try {
      if (isMasterAdmin) {
        await comTimeoutGravacao(
          setDoc(
            doc(db, 'usuarios_autorizados', emailNorm),
            {
              email: emailNorm,
              nome: perfilEfetivo?.nome || user.displayName || emailNorm,
              cargo: perfilEfetivo?.cargo || 'Gestor Master',
              fotoUrl: fotoLimpa,
              role: 'admin',
              areaId: 'todas',
              bloqueado: false,
              tokenUsado: true,
            },
            { merge: true }
          )
        );
      } else {
        await comTimeoutGravacao(
          updateDoc(doc(db, 'usuarios_autorizados', emailNorm), {
            fotoUrl: fotoLimpa,
            atualizadoEm: serverTimestamp(),
          })
        );
      }
    } catch (err) {
      throw new Error(formatarErroFirestore(err, 'Falha ao atualizar foto'));
    }
  };

  // --- GESTÃO DE ÁREAS (EXCLUSIVO MASTER) ---

  const salvarArea = (dadosArea) =>
    executarComTratamento(async () => {
      exigirMasterOnline();
      const nomeLimpo = String(dadosArea.nome || '').trim().slice(0, 60);
      if (!nomeLimpo) throw new Error('O nome da área é obrigatório.');

      const id =
        dadosArea.id && SAFE_ID_REGEX.test(dadosArea.id)
          ? dadosArea.id
          : criarSlugSeguro(nomeLimpo);

      if (!SAFE_ID_REGEX.test(id)) throw new Error('Identificador de área inválido.');

      const turnosLimpos = Array.isArray(dadosArea.turnos) && dadosArea.turnos.length > 0
        ? dadosArea.turnos.slice(0, 10).map((t, idx) => {
            const label = String(t.label || `Turno ${idx + 1}`).trim().slice(0, 40);
            const horario = String(t.horario || '08:00 às 17:00').trim().slice(0, 30);
            const tId =
              t.id && SAFE_ID_REGEX.test(t.id)
                ? t.id
                : `${criarSlugSeguro(label)}-${idx + 1}`;
            return {
              id: tId,
              label,
              header: `${label.toUpperCase()} (${horario.toUpperCase()})`,
              horario,
              corHeader: String(t.corHeader || 'bg-[#0d2847] text-cyan-200 border-cyan-700/50'),
              minNormal: Math.min(20, Math.max(1, Math.round(Number(t.minNormal) || 1))),
              minAtencao: Math.min(20, Math.max(0, Math.round(Number(t.minAtencao) ?? 1))),
              operacional24x7: t.operacional24x7 !== false,
            };
          })
        : AREA_PADRAO_NOC.turnos;

      await setDoc(
        doc(db, 'areas', id),
        {
          nome: nomeLimpo,
          subtitulo: String(dadosArea.subtitulo || 'Gestão de Escala & Cobertura').trim().slice(0, 80),
          turnos: turnosLimpos,
          padrao: id === AREA_PADRAO_ID,
          atualizadoPor: user.email,
          atualizadoEm: serverTimestamp(),
        },
        { merge: true }
      );

      setAreaAtualId(id);
    });

  const removerArea = (areaId) =>
    executarComTratamento(async () => {
      exigirMasterOnline();
      if (areaId === AREA_PADRAO_ID) {
        throw new Error('A área principal NOC 24×7 não pode ser excluída.');
      }
      await deleteDoc(doc(db, 'areas', areaId));
      if (areaAtualId === areaId) {
        setAreaAtualId(AREA_PADRAO_ID);
      }
    });

  // --- PERFIS DE ACESSO, EDIÇÃO & PROMOÇÃO VISUALIZADOR <-> GESTÃO ---

  const salvarPerfilVisualizador = (dados) =>
    executarComTratamento(async () => {
      exigirMasterOnline();
      const nomeLimpo = String(dados.nome || '').trim().slice(0, 80);
      const emailNorm = String(dados.email || '').trim().toLowerCase().slice(0, 120);
      const emailOriginal = String(dados.emailOriginal || '').trim().toLowerCase();

      if (!nomeLimpo) throw new Error('Informe o nome do perfil.');
      if (!emailNorm || !validarEmailFormato(emailNorm)) {
        throw new Error('Informe um e-mail válido para gerar o Token de acesso.');
      }
      if (ADMIN_EMAILS_NORM.includes(emailNorm)) {
        throw new Error('Este e-mail já pertence a um administrador master.');
      }

      const roleEscolhido = dados.role === 'gestor' ? 'gestor' : 'visualizador';
      const areaDestino = dados.areaId === 'todas' ? 'todas' : normalizarAreaId(dados.areaId || areaAtualId);
      const cargoLimpo = String(
        dados.cargo || (roleEscolhido === 'gestor' ? 'Gestor' : 'Observador')
      )
        .trim()
        .slice(0, 80);

      if (emailOriginal && emailOriginal !== emailNorm) {
        if (usuariosAutorizados.some((u) => (u.email || u.id) === emailNorm)) {
          throw new Error('Já existe outro perfil cadastrado com este novo e-mail.');
        }
        const operacoes = [
          { tipo: 'delete', ref: doc(db, 'usuarios_autorizados', emailOriginal) },
          { tipo: 'delete', ref: doc(db, 'presenca_online', emailOriginal) },
          {
            tipo: 'set',
            ref: doc(db, 'usuarios_autorizados', emailNorm),
            dados: {
              email: emailNorm,
              nome: nomeLimpo,
              cargo: cargoLimpo,
              fotoUrl: sanitizarUrlAvatar(dados.fotoUrl || ''),
              role: roleEscolhido,
              areaId: areaDestino,
              bloqueado: false,
              token: gerarTokenAcesso(),
              tokenUsado: false,
              atualizadoEm: serverTimestamp(),
            },
          },
        ];
        await executarOperacoesEmLotes(operacoes);
        return;
      }

      const existente = usuariosAutorizados.find((u) => (u.email || u.id) === emailNorm);

      await setDoc(
        doc(db, 'usuarios_autorizados', emailNorm),
        {
          email: emailNorm,
          nome: nomeLimpo,
          cargo: cargoLimpo,
          fotoUrl: sanitizarUrlAvatar(dados.fotoUrl || existente?.fotoUrl || ''),
          role: roleEscolhido,
          areaId: areaDestino,
          bloqueado: existente?.bloqueado ?? false,
          token: existente?.token || gerarTokenAcesso(),
          tokenUsado: existente?.tokenUsado ?? false,
          atualizadoEm: serverTimestamp(),
        },
        { merge: true }
      );
    });

  const alterarRolePerfil = (email, novoRole) =>
    executarComTratamento(async () => {
      exigirMasterOnline();
      const emailNorm = String(email || '').trim().toLowerCase();
      if (!emailNorm || ADMIN_EMAILS_NORM.includes(emailNorm)) {
        throw new Error('Não é possível alterar o cargo de uma conta Master.');
      }
      if (!['visualizador', 'gestor', 'analista'].includes(novoRole)) {
        throw new Error('Nível de permissão inválido.');
      }
      await updateDoc(doc(db, 'usuarios_autorizados', emailNorm), {
        role: novoRole,
        atualizadoEm: serverTimestamp(),
      });
    });

  const removerPerfilAcesso = (email) =>
    executarComTratamento(async () => {
      exigirMasterOnline();
      const emailNorm = String(email || '').trim().toLowerCase();
      if (!emailNorm || ADMIN_EMAILS_NORM.includes(emailNorm)) return;
      const operacoes = [
        { tipo: 'delete', ref: doc(db, 'usuarios_autorizados', emailNorm) },
        { tipo: 'delete', ref: doc(db, 'presenca_online', emailNorm) },
      ];
      await executarOperacoesEmLotes(operacoes);
    });

  // --- OPERAÇÕES DO BANCO DE HORAS ---

  const alternarVisibilidadeBancoHoras = (visivel) =>
    executarComTratamento(async () => {
      exigirGestorOnline();
      const docConfigId = areaAtualId === AREA_PADRAO_ID ? 'banco_horas' : `banco_horas_${areaAtualId}`;
      await setDoc(doc(db, 'config_painel', docConfigId), {
        areaId: areaAtualId,
        visivelEquipe: Boolean(visivel),
        atualizadoPor: user.email,
        atualizadoEm: serverTimestamp(),
      });
    });

  const salvarFeriadoBanco = (feriado) =>
    executarComTratamento(async () => {
      exigirGestorOnline();
      const data = String(feriado.data || '').trim();
      if (!validarDataISO(data)) throw new Error('Data do feriado inválida.');
      const ano = Number(data.slice(0, 4));
      const baseId = feriado.id && SAFE_ID_REGEX.test(feriado.id) ? feriado.id : `fer-${data}`;
      const docId = areaAtualId === AREA_PADRAO_ID ? baseId : `${areaAtualId}_${baseId}`;

      await setDoc(doc(db, 'banco_horas_feriados', docId), {
        areaId: areaAtualId,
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

      const docId =
        areaAtualId === AREA_PADRAO_ID
          ? `${analistaId}_${anoNum}`
          : `${areaAtualId}_${analistaId}_${anoNum}`;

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
            areaId: areaAtualId,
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

      if (Array.isArray(datasParaSincronizarEscala)) {
        datasParaSincronizarEscala.forEach((dataISO) => {
          if (validarDataISO(dataISO)) {
            operacoes.push({
              tipo: 'set',
              ref: doc(db, 'excecoes', `${analistaId}_${dataISO}`),
              dados: {
                areaId: areaAtualId,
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
          const docId = areaAtualId === AREA_PADRAO_ID ? f.id : `${areaAtualId}_${f.id}`;
          operacoes.push({
            tipo: 'set',
            ref: doc(db, 'banco_horas_feriados', docId),
            dados: {
              areaId: areaAtualId,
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
          const docId =
            areaAtualId === AREA_PADRAO_ID
              ? `${reg.analistaId}_2026`
              : `${areaAtualId}_${reg.analistaId}_2026`;
          operacoes.push({
            tipo: 'set',
            ref: doc(db, 'banco_horas_registros', docId),
            dados: {
              ...reg,
              areaId: areaAtualId,
              ano: 2026,
              atualizadoPor: user.email,
              atualizadoEm: serverTimestamp(),
            },
          });
        }
      });

      await executarOperacoesEmLotes(operacoes);
    }, BATCH_WRITE_TIMEOUT_MS);

  // --- OPERAÇÕES DA ESCALA PRINCIPAL ---

  const salvarExcecao = (analistaId, data, status, obs = '') =>
    executarComTratamento(async () => {
      exigirGestorOnline();
      if (!SAFE_ID_REGEX.test(String(analistaId || ''))) throw new Error('Colaborador inválido.');
      if (!equipe.some((m) => m.id === analistaId)) {
        throw new Error('Colaborador não pertence à área selecionada.');
      }
      if (!validarDataISO(data)) throw new Error('Data inválida.');
      if (!STATUS_VALIDOS.has(status)) throw new Error('Status inválido.');

      await setDoc(doc(db, 'excecoes', `${analistaId}_${data}`), {
        areaId: areaAtualId,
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
      if (!equipe.some((m) => m.id === analistaId)) {
        throw new Error('Colaborador não pertence à área selecionada.');
      }
      await deleteDoc(doc(db, 'excecoes', `${analistaId}_${data}`));
    });

  const aplicarSequencia4x2APartirDe = (analistaId, dataInicioISO, limparOverridesFuturos = true) =>
    executarComTratamento(async () => {
      exigirGestorOnline();
      if (!SAFE_ID_REGEX.test(String(analistaId || ''))) throw new Error('Colaborador inválido.');
      if (!validarDataISO(dataInicioISO)) throw new Error('Data de início inválida.');

      const membro = equipe.find((m) => m.id === analistaId);
      if (!membro) throw new Error('Colaborador não pertence à área selecionada.');
      const escalaAtual = ESCALAS_VALIDAS.has(membro.escala) ? membro.escala : '4x2';

      const operacoes = [
        {
          tipo: 'update',
          ref: doc(db, 'equipe', analistaId),
          dados: { escala: escalaAtual, dataBase: dataInicioISO },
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
      if (!equipe.some((m) => m.id === analistaId)) {
        throw new Error('Colaborador não pertence à área selecionada.');
      }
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
            areaId: areaAtualId,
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
    }, BATCH_WRITE_TIMEOUT_MS);

  const salvarMembroEquipe = (membro) =>
    executarComTratamento(async () => {
      exigirGestorOnline();
      const nomeLimpo = String(membro.nome || '').trim().slice(0, 80);
      if (!nomeLimpo) throw new Error('O nome do colaborador é obrigatório.');

      const baseSlug = criarSlugSeguro(nomeLimpo);
      let id = membro.id;

      if (!id) {
        const candidato =
          areaAtualId === AREA_PADRAO_ID ? baseSlug : `${areaAtualId}-${baseSlug}`;
        if (!candidato || !SAFE_ID_REGEX.test(candidato)) {
          throw new Error('Identificador de colaborador inválido.');
        }
        id = candidato;
        let contador = 2;
        while (equipeBruta.some((m) => m.id === id)) {
          id = `${candidato.slice(0, 66)}-${contador}`;
          contador += 1;
        }
      } else if (!SAFE_ID_REGEX.test(id)) {
        throw new Error('Identificador de colaborador inválido.');
      }

      const emailNorm = String(membro.email || '').trim().toLowerCase().slice(0, 120);
      if (emailNorm && !validarEmailFormato(emailNorm)) {
        throw new Error('Formato de e-mail inválido.');
      }

      const anterior = equipe.find((m) => m.id === id);
      const emailAnterior = String(anterior?.email || '').trim().toLowerCase();
      const emailParaSync = isMasterAdmin ? emailNorm : emailAnterior;

      if (isMasterAdmin && emailParaSync && !ADMIN_EMAILS_NORM.includes(emailParaSync)) {
        const existenteCheck = usuariosAutorizados.find((u) => (u.email || u.id) === emailParaSync);
        if (existenteCheck) {
          if (
            existenteCheck.role === 'visualizador' ||
            (existenteCheck.role === 'gestor' && !existenteCheck.analistaId)
          ) {
            throw new Error(
              'Este e-mail já está cadastrado em "Perfis Visualização & Gestão". Remova-o de lá antes de vinculá-lo à grade.'
            );
          }
          if (
            existenteCheck.areaId &&
            existenteCheck.areaId !== 'todas' &&
            normalizarAreaId(existenteCheck.areaId) !== areaAtualId &&
            existenteCheck.analistaId !== id
          ) {
            throw new Error(
              `Este e-mail já está vinculado à área "${existenteCheck.areaId}". Use outro e-mail para manter o isolamento por área.`
            );
          }
        }
      }

      const turnosValidosArea = new Set((areaAtual.turnos || []).map((t) => t.id));
      const primeiroTurnoId = areaAtual.turnos?.[0]?.id || 'manha';
      const fotoLimpa = sanitizarUrlAvatar(membro.fotoUrl);
      const turnoValido = turnosValidosArea.has(membro.turno) ? membro.turno : primeiroTurnoId;
      const escalaValida = ESCALAS_VALIDAS.has(membro.escala) ? membro.escala : '4x2';
      const dataBaseValida = validarDataISO(membro.dataBase) ? membro.dataBase : '2026-12-01';
      const cargoLimpo = String(membro.cargo || 'Analista').trim().slice(0, 80);

      const operacoes = [];

      if (
        isMasterAdmin &&
        emailAnterior &&
        emailAnterior !== emailNorm &&
        !ADMIN_EMAILS_NORM.includes(emailAnterior)
      ) {
        operacoes.push({
          tipo: 'delete',
          ref: doc(db, 'usuarios_autorizados', emailAnterior),
        });
        operacoes.push({
          tipo: 'delete',
          ref: doc(db, 'presenca_online', emailAnterior),
        });
      }

      operacoes.push({
        tipo: 'set',
        ref: doc(db, 'equipe', id),
        dados: {
          areaId: areaAtualId,
          nome: nomeLimpo,
          email: isMasterAdmin ? emailNorm : emailAnterior,
          fotoUrl: fotoLimpa,
          cargo: cargoLimpo,
          turno: turnoValido,
          escala: escalaValida,
          ordem: Math.min(200, Math.max(1, Math.round(Number(membro.ordem) || 1))),
          dataBase: dataBaseValida,
          ativo: true,
        },
      });

      if (isMasterAdmin && emailParaSync && !ADMIN_EMAILS_NORM.includes(emailParaSync)) {
        const existente = usuariosAutorizados.find((u) => (u.email || u.id) === emailParaSync);
        operacoes.push({
          tipo: 'set',
          ref: doc(db, 'usuarios_autorizados', emailParaSync),
          dados: {
            email: emailParaSync,
            nome: nomeLimpo,
            cargo: cargoLimpo,
            fotoUrl: fotoLimpa || existente?.fotoUrl || '',
            analistaId: id,
            areaId: areaAtualId,
            role: existente?.role === 'gestor' ? 'gestor' : 'analista',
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
      exigirMasterOnline();
      const emailNorm = String(email || '').trim().toLowerCase();
      if (ADMIN_EMAILS_NORM.includes(emailNorm)) {
        throw new Error('Não é permitido bloquear uma conta Master.');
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
      exigirMasterOnline();
      const emailNorm = String(email || '').trim().toLowerCase();
      if (ADMIN_EMAILS_NORM.includes(emailNorm)) {
        throw new Error('Contas Master autenticam via Google.');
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
      if (isMasterAdmin && emailNorm && !ADMIN_EMAILS_NORM.includes(emailNorm)) {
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
      if (areaAtualId !== AREA_PADRAO_ID) {
        throw new Error('A importação da equipe padrão (14) está disponível apenas para a área NOC 24×7.');
      }
      const operacoes = EQUIPE_INICIAL.map((membro) => {
        const { id, ...dados } = membro;
        return {
          tipo: 'set',
          ref: doc(db, 'equipe', id),
          dados: { ...dados, areaId: AREA_PADRAO_ID },
        };
      });
      await executarOperacoesEmLotes(operacoes);
    });

  const restaurarBackupJSON = (dados) =>
    executarComTratamento(async () => {
      exigirGestorOnline();
      const operacoes = [];
      const mapaIdsEscopados = new Map();
      const turnosValidosArea = new Set((areaAtual.turnos || []).map((t) => t.id));
      const primeiroTurnoId = areaAtual.turnos?.[0]?.id || 'manha';

      if (Array.isArray(dados.equipe)) {
        dados.equipe.forEach((m) => {
          const { id, ...resto } = m;
          const nomeLimpo = String(resto.nome || '').trim().slice(0, 80);
          if (!id || !SAFE_ID_REGEX.test(id) || !nomeLimpo) return;

          const idEscopado =
            areaAtualId === AREA_PADRAO_ID || id.startsWith(`${areaAtualId}-`)
              ? id
              : `${areaAtualId}-${id}`;
          mapaIdsEscopados.set(id, idEscopado);

          operacoes.push({
            tipo: 'set',
            ref: doc(db, 'equipe', idEscopado),
            dados: {
              areaId: areaAtualId,
              nome: nomeLimpo,
              email: String(resto.email || '').trim().toLowerCase().slice(0, 120),
              fotoUrl: sanitizarUrlAvatar(resto.fotoUrl),
              cargo: String(resto.cargo || 'Analista').trim().slice(0, 80),
              turno: turnosValidosArea.has(resto.turno) ? resto.turno : primeiroTurnoId,
              escala: ESCALAS_VALIDAS.has(resto.escala) ? resto.escala : '4x2',
              ordem: Math.min(200, Math.max(1, Math.round(Number(resto.ordem) || 1))),
              dataBase: validarDataISO(resto.dataBase) ? resto.dataBase : '2026-12-01',
              ativo: resto.ativo !== false,
            },
          });
        });
      }

      if (dados.excecoes && typeof dados.excecoes === 'object') {
        Object.entries(dados.excecoes).forEach(([chave, val]) => {
          if (
            /^[a-z0-9-]+_\d{4}-\d{2}-\d{2}$/i.test(chave) &&
            val?.analistaId &&
            SAFE_ID_REGEX.test(val.analistaId) &&
            validarDataISO(val.data) &&
            STATUS_VALIDOS.has(val.status)
          ) {
            const analistaEscopado =
              mapaIdsEscopados.get(val.analistaId) ||
              (areaAtualId === AREA_PADRAO_ID || val.analistaId.startsWith(`${areaAtualId}-`)
                ? val.analistaId
                : `${areaAtualId}-${val.analistaId}`);

            operacoes.push({
              tipo: 'set',
              ref: doc(db, 'excecoes', `${analistaEscopado}_${val.data}`),
              dados: {
                areaId: areaAtualId,
                analistaId: analistaEscopado,
                data: val.data,
                status: val.status,
                obs: String(val.obs || '').trim().slice(0, 200),
              },
            });
          }
        });
      }

      await executarOperacoesEmLotes(operacoes);
    }, BATCH_WRITE_TIMEOUT_MS);

  return {
    usuarioAtivo,
    isMasterAdmin,
    isDelegatedGestor,
    isAdmin,
    perfilAtual: perfilEfetivo,
    areas,
    areasDisponiveisUsuario,
    areaAtualId,
    areaAtual,
    setAreaAtualId,
    salvarArea,
    removerArea,
    equipe,
    excecoesMap,
    usuariosAutorizados,
    usuariosOnline,
    erroPresenca,
    bancoHorasVisivel,
    feriadosBanco,
    registrosBancoHoras,
    // Módulo Plantonistas
    plantonistasPermissoes,
    permissaoPlantonistas,
    podeAcessarPlantonistas,
    podeEditarPlantonistas,
    plantonistasEquipe,
    plantonistasMeses,
    plantonistasCarregando,
    carregarDadosPlantonistas,
    salvarPermissoesPlantonistas,
    salvarConfigEquipePlantonistas,
    salvarEscalaPlantonistasMes,
    importarPlantonistasPadrao,
    // Estado geral e ações
    loading,
    erroAcesso,
    erroFirebase,
    iniciarSessaoOffline,
    encerrarSessao,
    ativarContaComToken,
    aprovarAcessoManual,
    alterarSenhaPropria,
    atualizarFotoPropria,
    salvarPerfilVisualizador,
    alterarRolePerfil,
    removerPerfilAcesso,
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