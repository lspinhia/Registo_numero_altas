/*
 * Configuração do projeto Firebase usado para sincronizar os registos entre dispositivos.
 * Estes valores são públicos por natureza (identificam o projeto); a proteção dos dados
 * é assegurada pelas regras de segurança do Firestore e pelo início de sessão.
 * Enquanto for null, a app funciona apenas com armazenamento local.
 */
window.FIREBASE_CONFIG = {
  apiKey: 'AIzaSyAZKqLpVVT5j4ixI9BnQ_XRRo3HEHFCKX0',
  authDomain: 'registo-altas.firebaseapp.com',
  projectId: 'registo-altas',
  storageBucket: 'registo-altas.firebasestorage.app',
  messagingSenderId: '535988445390',
  appId: '1:535988445390:web:f24a1989c2cf33f164b09f',
};

// Opcional (Firebase App Check com reCAPTCHA Enterprise): após registar a app em Firebase Console -> App Check,
// preencher a chave pública do site abaixo (manter em modo de monitorização antes de ativar a imposição).
// window.FIREBASE_APPCHECK_SITE_KEY = '';
