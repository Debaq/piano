// Piano grabado (Salamander Grand), una muestra cada media octava. Mientras carga, suena un sintetizador.
import { ajustes } from './guardado';

const archivos = import.meta.glob<string>('./sonidos/*.mp3', { query: '?url', import: 'default', eager: true });
const GRADO: Record<string, number> = { C: 0, Ds: 3, A: 9 };
const muestras = new Map<number, AudioBuffer>();
const activas = new Map<number, (t: number) => void>();
let ctx: AudioContext | undefined;
let salida: GainNode;

/** En iPhone, pide sonar aunque el teléfono esté en silencio (iOS 16.4 o posterior). */
export function sesionDeAudio(conMicrofono: boolean) {
  const a = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
  if (a) a.type = conMicrofono ? 'play-and-record' : 'playback';
}

export function activarAudio() {
  if (!ctx) {
    ctx = new AudioContext({ latencyHint: 'interactive' });
    salida = ctx.createGain();
    ponerVolumen();
    salida.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
    void cargar(ctx);
  }
  if (ctx.state !== 'running') void ctx.resume();
}

export function contexto() {
  activarAudio();
  return ctx!;
}

// Cuándo sonó cada tono por el parlante, para que el micrófono no lo confunda con el piano.
const sonadas = new Map<number, number>();
let ultima = -99;
const anotarSonido = (tono: number, hasta: number) => { sonadas.set(tono, hasta); ultima = Math.max(ultima, hasta); };
/** Segundos desde que la app dejó de tocar ese tono, o cualquiera. */
export const sonoHace = (tono?: number) => (ctx?.currentTime ?? 0) - (tono === undefined ? ultima : sonadas.get(tono) ?? -99);

export const ponerVolumen = () => { if (ctx) salida.gain.value = ajustes.volumen; };

async function cargar(c: AudioContext) {
  await Promise.all(Object.entries(archivos).map(async ([ruta, url]) => {
    const [, nota, octava] = /(\w+?)(\d)\.mp3$/.exec(ruta)!;
    try {
      const datos = await (await fetch(url)).arrayBuffer();
      muestras.set((Number(octava) + 1) * 12 + GRADO[nota], await c.decodeAudioData(datos));
    } catch (e) { console.warn('Sonido no disponible', nota, octava, e); }
  }));
}

function crear(tono: number, fuerza: number) {
  const c = ctx!;
  const t = c.currentTime;
  const vol = c.createGain();
  vol.connect(salida);
  let cercana = -1;
  for (const m of muestras.keys()) if (cercana < 0 || Math.abs(m - tono) < Math.abs(cercana - tono)) cercana = m;
  let fuente: AudioScheduledSourceNode;
  if (cercana >= 0) {
    const f = c.createBufferSource();
    f.buffer = muestras.get(cercana)!;
    f.playbackRate.value = 2 ** ((tono - cercana) / 12);
    vol.gain.value = 1.6 * fuerza ** 1.4;
    fuente = f;
    f.connect(vol);
  } else {
    const o = c.createOscillator();
    o.type = 'triangle';
    o.frequency.value = 440 * 2 ** ((tono - 69) / 12);
    vol.gain.setValueAtTime(0.4 * fuerza, t);
    vol.gain.setTargetAtTime(0, t, 0.7);
    fuente = o;
    o.connect(vol);
  }
  fuente.start(t);
  fuente.stop(t + 6);
  return (fin: number) => {
    vol.gain.setTargetAtTime(0, fin, 0.09);
    fuente.stop(fin + 0.7);
  };
}

export function sonar(tono: number, duracion: number, fuerza = 0.6) {
  if (ctx?.state !== 'running') return;
  anotarSonido(tono, ctx.currentTime + duracion);
  crear(tono, fuerza)(ctx.currentTime + duracion);
}

export function presionar(tono: number, fuerza: number) {
  activarAudio();
  soltar(tono);
  activas.set(tono, crear(tono, fuerza));
  anotarSonido(tono, ctx!.currentTime + 0.3);
}

export function soltar(tono: number) {
  activas.get(tono)?.(ctx!.currentTime);
  activas.delete(tono);
}

export function clic(fuerte: boolean) {
  if (ctx?.state !== 'running') return;
  const t = ctx.currentTime;
  ultima = Math.max(ultima, t - 1.2);
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.frequency.value = fuerte ? 1760 : 1175;
  g.gain.setValueAtTime(fuerte ? 0.35 : 0.2, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
  o.connect(g).connect(salida);
  o.start(t);
  o.stop(t + 0.07);
}

/** Una palma, para mostrar un ritmo. */
export function palma() {
  if (ctx?.state !== 'running') return;
  const t = ctx.currentTime;
  const datos = ctx.createBuffer(1, ctx.sampleRate * 0.12, ctx.sampleRate);
  const x = datos.getChannelData(0);
  for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * Math.exp((-i / ctx.sampleRate) * 45);
  const f = ctx.createBufferSource();
  f.buffer = datos;
  const filtro = ctx.createBiquadFilter();
  Object.assign(filtro, { type: 'bandpass' });
  filtro.frequency.value = 1500;
  filtro.Q.value = 0.8;
  f.connect(filtro).connect(salida);
  f.start(t);
  anotarSonido(-1, t + 0.12);
}
