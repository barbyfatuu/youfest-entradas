// YOU FEST · Entradas — lógica de la página (venta, puerta, lista).
import { CUPO } from "./config.js";

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ALPH = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const money = (n) => "$" + Math.round(n || 0).toLocaleString("es-AR");
const hhmm = (t) => new Date(t).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hour12: false });
const canalTxt = { transferencia: "Transferencia", efectivo: "Efectivo", cortesia: "Cortesía" };
const limit = (p, ms) => Promise.race([p, new Promise((_, ko) => setTimeout(() => ko({ code: "timeout" }), ms))]);

let B = null, role = null, isAdmin = false;
let tickets = {}, checks = {}, gotT = false, gotC = false;
let lastSync = 0; try { lastSync = +localStorage.getItem("yf-lastSync") || 0; } catch (e) {}
let conflicts = [], inFlight = 0, tab = "puerta", current = null;

function newCode() { const b = new Uint8Array(10); crypto.getRandomValues(b); let s = ""; for (let i = 0; i < 10; i++) { s += ALPH[b[i] & 31]; if (i === 4) s += "-"; } return s; }
function newKey() { const A = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789", b = new Uint8Array(28); crypto.getRandomValues(b); return [...b].map((x) => A[x % A.length]).join(""); }
function norm(raw) { const t = String(raw || "").toUpperCase().replace(/^\s*YOUFEST:/, "").replace(/[^A-Z0-9]/g, ""); if (t.length !== 10 || ![...t].every((c) => ALPH.includes(c))) return null; return t.slice(0, 5) + "-" + t.slice(5); }
function status(txt, err) { const s = $("status"); if (!txt) { s.hidden = true; return; } s.hidden = false; s.textContent = txt; s.classList.toggle("err", !!err); }
const inAt = (code) => (checks[code] && checks[code].usedAt) || 0;
const isIn = (code) => !!inAt(code);
const who = (t) => (t.name || "") + (t.dni ? " · DNI " + t.dni : "");

/* ---------- pestañas ---------- */
function showTab(name) {
  if (!isAdmin) name = "puerta";
  tab = name;
  for (const k of ["puerta", "vender", "lista", "accesos"]) $(k).classList.toggle("on", !!role && k === name);
  document.querySelectorAll("nav .tab").forEach((b) => b.classList.toggle("on", b.dataset.tab === name));
}
document.querySelectorAll("nav .tab").forEach((b) => b.addEventListener("click", () => showTab(b.dataset.tab)));

/* ---------- pantalla de acceso ---------- */
function gate(title, text) {
  for (const k of ["puerta", "vender", "lista", "accesos"]) $(k).classList.remove("on");
  $("nav").hidden = true; $("stats").hidden = true;
  $("gate").hidden = false; $("gateTitle").textContent = title; $("gateText").textContent = text; status("");
}

/* ---------- listas ---------- */
function rowHtml(code, t, door) {
  const state = t.anulada ? '<span class="tag x">Anulada</span>'
    : isIn(code) ? `<span class="tag in">Entró ${esc(hhmm(inAt(code)))}</span>`
    : door ? `<button class="mini" data-in="${esc(code)}">Dar ingreso</button>` : '<span class="tag out">Pendiente</span>';
  const sub = [t.usuario ? "@" + t.usuario : "", t.dni ? "DNI " + t.dni : "", canalTxt[t.canal] || "", code].filter(Boolean).join(" · ");
  return `<li><button class="lnk" data-open="${door ? "" : esc(code)}"><span class="nm">${esc(t.name)}</span><br><span class="sub">${esc(sub)}</span></button>${state}</li>`;
}
function match(code, t, q) {
  if (!q) return true; q = q.toLowerCase();
  return (t.name || "").toLowerCase().includes(q) || (t.usuario || "").toLowerCase().includes(q.replace(/^@/, "")) || String(t.dni || "").includes(q) || code.toLowerCase().includes(q.replace(/\s/g, ""));
}
function render() {
  const all = Object.entries(tickets).sort((a, b) => (b[1].createdAt || 0) - (a[1].createdAt || 0));
  const valid = all.filter(([, t]) => !t.anulada);
  $("sSold").textContent = valid.length;
  $("sSoldL").textContent = "vendidas de " + CUPO;
  $("sIn").textContent = valid.filter(([c]) => isIn(c)).length;
  $("sMoney").textContent = money(valid.reduce((s, [, t]) => s + (+t.monto || 0), 0));
  const left = Math.max(0, CUPO - valid.length);
  $("capNote").textContent = left ? `Quedan ${left} de ${CUPO} entradas.` : `Agotado: ya se vendieron las ${CUPO} entradas. Para vender otra, anulá alguna primero.`;
  $("capNote").classList.toggle("err", !left);
  if (!isAdmin) return;
  const q = $("listSearch").value.trim();
  const rows = all.filter(([c, t]) => match(c, t, q));
  $("allList").innerHTML = rows.length ? rows.map(([c, t]) => rowHtml(c, t, false)).join("")
    : `<li><span class="sub">${all.length ? "Nada coincide con la búsqueda." : "Todavía no hay entradas. Cargá la primera en Vender."}</span></li>`;
  const dq = $("doorSearch").value.trim();
  $("doorList").innerHTML = dq.length < 2 ? "" : all.filter(([c, t]) => match(c, t, dq)).slice(0, 20).map(([c, t]) => rowHtml(c, t, true)).join("") || '<li><span class="sub">Sin resultados.</span></li>';
}
$("listSearch").addEventListener("input", render);
$("doorSearch").addEventListener("input", render);

/* ---------- imagen de la entrada ---------- */
async function drawTicket(code, t) {
  try { await document.fonts.load("100px Anton"); await document.fonts.load('700 40px "DM Sans"'); } catch (e) {}
  const U = t.usuario ? String(t.usuario) : "", dy = U ? 70 : 0, W = 1080, H = 1500 + dy;
  const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
  g.fillStyle = "#061a33"; g.fillRect(0, 0, W, H);
  g.fillStyle = "#22d3ee"; g.fillRect(0, 0, W, 330);
  g.fillStyle = "#061a33"; g.font = "190px Anton, Impact, sans-serif"; g.textAlign = "center"; g.fillText("YOU FEST", W / 2, 235);
  g.font = '700 38px "DM Sans", sans-serif'; g.fillText("ENTRADA · UN SOLO INGRESO", W / 2, 300);
  for (let x = -20; x < W + 40; x += 56) { g.beginPath(); g.arc(x, 330, 16, 0, Math.PI * 2); g.fill(); }
  const q = qrcode(0, "M"); q.addData("YOUFEST:" + code); q.make(); const n = q.getModuleCount();
  const box = 760, x0 = (W - box) / 2, y0 = 400;
  g.fillStyle = "#fff"; g.beginPath(); if (g.roundRect) g.roundRect(x0 - 30, y0 - 30, box + 60, box + 60, 36); else g.rect(x0 - 30, y0 - 30, box + 60, box + 60); g.fill();
  const cell = Math.floor(box / (n + 2)), off = (box - cell * n) / 2; g.fillStyle = "#061a33";
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) g.fillRect(x0 + off + k * cell, y0 + off + r * cell, cell, cell);
  const fit = (s, f) => { g.font = f; while (g.measureText(s).width > W - 120 && s.length > 3) s = s.slice(0, -2) + "…"; return s; };
  g.fillStyle = "#eaf8ff"; g.fillText(fit(String(t.name || ""), '700 64px "DM Sans", sans-serif'), W / 2, 1290);
  if (U) { g.fillStyle = "#22d3ee"; g.fillText(fit("@" + U, '700 48px "DM Sans", sans-serif'), W / 2, 1358); }
  g.fillStyle = "#7fb2ff"; g.font = "72px Anton, sans-serif"; g.fillText(code, W / 2, 1390 + dy);
  g.fillStyle = "#9fc3dd"; g.font = '500 34px "DM Sans", sans-serif'; g.fillText("Mostrá este QR en la puerta. No lo compartas: vale una sola vez.", W / 2, 1455 + dy);
  return c;
}
const waText = (t, code) => `¡Hola ${t.name}! Esta es tu entrada para YOU FEST. Tu código es ${code}. Mostrá el QR de la imagen en la puerta: vale para un solo ingreso.`;
function waLink(t, code) { const d = String(t.phone || "").replace(/\D/g, ""); const num = d.length === 10 ? "549" + d : d; return "https://wa.me/" + num + "?text=" + encodeURIComponent(waText(t, code)); }
function saveBlob(blob, name) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000); }
async function ticketPanel(code, t, target, extra) {
  const box = $(target);
  box.innerHTML = `<div class="stub"><h3>Entrada de ${esc(t.name)}</h3><div id="${target}C"></div><div class="btns">
    <button class="btn" data-act="share">Enviar imagen (WhatsApp u otra app)</button>
    <a class="btn sky" href="${esc(waLink(t, code))}" target="_blank" rel="noopener">Abrir chat de WhatsApp${t.phone ? " con " + esc(t.phone) : ""}</a>
    <button class="btn alt" data-act="copy">Copiar código ${esc(code)}</button>${extra || ""}</div><div class="msg" data-m hidden></div></div>`;
  let cv = null;
  try { cv = await drawTicket(code, t); $(target + "C").appendChild(cv); }
  catch (e) { $(target + "C").innerHTML = '<div class="msg err">No se pudo dibujar el QR (¿sin internet la primera vez?). El código igual sirve para validar a mano.</div>'; }
  const m = box.querySelector("[data-m]"); const say = (s) => { m.hidden = false; m.textContent = s; };
  box.querySelector("[data-act=share]").onclick = async () => {
    if (!cv) return say("No hay imagen para enviar.");
    const blob = await new Promise((r) => cv.toBlob(r, "image/png"));
    const file = new File([blob], "YOUFEST-" + code + ".png", { type: "image/png" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], text: waText(t, code) }); return say("Listo, enviada."); }
      catch (e) { if (e && e.name === "AbortError") return say("Envío cancelado."); }
    }
    saveBlob(blob, file.name); say("Imagen descargada. Ahora mandala por WhatsApp.");
  };
  box.querySelector("[data-act=copy]").onclick = async () => { try { await navigator.clipboard.writeText(code); say("Código copiado."); } catch (e) { say("Copialo a mano: " + code); } };
  return box;
}

