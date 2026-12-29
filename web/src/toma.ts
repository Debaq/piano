// El audio de quien toca una canción. Con micrófono se graba lo que suena en la pieza; con cable o en la pantalla, el sonido directo de la app.
import { contexto, enToma } from './audio';
import { h } from './dom';
import { entregar } from './evaluacion';
import { usuario } from './guardado';
import * as microfono from './microfono';

export interface Toma { id: string; usuario: string; cancion: string; nombre: string; fecha: string; segundos: number; tipo: string }
/** Lo grabado, antes de saber de qué canción es. */
export interface Sonido { segundos: number; tipo: string; datos: ArrayBuffer }

/** El primero que el navegador sepa hacer. El m4a se abre en todas partes. */
const TIPO = 'MediaRecorder' in window ? ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg'].find(t => MediaRecorder.isTypeSupported(t)) : undefined;
export const puedeGrabarse = !!TIPO;
/** Segundos que sigue después de la última nota, para que alcance a apagarse. */
const FINAL = 1.2;
/** Cuántas guarda cada persona en este aparato. */
const CUANTAS = 30;

// ---------- Grabar ----------

interface Marcha { graba: MediaRecorder; partes: Blob[]; entrada: GainNode; listo: Promise<void>; ms: number; desde?: number; soltar(): void }
let va: Marcha | undefined;
/** La conectada ahora: una que se está terminando no debe desconectar a la que ya partió. */
let puesta: AudioNode | undefined;

/** Parte de cero; lo que hubiera sin terminar se bota. */
export function empezarToma() {
  botarToma();
  const c = contexto(), entrada = c.createGain(), destino = c.createMediaStreamDestination();
  const conMicrofono = microfono.activo();
  puesta = entrada;
  // Un golpe fuerte no debe reventar la grabación.
  const freno = c.createDynamicsCompressor();
  freno.threshold.value = -8; freno.ratio.value = 12; freno.attack.value = 0.002;
  entrada.connect(freno).connect(destino);
  if (conMicrofono) { entrada.gain.value = 2.5; microfono.enchufar(entrada); enToma(); } else { microfono.enchufar(); enToma(entrada); }
  let graba: MediaRecorder;
  try { graba = new MediaRecorder(destino.stream, { mimeType: TIPO, audioBitsPerSecond: 160_000 }); } catch (e) { console.warn(e); soltar(); return; }
  function soltar() { if (puesta === entrada) { microfono.enchufar(); enToma(); puesta = undefined; } entrada.disconnect(); freno.disconnect(); }
  const partes: Blob[] = [];
  graba.ondataavailable = e => { if (e.data.size) partes.push(e.data); };
  const listo = new Promise<void>(f => { graba.onstop = graba.onerror = () => f(); });
  graba.start();
  va = { graba, partes, entrada, listo, ms: 0, desde: performance.now(), soltar };
}
export function pausarToma() {
  if (va?.desde === undefined) return;
  va.ms += performance.now() - va.desde;
  va.desde = undefined;
  if (va.graba.state === 'recording') va.graba.pause();
}
export function seguirToma() {
  if (!va || va.desde !== undefined) return;
  va.desde = performance.now();
  if (va.graba.state === 'paused') va.graba.resume();
}
export function botarToma() {
  const t = va;
  va = undefined;
  if (!t) return;
  if (t.graba.state !== 'inactive') t.graba.stop();
  t.soltar();
}
/** `entera`: llegó al final de la canción, así que deja apagarse la última nota. */
export async function terminarToma(entera: boolean): Promise<Sonido | undefined> {
  const t = va;
  va = undefined;
  if (!t) return;
  if (t.desde !== undefined) t.ms += performance.now() - t.desde;
  if (entera && t.desde !== undefined) {
    const ahora = t.entrada.context.currentTime;
    t.entrada.gain.setValueAtTime(t.entrada.gain.value, ahora + FINAL * 0.5);
    t.entrada.gain.linearRampToValueAtTime(0, ahora + FINAL);
    await new Promise(f => setTimeout(f, FINAL * 1000));
    t.ms += FINAL * 1000;
  }
  if (t.graba.state !== 'inactive') { t.graba.stop(); await t.listo; }
  t.soltar();
  const todo = new Blob(t.partes);
  return todo.size ? { segundos: t.ms / 1000, tipo: t.graba.mimeType || TIPO!, datos: await todo.arrayBuffer() } : undefined;
}

// ---------- Guardarlas ----------

