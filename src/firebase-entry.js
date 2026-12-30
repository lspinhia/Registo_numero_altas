// Ponto de entrada do pacote Firebase usado pela app.
// Gerado com `npm run build:firebase` para lib/firebase-bundle.js (avisos de licença em lib/firebase-bundle.js.LEGAL.txt).
export { initializeApp } from 'firebase/app';
export {
  getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signInWithCredential, signOut, connectAuthEmulator,
} from 'firebase/auth';
export {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc, setDoc, getDocs,
  query, where, writeBatch, runTransaction, onSnapshot, connectFirestoreEmulator, arrayUnion, arrayRemove, deleteField,
  terminate, clearIndexedDbPersistence, serverTimestamp, orderBy, limit,
} from 'firebase/firestore';
export { initializeAppCheck, ReCaptchaEnterpriseProvider, getToken as getAppCheckToken } from 'firebase/app-check';