/* ---------- venta ---------- */
function syncPaid() { $("paidWrap").hidden = $("fCanal").value !== "transferencia"; }
$("fCanal").addEventListener("change", syncPaid); syncPaid();
$("sell").addEventListener("submit", async (e) => {
  e.preventDefault(); const err = $("sellErr"); err.hidden = true;
  const name = $("fName").value.trim(), usuario = $("fUser").value.trim().replace(/^@+/, "").slice(0, 60);
  const dni = $("fDni").value.replace(/\D/g, ""), phone = $("fTel").value.trim(), canal = $("fCanal").value, monto = +$("fMonto").value.replace(/\D/g, "") || 0;
  const fail = (s) => { err.hidden = false; err.textContent = s; };
  if (!B || !isAdmin) return fail("Este celular no puede vender entradas.");
  if (!navigator.onLine) return fail("Para generar entradas hace falta internet.");
  if (!name) return fail("Falta el nombre.");
  if (canal === "transferencia" && !$("fPaid").checked) return fail("Confirmá que la transferencia ya está acreditada antes de generar el QR.");
  if (Object.values(tickets).filter((t) => !t.anulada).length >= CUPO) return fail(`Agotado: ya hay ${CUPO} entradas vendidas.`);
  if (dni && Object.values(tickets).some((t) => !t.anulada && t.dni === dni)) return fail("Ya hay una entrada activa con ese DNI. Si es una segunda entrada, dejá el DNI vacío o usá el de la otra persona.");
  $("sellBtn").disabled = true;
  const t = { name, usuario, dni, phone, canal, monto, createdAt: Date.now(), by: B.me(), anulada: false };
  let code = newCode();
  try {
    try { await limit(B.createTicket(code, t, CUPO), 10000); }
    catch (x) { if (x && x.code === "dup") { code = newCode(); await limit(B.createTicket(code, t, CUPO), 10000); } else throw x; }
    $("sell").reset(); syncPaid();
    await ticketPanel(code, t, "ticketBox"); $("ticketBox").scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (x) {
    const c = x && x.code;
    fail(c === "full" ? `Agotado: se llegó al tope de ${CUPO} entradas.` : c === "permission-denied" ? "Este celular no tiene permiso para vender (¿se borró la clave de organizadores?)." : c === "timeout" ? "Tardó demasiado. Revisá la lista antes de reintentar: puede que se haya guardado igual." : "No se pudo guardar. Revisá la conexión y probá de nuevo.");
  }
  $("sellBtn").disabled = false;
});

/* ---------- detalle (lista) ---------- */
function confirmBtn(btn, fn) {
  let armed = false;
  btn.onclick = async () => {
    if (!armed) { armed = true; const o = btn.textContent; btn.textContent = "¿Seguro? Tocá de nuevo"; setTimeout(() => { armed = false; btn.textContent = o; }, 3000); return; }
    btn.disabled = true; try { await fn(); } catch (e) { btn.textContent = "No se pudo, reintentá"; btn.disabled = false; }
  };
}
async function showDetail(code) {
  current = code; const t = tickets[code]; if (!t) return;
  const extra = (t.anulada ? "" : '<button class="btn alt" data-act="void">Anular entrada</button>') + (isIn(code) ? '<button class="btn alt" data-act="undo">Deshacer ingreso</button>' : "");
  const box = await ticketPanel(code, t, "detailBox", extra); box.scrollIntoView({ behavior: "smooth", block: "start" });
  const v = box.querySelector("[data-act=void]"); if (v) confirmBtn(v, async () => { await limit(B.voidTicket(code), 10000); showDetail(code); });
  const u = box.querySelector("[data-act=undo]"); if (u) confirmBtn(u, async () => { await limit(B.undoCheckin(code), 10000); showDetail(code); });
}
document.addEventListener("click", (e) => {
  if (!isAdmin) return;
  const o = e.target.closest("[data-open]"); if (o && o.dataset.open) showDetail(o.dataset.open);
  const i = e.target.closest("[data-in]"); if (i) validate(i.dataset.in);
});

/* ---------- puerta: resultado ---------- */
function verdict(kind, word, name, sub) { const v = $("verdict"); v.className = "on " + kind; $("vWord").textContent = word; $("vName").textContent = name || ""; $("vSub").textContent = sub || ""; }
$("vClose").onclick = () => { $("verdict").className = ""; closeScanner(); };
$("vNext").onclick = () => { $("verdict").className = ""; if (stream) resumeScan(); else openScanner(); };

function offlineCheck(code) {
  const t = tickets[code];
  if (!t) return verdict("warn", "NO ENCONTRADA", "", "Sin señal, y este código no está en la lista descargada. No pasa hasta que lo vea un organizador.");
  if (t.anulada) return verdict("warn", "ANULADA", who(t), "Esta entrada fue anulada por la organización.");
  if (isIn(code)) return verdict("bad", "YA INGRESÓ", who(t), "Se usó a las " + hhmm(inAt(code)) + ". No dejar pasar.");
  const at = Date.now();
  checks = { ...checks, [code]: { usedAt: at, by: B.me(), local: true } };
  inFlight++; render(); banner();
  B.checkInOffline(code, at).catch(async () => {
    // Rechazado al volver internet: otro celular ya lo había marcado (salvo que haya sido este mismo).
    try { const c = await B.getCheckin(code); if (c && c.by === B.me()) return; } catch (e) {}
    conflicts.push(code);
  }).finally(() => { inFlight--; banner(); });
  verdict("ok", "ADELANTE", who(t), "Sin señal: el ingreso queda guardado en este celular y se sube solo cuando vuelva internet.");
}
async function validate(code) {
  if (!code) return verdict("bad", "NO VÁLIDA", "", "Ese QR no es una entrada de YOU FEST.");
  if (!navigator.onLine) return offlineCheck(code);
  verdict("wait", "VERIFICANDO…", "", code);
  try {
    const t = await limit(B.getTicket(code), 4000);
    if (!t) return verdict("bad", "NO VÁLIDA", "", "El código " + code + " no existe.");
    if (t.anulada) return verdict("warn", "ANULADA", who(t), "Esta entrada fue anulada por la organización.");
    const r = await limit(B.checkIn(code), 6000);
    if (r.used) return verdict("bad", "YA INGRESÓ", who(t), "Se usó a las " + hhmm(r.at) + ". No dejar pasar.");
    verdict("ok", "ADELANTE", who(t), (canalTxt[t.canal] || "") + " · código " + code);
  } catch (e) {
    if (e && e.code === "permission-denied") return verdict("warn", "SIN PERMISO", "", "Este celular ya no está habilitado. Pedile a un organizador el link nuevo.");
    offlineCheck(code);
  }
}

/* ---------- puerta: cámara en vivo (y foto como respaldo) ---------- */
let stream = null, scanning = false, lastRaw = "", lastAt = 0;
const scanCv = document.createElement("canvas"), scanG = scanCv.getContext("2d", { willReadFrequently: true });
async function openScanner() {
  if (!window.jsQR) return verdict("warn", "SIN LECTOR", "", "El lector de QR no cargó. Abrí la página con internet una vez y probá de nuevo.");
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return $("cam").click();
  try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false }); }
  catch (e) { stream = null; $("scanHint").textContent = ""; return $("cam").click(); }
  const v = $("video"); v.srcObject = stream; try { await v.play(); } catch (e) {}
  $("scanner").classList.add("on"); $("scanHint").textContent = "Apuntá al QR"; resumeScan();
}
function resumeScan() { scanning = true; setTimeout(tick, 150); }
function tick() {
  if (!scanning) return;
  const v = $("video");
  if (v.readyState >= 2 && v.videoWidth) {
    const w = 640, h = Math.round((v.videoHeight * 640) / v.videoWidth);
    scanCv.width = w; scanCv.height = h; scanG.drawImage(v, 0, 0, w, h);
    const r = jsQR(scanG.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "dontInvert" });
    if (r && r.data) {
      const now = Date.now();
      if (!(r.data === lastRaw && now - lastAt < 4000)) {
        lastRaw = r.data; lastAt = now; scanning = false;
        if (navigator.vibrate) navigator.vibrate(80);
        validate(String(r.data).startsWith("YOUFEST:") ? norm(r.data) : null);
        return;
      }
    }
  }
  setTimeout(tick, 120);
}
function closeScanner() { scanning = false; if (stream) stream.getTracks().forEach((t) => t.stop()); stream = null; $("scanner").classList.remove("on"); }
$("scanBtn").addEventListener("click", openScanner);
$("scanClose").addEventListener("click", closeScanner);

