// Todo lo que habla con Firebase está acá. app.js no conoce Firebase.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, signInAnonymously } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  doc, getDoc, setDoc, deleteDoc, collection, onSnapshot, runTransaction,
  terminate, clearIndexedDbPersistence
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig } from "./config.js";

let auth, db, uid = null;

export const configured = !JSON.stringify(firebaseConfig).includes("PEGAR_ACA");

export async function init() {
  const app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  try {
    // Guarda una copia local de los datos: así la puerta funciona sin señal.
    db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  } catch (e) {
    db = initializeFirestore(app, {});
  }
  await auth.authStateReady();
  if (!auth.currentUser) await signInAnonymously(auth); // sesión invisible, sin usuario ni contraseña
  uid = auth.currentUser.uid;
  return uid;
}

export const me = () => uid;

export async function readSession() {
  const s = await getDoc(doc(db, "sessions", uid));
  return s.exists() ? s.data() : null;
}

// Habilita este celular con la clave del link. Las reglas rechazan claves que no existen.
export function claim(key, role) {
  return setDoc(doc(db, "sessions", uid), { role, key, at: Date.now() });
}

export function watch(name, onData, onError) {
  return onSnapshot(collection(db, name), { includeMetadataChanges: true }, (snap) => {
    const map = {};
    snap.forEach((d) => { map[d.id] = d.data(); });
    onData(map, snap.metadata.fromCache, snap.metadata.hasPendingWrites);
  }, onError);
}

export async function getTicket(code) {
  const s = await getDoc(doc(db, "tickets", code));
  return s.exists() ? s.data() : null;
}

export async function getCheckin(code) {
  const s = await getDoc(doc(db, "checkins", code));
  return s.exists() ? s.data() : null;
}

// Marca el ingreso en una transacción: si dos porteros escanean el mismo QR a la vez, entra uno solo.
export function checkIn(code) {
  return runTransaction(db, async (tx) => {
    const ref = doc(db, "checkins", code);
    const s = await tx.get(ref);
    if (s.exists()) return { used: true, at: s.data().usedAt };
    tx.set(ref, { usedAt: Date.now(), by: uid });
    return { used: false };
  });
}

// Sin señal: se guarda en el celular y se sube cuando vuelve internet.
// La promesa se resuelve cuando el servidor lo acepta, o falla si otro celular ya lo había marcado.
export function checkInOffline(code, at) {
  return setDoc(doc(db, "checkins", code), { usedAt: at, by: uid });
}

export function createTicket(code, ticket, cupo) {
  return runTransaction(db, async (tx) => {
    const metaRef = doc(db, "meta", "cupo");
    const ref = doc(db, "tickets", code);
    const m = await tx.get(metaRef);
    const ex = await tx.get(ref);
    const n = m.exists() ? (m.data().count || 0) : 0;
    if (n >= cupo) throw Object.assign(new Error("full"), { code: "full" });
    if (ex.exists()) throw Object.assign(new Error("dup"), { code: "dup" });
    tx.set(ref, ticket);
    tx.set(metaRef, { count: n + 1 });
  });
}

export function voidTicket(code) {
  return runTransaction(db, async (tx) => {
    const metaRef = doc(db, "meta", "cupo");
    const ref = doc(db, "tickets", code);
    const m = await tx.get(metaRef);
    const t = await tx.get(ref);
    if (!t.exists() || t.data().anulada) return;
    const n = m.exists() ? (m.data().count || 0) : 0;
    tx.update(ref, { anulada: true });
    tx.set(metaRef, { count: Math.max(0, n - 1) });
  });
}

export function undoCheckin(code) {
  return deleteDoc(doc(db, "checkins", code));
}

// ---- Links de porteros (solo organizadores) ----
export function createDoorKey(key, nombre) {
  return setDoc(doc(db, "doorKeys", key), { nombre, creada: Date.now() });
}
export function deleteDoorKey(key) {
  return deleteDoc(doc(db, "doorKeys", key));
}

// Celular bloqueado: borra la copia local de las entradas y la sesión de este celular.
export async function wipe() {
  try { await terminate(db); } catch (e) {}
  try { await clearIndexedDbPersistence(db); } catch (e) {}
  try { await auth.signOut(); } catch (e) {}
}
