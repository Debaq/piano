import { Oido } from './wasm/motor.js';
import { contexto, sesionDeAudio, sonoHace } from './audio';
import { ajustes, guardarAjustes } from './guardado';

/** Lo que tarda el oído en reconocer una nota, en segundos. */
export const RETRASO = 0.09;

interface Oyente {
  /** Notas que podrían sonar ahora. */
  esperadas(): Uint8Array;
  nota(tono: number): void;
}

let oido: Oido | undefined;
let pista: MediaStream | undefined;
let nodos: AudioNode[] = [];
/** Mientras hay una actividad, el audio va a ella y no al oído del piano. */
let crudo: ((audio: Float32Array) => void) | undefined;
export const oirCrudo = (f?: typeof crudo) => { crudo = f; };
let prueba: { tono: number; lista(): void; otra(): void } | undefined;

export const activo = () => !!pista;
export const nivel = () => oido?.nivel() ?? 0;

export async function encender(o: Oyente) {
  if (pista) return;
  sesionDeAudio(true);
  // Los filtros para voz deforman el piano: se piden apagados.
  const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  try {
    const c = contexto();
    await c.audioWorklet.addModule('./captura.js');
    oido = new Oido(c.sampleRate);
    if (ajustes.perfil.length) oido.cargar_perfil(new Float32Array(ajustes.perfil));
    const fuente = c.createMediaStreamSource(s);
    const captura = new AudioWorkletNode(c, 'captura', { numberOfOutputs: 0 });
    captura.port.onmessage = ({ data }) => {
      if (crudo) return crudo(data as Float32Array);
      if (!oido) return;
      const quiere = prueba ? new Uint8Array([prueba.tono]) : o.esperadas().filter(t => sonoHace(t) > 0.6);
      for (const t of oido.escuchar(data as Float32Array, quiere)) {
        if (prueba) { if (t === prueba.tono) prueba.lista(); else prueba.otra(); }
        else if (t < 128) o.nota(t);
        // Un error solo cuenta si la app estaba callada: podría ser su propio sonido.
        else if (sonoHace() > 1.5) o.nota(t - 128);
      }
    };
    fuente.connect(captura);
    nodos = [fuente, captura];
    pista = s;
  } catch (e) {
    s.getTracks().forEach(t => t.stop());
    sesionDeAudio(false);
    throw e;
  }
}

export function apagar() {
  if (pista) sesionDeAudio(false);
  pista?.getTracks().forEach(t => t.stop());
  nodos.forEach(n => n.disconnect());
  oido?.free();
  oido = pista = prueba = undefined;
  nodos = [];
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