async function decodeFile(f) {
  let bmp; try { bmp = await createImageBitmap(f); } catch (e) { bmp = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = URL.createObjectURL(f); }); }
  for (const max of [1200, 800, 1600]) {
    const s = Math.min(1, max / Math.max(bmp.width, bmp.height)), w = Math.round(bmp.width * s), h = Math.round(bmp.height * s);
    const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(bmp, 0, 0, w, h);
    const r = jsQR(g.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "attemptBoth" }); if (r && r.data) return r.data;
  }
  return null;
}
$("cam").addEventListener("change", async (e) => {
  const f = e.target.files && e.target.files[0]; e.target.value = ""; if (!f) return;
  verdict("wait", "LEYENDO…", "", "");
  let data = null; try { data = await decodeFile(f); } catch (x) {}
  if (data === null) return verdict("warn", "NO SE LEYÓ", "", "Sacá la foto de nuevo, más cerca y con el QR derecho y completo.");
  validate(String(data).startsWith("YOUFEST:") ? norm(data) : null);
});
$("manualGo").onclick = () => { if (!isAdmin) return; const c = norm($("manual").value); $("manual").value = ""; validate(c); };
$("manual").addEventListener("keydown", (e) => { if (e.key === "Enter") $("manualGo").click(); });

/* ---------- accesos (solo organizadores) ---------- */
let doorKeys = {};
const doorLink = (k) => location.origin + location.pathname + "#puerta-" + k;
const fmtDate = (t) => t ? new Date(t).toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit" }) + " " + hhmm(t) : "";
function accMsg(s, err) { const m = $("accMsg"); m.hidden = !s; m.textContent = s || ""; m.classList.toggle("err", !!err); }
function renderDoorKeys() {
  const rows = Object.entries(doorKeys).sort((a, b) => (b[1].creada || 0) - (a[1].creada || 0));
  $("doorKeyList").innerHTML = rows.length ? rows.map(([k, d]) =>
    `<li><div><span class="nm">${esc(d.nombre || "Link de porteros")}</span><br><span class="sub">${d.creada ? "Creado " + esc(fmtDate(d.creada)) + " · " : ""}termina en …${esc(k.slice(-4))}</span></div>
      <div class="tools" style="margin:0"><button class="mini" data-copy="${esc(k)}">Copiar link</button><button class="mini" data-off="${esc(k)}">Desactivar</button></div></li>`).join("")
    : '<li><span class="sub">No hay links de porteros activos. Ningún portero puede escanear.</span></li>';
  $("blockAll").disabled = !rows.length;
}
$("doorKeyList").addEventListener("click", async (e) => {
  const c = e.target.closest("[data-copy]");
  if (c) { const l = doorLink(c.dataset.copy); try { await navigator.clipboard.writeText(l); accMsg("Link copiado. Mandáselo solo a los porteros."); } catch (x) { accMsg("Copialo a mano: " + l); } return; }
  const o = e.target.closest("[data-off]");
  if (o && !o.dataset.armed) { o.dataset.armed = "1"; o.textContent = "¿Seguro? Tocá de nuevo"; setTimeout(() => { if (o.isConnected) { delete o.dataset.armed; o.textContent = "Desactivar"; } }, 3000); return; }
  if (o) { o.disabled = true; try { await limit(B.deleteDoorKey(o.dataset.off), 10000); accMsg("Link desactivado. Los celulares que lo usaban ya no pueden escanear."); } catch (x) { accMsg("No se pudo desactivar. Revisá la conexión.", true); o.disabled = false; } }
});
$("newDoorBtn").onclick = async () => {
  const nombre = $("newDoorName").value.trim().slice(0, 40) || "Link de porteros";
  if (!navigator.onLine) return accMsg("Hace falta internet para crear un link.", true);
  const k = newKey(); $("newDoorBtn").disabled = true;
  try {
    await limit(B.createDoorKey(k, nombre), 10000); $("newDoorName").value = "";
    try { await navigator.clipboard.writeText(doorLink(k)); accMsg("Link nuevo creado y copiado: " + doorLink(k)); } catch (x) { accMsg("Link nuevo creado: " + doorLink(k)); }
  } catch (x) { accMsg("No se pudo crear el link. Revisá la conexión.", true); }
  $("newDoorBtn").disabled = false;
};
confirmBtn($("blockAll"), async () => {
  const ks = Object.keys(doorKeys);
  for (const k of ks) await limit(B.deleteDoorKey(k), 10000);
  $("blockAll").textContent = "Bloquear a todos los porteros";
  accMsg(`Listo: ${ks.length} link${ks.length === 1 ? "" : "s"} desactivado${ks.length === 1 ? "" : "s"}. Ningún portero puede escanear.`);
});