// Aparte de los MIDI del usuario. El sonido va en su propio cajón, para que ver la lista no lo cargue entero.
function pedir<T>(modo: IDBTransactionMode, f: (tomas: IDBObjectStore, sonidos: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((bien, mal) => {
    const abrir = indexedDB.open('piano-tomas', 1);
    abrir.onupgradeneeded = () => { abrir.result.createObjectStore('tomas', { keyPath: 'id' }); abrir.result.createObjectStore('sonidos'); };
    abrir.onerror = () => mal(abrir.error);
    abrir.onsuccess = () => {
      const tx = abrir.result.transaction(['tomas', 'sonidos'], modo), r = f(tx.objectStore('tomas'), tx.objectStore('sonidos'));
      tx.oncomplete = () => { abrir.result.close(); bien(r.result); };
      tx.onerror = tx.onabort = () => { abrir.result.close(); mal(tx.error); };
    };
  });
}
/** De la más nueva a la más vieja; con `cancion`, solo las suyas. */
export const tomas = async (cancion?: string, de = usuario.id) => (await pedir<Toma[]>('readonly', t => t.getAll())).filter(t => t.usuario === de && (!cancion || t.cancion === cancion)).sort((a, b) => b.fecha.localeCompare(a.fecha));
const quitarToma = (id: string) => pedir('readwrite', (t, s) => { s.delete(id); return t.delete(id); });
export const quitarTomasDe = async (de: string) => { for (const t of await tomas(undefined, de)) await quitarToma(t.id); };

export async function guardarToma(cancion: string, nombre: string, { segundos, tipo, datos }: Sonido): Promise<Toma> {
  const fecha = new Date().toISOString(), t: Toma = { id: `${fecha}|${usuario.id}`, usuario: usuario.id, cancion, nombre, fecha, segundos, tipo };
  await pedir('readwrite', (a, s) => { s.put(datos, t.id); return a.put(t); });
  for (const vieja of (await tomas()).slice(CUANTAS)) await quitarToma(vieja.id);
  return t;
}

// ---------- Escucharlas ----------

const ICONO = { toca: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z"/></svg>', pausa: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h4v14H7zM14 5h4v14h-4z"/></svg>' };
let suena: { audio: HTMLAudioElement; fin(): void } | undefined;
export function callarToma() { suena?.audio.pause(); suena?.fin(); suena = undefined; }

const tiempo = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function archivoDe(t: Toma, datos: ArrayBuffer) {
  const base = t.tipo.split(';')[0], fin = base === 'audio/mp4' ? 'm4a' : base.split('/')[1];
  return new File([datos], `${t.nombre.replace(/[\\/:*?"<>|]/g, '')} ${t.fecha.slice(0, 10)}.${fin}`, { type: base });
}
/** Una grabación con sus botones. */
export function filaToma(t: Toma, avisar: (texto: string) => void, titulo: string, alBorrar?: () => void) {
  const sonido = () => pedir<ArrayBuffer>('readonly', (_, s) => s.get(t.id));
  const toca = h('button', { class: 'redondo principal', type: 'button' }), dice = h('small', {}), avance = h('i');
  const poner = (va: boolean) => { toca.innerHTML = va ? ICONO.pausa : ICONO.toca; toca.setAttribute('aria-label', va ? 'Pausa' : `Escuchar: ${titulo}`); };
  const reloj = (s = 0) => { dice.textContent = s ? `${tiempo(s)} de ${tiempo(t.segundos)}` : tiempo(t.segundos); avance.style.transform = `scaleX(${Math.min(1, s / Math.max(1, t.segundos))})`; };
  let mio: HTMLAudioElement | undefined;
  toca.onclick = async () => {
    if (mio && suena?.audio === mio) { if (mio.paused) void mio.play(); else mio.pause(); return; }
    callarToma();
    // Con el micrófono abierto, el iPhone suena bajito por el auricular. «Otra vez» lo enciende de nuevo.
    microfono.apagar();
    const audio = mio = new Audio(), fin = () => { URL.revokeObjectURL(audio.src); if (mio === audio) mio = undefined; poner(false); reloj(); };
    suena = { audio, fin };
    audio.onplay = () => poner(true);
    audio.onpause = () => poner(false);
    audio.ontimeupdate = () => { if (suena?.audio === audio) reloj(audio.currentTime); };
    audio.onended = () => { if (suena?.audio === audio) callarToma(); };
    audio.src = URL.createObjectURL(archivoDe(t, await sonido()));
    if (suena?.audio === audio) await audio.play();
  };
  const entrega = async () => entregar(archivoDe(t, await sonido()), avisar);
  // Compartir exige que el toque sea reciente: el archivo se prepara antes.
  let listo: ReturnType<typeof entregar> | undefined;
  const envia = h('button', { type: 'button', hidden: true, onclick: () => listo?.enviar?.() }, 'Enviar');
  void entrega().then(e => { listo = e; envia.hidden = !e.enviar; }, () => {});
  const borra = alBorrar && h('button', { type: 'button', onclick: () => {
    if (!borra!.dataset.seguro) { borra!.dataset.seguro = '1'; borra!.textContent = 'Sí, borrar'; return; }
    if (suena?.audio === mio) callarToma();
    void quitarToma(t.id).then(alBorrar);
  } }, 'Borrar');
  poner(false);
  reloj();
  return h('div', { class: 'toma' }, toca, h('div', { class: 'toma-dice' }, h('b', {}, titulo), dice, h('div', { class: 'toma-avance', 'aria-hidden': 'true' }, avance)),
    h('div', { class: 'toma-botones' }, h('button', { type: 'button', onclick: async () => (listo ?? await entrega()).bajar() }, 'Guardar'), envia, borra));
}
