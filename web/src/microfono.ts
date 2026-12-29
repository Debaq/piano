import { Oido } from './wasm/motor.js';
import { alVolver, contexto, sesionDeAudio, siSeRehace, sonando, sonoHace } from './audio';
import { ajustes, guardarAjustes } from './guardado';
import { buscaTonos } from './altura';
import { USO_MAXIMO, preparar, type Avanzado } from './oido-avanzado';

/** Lo que tarda el Oído en reconocer una nota, en segundos. */
export const retraso = () => (avanzado ? 0.18 : 0.09);

interface Oyente {
  /** Notas que podrían sonar ahora. */
  esperadas(): Uint8Array;
  /** Las ya acertadas que pueden volver a sonar, como al repetir un acorde al que le falta una. */
  acertadas?(): Uint8Array;
  nota(tono: number): void;
}

let oido: Oido | undefined;
let avanzado: Avanzado | undefined;
/** El avanzado ya cargado: tarda en partir, así que se guarda entre una canción y otra. */
let cargado: { frecuencia: number; oido: Promise<Avanzado> } | undefined;
let oidas: ((notas: Uint8Array) => void) | undefined;
/** Avisa que el Oído avanzado no pudo seguir y quedó el clásico. */
let alCambiar: ((motivo: string) => void) | undefined;
export const siVuelveAlClasico = (f: typeof alCambiar) => { alCambiar = f; };

/** Carga el Oído avanzado, que debe estar descargado. */
export function cargarAvanzado() {
  const frecuencia = contexto().sampleRate;
  if (cargado?.frecuencia === frecuencia) return cargado.oido;
  soltarAvanzado();
  const oido = preparar(frecuencia, n => { if (avanzado && pista && !crudo) oidas?.(n); });
  cargado = { frecuencia, oido };
  oido.catch(() => { if (cargado?.oido === oido) cargado = undefined; });
  return oido;
}
export function soltarAvanzado() {
  cargado?.oido.then(a => a.cerrar(), () => {});
  cargado = avanzado = undefined;
}
/** Mira lo que entra y lo que se oye, sin cambiarlo. */
interface Espia { audio(bloque: Float32Array): void; notas(n: Uint8Array): void }
let espia: Espia | undefined;
export const espiar = (e?: Espia) => { espia = e; };

/** Cómo le va al aparato escuchando, desde que se encendió el micrófono. */
let marcha: { desde: number; ultimo: number; vista: number; muestras: number; frecuencia: number; bloques: number; trabajo: number; pausaMayor: number; atraso: number; pedidas: number; ajenas: number } | undefined;
type Marcha = Record<'segundos' | 'perdido' | 'trabajo' | 'pausaMayor' | 'atraso' | 'pedidas' | 'ajenas', number>;
let marchaAnterior: Marcha | undefined;
function anotarBloque(largo: number, frecuencia: number, llego: number) {
  marcha ??= { desde: llego, ultimo: llego, vista: 0, muestras: -largo, frecuencia, bloques: 0, trabajo: 0, pausaMayor: 0, atraso: 0, pedidas: 0, ajenas: 0 };
  const pausa = llego - marcha.ultimo;
  marcha.ultimo = llego;
  marcha.trabajo += performance.now() - llego;
  marcha.atraso = Math.max(marcha.atraso, avanzado?.atraso() ?? 0);
  // Con la app en segundo plano el audio se detiene: eso no es un atraso.
  if (pausa > 5000) return;
  marcha.bloques++;
  marcha.vista += pausa;
  marcha.muestras += largo;
  marcha.pausaMayor = Math.max(marcha.pausaMayor, pausa);
}
/** `perdido`: parte del sonido que no llegó. `trabajo`: milisegundos por bloque. `atraso`: segundos del Oído avanzado. */
export function resumenMarcha(): Marcha | undefined {
  if (!marcha) return marchaAnterior;
  const { vista, muestras, frecuencia, bloques, trabajo, pausaMayor, atraso, pedidas, ajenas } = marcha;
  return {
    segundos: Math.round(vista / 1000), perdido: vista > 1000 ? Math.max(0, 1 - muestras / frecuencia / (vista / 1000)) : 0,
    trabajo: trabajo / Math.max(1, bloques), pausaMayor: Math.round(pausaMayor), atraso, pedidas, ajenas,
  };
}
/** Lo que el navegador dice del micrófono: si de verdad apagó los filtros, y cuál es. */
export function fichaPista() {
  const t = pista?.getAudioTracks()[0];
  return t ? { microfono: t.label, ...t.getSettings(), deviceId: undefined, groupId: undefined } : {};
}
let pista: MediaStream | undefined;
let nodos: AudioNode[] = [];
/** Quien graba lo que entra. Si el micrófono se corta y vuelve, se conecta solo. */
let enchufe: AudioNode | undefined;
const conecta = () => { if (nodos[0] && enchufe && enchufe.context === nodos[0].context) nodos[0].connect(enchufe); };
export function enchufar(n?: AudioNode) {
  if (nodos[0] && enchufe && enchufe.context === nodos[0].context) nodos[0].disconnect(enchufe);
  enchufe = n;
  conecta();
}
/** Mientras hay una actividad, el audio va a ella y no al oído del piano. */
let crudo: ((audio: Float32Array) => void) | undefined;
export const oirCrudo = (f?: typeof crudo) => { crudo = f; };
let prueba: { tono: number; lista(): void; otra(): void } | undefined;