/* ---------- aviso de conexión ---------- */
function banner() {
  const n = Object.values(tickets).filter((t) => !t.anulada).length;
  $("offInfo").textContent = lastSync
    ? `Si se corta internet, la puerta sigue validando con las ${n} entradas descargadas a las ${hhmm(lastSync)}. Podés cerrar y volver a abrir la página: queda guardada en el celular.`
    : "Esperando la lista de entradas… Abrí esta página con internet antes de que empiece la fiesta.";
  if (conflicts.length) { const names = conflicts.map((c) => (tickets[c] && tickets[c].name) || c).join(", "); return status(`Atención: ${names} se escaneó en dos celulares distintos mientras no había señal.`, true); }
  if (!navigator.onLine) return status(`Sin señal: validando con la lista descargada.${inFlight ? ` ${inFlight} ingreso${inFlight > 1 ? "s" : ""} esperando para subir.` : ""}`, true);
  if (inFlight) return status(`Subiendo ${inFlight} ingreso${inFlight > 1 ? "s" : ""} guardado${inFlight > 1 ? "s" : ""} sin señal…`);
  if (gotT && gotC) status("");
}
addEventListener("online", banner);
addEventListener("offline", banner);

/* ---------- CSV ---------- */
$("csvBtn").onclick = () => {
  const q = (v) => '"' + String(v ?? "").replace(/"/g, '""') + '"';
  const lines = [["Nombre", "Usuario web", "DNI", "WhatsApp", "Pago", "Monto", "Codigo", "Estado", "Ingreso"].join(",")].concat(
    Object.entries(tickets).sort((a, b) => (a[1].name || "").localeCompare(b[1].name || "")).map(([c, t]) =>
      [t.name, t.usuario, t.dni, t.phone, canalTxt[t.canal], t.monto, c, t.anulada ? "Anulada" : "Activa", isIn(c) ? hhmm(inAt(c)) : ""].map(q).join(",")));
  saveBlob(new Blob(["\ufeff" + lines.join("\n")], { type: "text/csv" }), "youfest-lista.csv");
};

/* ---------- arranque ---------- */
async function boot() {
  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("./sw.js").catch(() => {});
  try { B = await import("./backend.js"); }
  catch (e) { return gate("Sin conexión", "La primera vez la página necesita internet para cargar. Conectate y recargá."); }
  if (!B.configured) return gate("Falta configurar Firebase", "Pegá los datos de tu proyecto de Firebase en config.js (está explicado en el README) y volvé a subir el archivo.");
  try { await limit(B.init(), 15000); }
  catch (e) { return gate("No se pudo conectar", "Revisá internet y recargá. Si sigue, fijate que el acceso anónimo esté activado en Firebase (ver README)."); }

  const m = location.hash.match(/^#(admin|puerta)-([A-Za-z0-9]{20,64})$/);
  if (m) {
    history.replaceState(null, "", location.pathname); // saca la clave de la barra de direcciones
    try { await limit(B.claim(m[2], m[1] === "admin" ? "admin" : "door"), 10000); }
    catch (e) { return gate("Link inválido o desactivado", "Ese link no funciona. Pedile a un organizador el link actualizado."); }
  }
  let s = null;
  try { s = await limit(B.readSession(), 8000); } catch (e) {}
  if (!s) return gate("Acceso privado", "Esta página es solo para la organización de YOU FEST. Si trabajás en la fiesta, abrí el link que te pasaron.");

  role = s.role; isAdmin = role === "admin";
  $("gate").hidden = true; $("stats").hidden = false; $("nav").hidden = !isAdmin; $("orgDoor").hidden = !isAdmin; $("moneyStat").hidden = !isAdmin;
  if (!isAdmin) $("stats").style.gridTemplateColumns = "repeat(2,minmax(0,1fr))";
  showTab(isAdmin ? "vender" : "puerta");
  status("Cargando entradas…");
  const timer = setTimeout(() => { if (!gotT && navigator.onLine) status("No se pudo conectar todavía. Revisá internet; la página sigue intentando.", true); }, 10000);
  let wiped = false;
  const denied = async (e) => {
    clearTimeout(timer);
    if (!(e && e.code === "permission-denied")) return status("Se cortó la conexión. Recargá la página.", true);
    if (wiped) return; wiped = true;
    tickets = {}; checks = {}; try { localStorage.removeItem("yf-lastSync"); } catch (x) {}
    gate("Acceso desactivado", "Este celular ya no tiene acceso. Si tenés que volver a trabajar, pedile un link nuevo a la organización.");
    await B.wipe(); // borra la lista guardada en este celular
  };
  B.watch("tickets", (map, fromCache) => { tickets = map; if (!fromCache) { gotT = true; lastSync = Date.now(); try { localStorage.setItem("yf-lastSync", String(lastSync)); } catch (e) {} clearTimeout(timer); } render(); banner(); if (current && isAdmin && $("detailBox").innerHTML === "") current = null; }, denied);
  B.watch("checkins", (map, fromCache) => { checks = map; if (!fromCache) gotC = true; render(); banner(); }, denied);
  if (isAdmin) B.watch("doorKeys", (map) => { doorKeys = map; renderDoorKeys(); }, () => { $("doorKeyList").innerHTML = '<li><span class="sub">No se pudieron cargar los links.</span></li>'; });
}
boot();
