// Ponto de entrada do pacote Firebase usado pela app (gerado com esbuild para lib/firebase-bundle.js).
export { initializeApp } from 'firebase/app';
export {
  getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult,
  signInWithCredential, signOut, connectAuthEmulator,
} from 'firebase/auth';
export {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc, setDoc,
  writeBatch, onSnapshot, connectFirestoreEmulator,
} from 'firebase/firestore';