/** Cada nota suelta en su octava de verdad, junto a la que se pedía al tocarla. El Oído no nota si está corrida. */
let suelta: { pedida(): number | undefined; suena(pedida: number | undefined, tono: number): void } | undefined;
export const siSuenaSuelta = (f: typeof suelta) => { suelta = f; };

/** Encendido y de verdad entregando sonido: el permiso o el aparato se pueden perder a mitad de camino. */
export const activo = () => !!pista?.getTracks().some(t => t.readyState === 'live');
let alCortarse: (() => void) | undefined;
export const siSeCorta = (f: typeof alCortarse) => { alCortarse = f; };
siSeRehace(() => { if (!pista) return; apagar(); alCortarse?.(); });
export const usaAvanzado = () => !!avanzado;
export const nivel = () => (avanzado ?? oido)?.nivel() ?? 0;

/** Con `clasico`, no usa el Oído avanzado aunque esté elegido. */
export async function encender(o: Oyente, clasico = false) {
  if (activo()) return;
  if (pista) apagar();
  sesionDeAudio(true);
  // Los filtros para voz deforman el piano: se piden apagados.
  const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } })
    .catch(e => { sesionDeAudio(false); throw e; });
  try {
    const alOir = (notas: Uint8Array) => {
      if (notas.length) espia?.notas(notas);
      if (marcha) for (const t of notas) t < 128 ? marcha.pedidas++ : marcha.ajenas++;
      // El sonido de la app llega con el mismo retraso que las notas.
      const demora = retraso() - 0.09;
      for (const t of notas) {
        if (prueba) { if (t === prueba.tono) prueba.lista(); else prueba.otra(); }
        else if (t < 128) o.nota(t);
        // Repitió el acorde completo: la que ya estaba bien no es un error.
        else if (o.acertadas?.().includes(t - 128)) continue;
        // Un error solo cuenta si la app estaba callada: podría ser su propio sonido.
        else if (sonoHace() > 1.5 + demora) o.nota(t - 128);
      }
    };
    oidas = alOir;
    if (ajustes.oido === 'avanzado' && !clasico) {
      try {
        const a = await cargarAvanzado();
        if (a.uso > USO_MAXIMO) throw new Error(`Muy lento: ${a.uso}`);
        avanzado = a;
      } catch (e) {
        console.warn(e);
        soltarAvanzado();
        ajustes.oido = 'clasico';
        guardarAjustes();
        alCambiar?.('No pude partir con el Oído avanzado. Sigo con el clásico.');
      }
    }
    // Recién aquí: mientras cargaba lo anterior, el audio pudo hacerse de nuevo.
    let c = contexto();
    for (;;) {
      await c.audioWorklet.addModule('./captura.js');
      if (c === contexto()) break;
      c = contexto();
    }
    oido = new Oido(c.sampleRate);
    if (ajustes.perfil.length) oido.cargar_perfil(new Float32Array(ajustes.perfil));
    const fuente = c.createMediaStreamSource(s);
    // Con la app sonando no se sabe de quién es la nota.
    const mide = buscaTonos<number | undefined>(c.sampleRate, (t, pedida) => { if (sonoHace() > 1) suelta?.suena(pedida, t); }, () => suelta?.pedida());
    const captura = new AudioWorkletNode(c, 'captura', { numberOfOutputs: 0 });
    captura.port.onmessage = ({ data }) => {
      if (crudo) return crudo(data as Float32Array);
      if (!oido) return;
      const llego = performance.now(), largo = (data as Float32Array).length;
      espia?.audio((data as Float32Array).slice()); // copia: el avanzado se lleva el original
      if (suelta && !prueba) mide(data as Float32Array);
      revisar(data as Float32Array);
      anotarBloque(largo, c.sampleRate, llego);
    };
    const revisar = (data: Float32Array) => {
      if (!oido) return;
      const quiere = prueba ? new Uint8Array([prueba.tono]) : o.esperadas().filter(t => sonoHace(t) > 0.6 + retraso() - 0.09);
      if (avanzado) {
        if (avanzado.atraso() < 1) return avanzado.escuchar(data, quiere);
        // Se quedó atrás: por esta vez sigue el clásico.
        soltarAvanzado();
        alCambiar?.('El Oído avanzado se estaba atrasando. Por ahora sigo con el clásico.');
      }
      const suenan = prueba ? [] : [...(o.acertadas?.() ?? []), ...sonando().map(t => t + 128)];
      alOir(oido.escuchar(data, quiere, new Uint8Array(suenan)));
    };
    fuente.connect(captura);
    nodos = [fuente, captura];
    conecta();
    pista = s;
    alVolver();
    // `apagar` no dispara esto: solo una llamada, otra app o el permiso retirado.
    s.getTracks().forEach(t => { t.onended = () => { if (pista !== s) return; apagar(); alCortarse?.(); }; });
  } catch (e) {
    avanzado = undefined;
    s.getTracks().forEach(t => t.stop());
    sesionDeAudio(false);
    throw e;
  }
}

