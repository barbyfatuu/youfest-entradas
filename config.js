// Pegá acá la configuración de TU proyecto de Firebase.
// La sacás de: Firebase console → ⚙️ Configuración del proyecto → General → "Tus apps" → app web → "Configuración del SDK" (opción "Config").
// Estos datos NO son secretos: está bien que queden públicos en GitHub. La seguridad la dan las reglas (firestore.rules) y las claves de los links.
export const firebaseConfig = {
  apiKey: "AIzaSyAOxNplFdS48iNuSvgq6mFI44S8YJFaBpU",
  authDomain: "youfest-entradas.firebaseapp.com",
  projectId: "youfest-entradas",
  storageBucket: "youfest-entradas.firebasestorage.app",
  messagingSenderId: "660312026901",
  appId: "1:660312026901:web:8fffdac2b4eebd6492431c"
};

// Cupo máximo de entradas activas (las anuladas no cuentan).
export const CUPO = 250;
