// src/services/firebase.js
import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
apiKey: "AIzaSyCeufQZcg-3b6YfOm0MGoBjGl-9bVQ9lj8",
  authDomain: "escala-noc-4x2.firebaseapp.com",
  projectId: "escala-noc-4x2",
  storageBucket: "escala-noc-4x2.firebasestorage.app",
  messagingSenderId: "367728374885",
  appId: "1:367728374885:web:b3271e90b99f96223b428c"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export const db = getFirestore(app);

// E-mails autorizados a editar a escala (os demais usuários logados terão acesso somente leitura)
export const ADMIN_EMAILS = [
  "rss.andrade@gmail.com"
];