export function apagar() {
  // Primero se suelta el micrófono: cambiar la sesión con él abierto puede dejar mudo al iPhone.
  const habia = !!pista;
  marchaAnterior = resumenMarcha();
  marcha = undefined;
  pista?.getTracks().forEach(t => t.stop());
  nodos.forEach(n => n.disconnect());
  oido?.free();
  oido = avanzado = pista = prueba = oidas = undefined;
  nodos = [];
  if (habia) { sesionDeAudio(false); alVolver(); }
}

/** Teclas para entrenar: Do y Sol repartidos por el piano, hasta nueve. */
export function teclasDeEntrenamiento() {
  const lista: number[] = [];
  for (let t = Math.max(ajustes.grave, 36); t <= Math.min(ajustes.agudo, 96); t++) if (t % 12 === 0 || t % 12 === 7) lista.push(t);
  if (lista.length <= 9) return lista;
  return Array.from({ length: 9 }, (_, i) => lista[Math.round((i * (lista.length - 1)) / 8)]);
}

export function empezarEntrenamiento() { oido?.entrenar(); }

export function pedirTecla(tono: number, otra: () => void) {
  return new Promise<void>(lista => {
    // Deja que se apague la anterior antes de escuchar la siguiente.
    setTimeout(() => { if (pista) prueba = { tono, otra, lista: () => { prueba = undefined; lista(); } }; }, 350);
  });
}

export function guardarEntrenamiento() {
  prueba = undefined;
  if (!oido) return;
  ajustes.perfil = [...oido.terminar_entrenamiento()];
  guardarAjustes();
}

export function cancelarEntrenamiento() {
  prueba = undefined;
  if (!oido || !pista) return;
  // Vuelve al perfil anterior.
  oido.free();
  oido = new Oido(contexto().sampleRate);
  if (ajustes.perfil.length) oido.cargar_perfil(new Float32Array(ajustes.perfil));
}
