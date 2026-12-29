// Piano grabado (Salamander Grand), una muestra cada media octava. Mientras carga, suena un sintetizador.
import { ajustes } from './guardado';

const archivos = import.meta.glob<string>('./sonidos/*.mp3', { query: '?url', import: 'default', eager: true });
const GRADO: Record<string, number> = { C: 0, Ds: 3, A: 9 };
const muestras = new Map<number, AudioBuffer>();
const activas = new Map<number, (t: number) => void>();
let ctx: AudioContext | undefined;
let salida: GainNode;
/** La música, y aparte lo que solo guía, como el metrónomo: eso no va en la grabación. */
let mezcla: GainNode, guia: GainNode;
/** Donde se graba lo que toca la app, si se está grabando. */
let toma: AudioNode | undefined;
export function enToma(n?: AudioNode) {
  if (toma && toma.context === ctx) mezcla.disconnect(toma);
  toma = n;
  if (n) mezcla.connect(n);
}
/** Cuánto tarda en apagarse una nota al soltarla. Largo, hace de pedal para quien no tiene. */
let cola = 0.09;
export const resonar = (si: boolean) => { cola = si ? 0.55 : 0.09; };

// A veces el audio parte trabado, o queda así al volver de una llamada o cambiar de audífonos: dice que suena,
// pero su reloj no avanza. Se nota mirando el reloj, y la única salida es hacerlo de nuevo.
const PLAZO = 1500;
let vigia = 0;
let alRehacer: (() => void) | undefined;
/** Avisa que el audio se hizo de nuevo: lo que estaba conectado al anterior ya no sirve. */
export const siSeRehace = (f: typeof alRehacer) => { alRehacer = f; };
function vigilar() {
  if (vigia || !ctx) return;
  const c = ctx, desde = c.currentTime;
  vigia = window.setTimeout(() => {
    vigia = 0;
    if (c === ctx && !document.hidden && c.currentTime === desde) rehacer();
  }, PLAZO);
}
function rehacer() {
  const viejo = ctx;
  ctx = toma = undefined;
  activas.clear();
  flotan.clear();
  // El reloj parte de cero: lo anotado con el anterior no vale.
  sonadas.clear();
  ultima = -99;
  void viejo?.close().catch(() => {});
  activarAudio();
  alRehacer?.();
}
/** Todo toque despierta el sonido, y no solo los botones que lo usan: el navegador solo lo permite ahí. */
function despertar() {
  activarAudio();
  vigilar();
}
for (const e of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, despertar, { capture: true, passive: true });
/** Al volver a la app o al cambiar el micrófono, si ya había sonado. */
export const alVolver = () => { if (ctx && !document.hidden) despertar(); };
document.addEventListener('visibilitychange', alVolver);
addEventListener('pageshow', alVolver);
/** Si puede sonar ahora. Si no, lo intenta para la próxima. */
function listo() {
  if (ctx?.state === 'running') return true;
  if (ctx) activarAudio();
  return false;
}

/** En iPhone, pide sonar aunque el teléfono esté en silencio (iOS 16.4 o posterior). */
let oyendo = false;
export function sesionDeAudio(conMicrofono: boolean) {
  oyendo = conMicrofono;
  const a = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
  if (a) a.type = conMicrofono ? 'play-and-record' : 'playback';
}

export function activarAudio() {
  if (!ctx) {
    ctx = new AudioContext({ latencyHint: 'interactive' });
    salida = ctx.createGain();
    mezcla = ctx.createGain();
    guia = ctx.createGain();
    mezcla.connect(salida);
    guia.connect(salida);
    ponerVolumen();
    salida.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
    void cargar(ctx);
    // En iPhone, una llamada o el micrófono lo interrumpen sin que nadie toque la pantalla.
    const c = ctx;
    c.onstatechange = () => { if (c === ctx && c.state !== 'running' && c.state !== 'closed') alVolver(); };
  }
  if (ctx.state !== 'running') void ctx.resume().catch(() => {});
}

export function contexto() {
  activarAudio();
  return ctx!;
}

// Cuándo sonó cada tono por el parlante, para que el micrófono no lo confunda con el piano.
const sonadas = new Map<number, number>();
let ultima = -99;
const anotarSonido = (tono: number, hasta: number) => { sonadas.set(tono, hasta); ultima = Math.max(ultima, hasta); };
/** Tonos de la app que todavía pueden oírse por el parlante. */
export const sonando = () => [...sonadas.keys()].filter(t => t >= 0 && sonoHace(t) < 0.6);
/** Segundos desde que la app dejó de tocar ese tono, o cualquiera. */
export const sonoHace = (tono?: number) => (ctx?.currentTime ?? 0) - (tono === undefined ? ultima : sonadas.get(tono) ?? -99);

export const ponerVolumen = () => { if (ctx) salida.gain.value = ajustes.volumen; };

async function cargar(c: AudioContext) {
  await Promise.all(Object.entries(archivos).map(async ([ruta, url]) => {
    const [, nota, octava] = /(\w+?)(\d)\.mp3$/.exec(ruta)!;
    const tono = (Number(octava) + 1) * 12 + GRADO[nota];
    if (muestras.has(tono)) return;
    try {
      const datos = await (await fetch(url)).arrayBuffer();
      muestras.set(tono, await c.decodeAudioData(datos));
    } catch (e) { console.warn('Sonido no disponible', nota, octava, e); }
  }));
}

/** Otros sonidos, hechos aquí mismo: parciales [razón, volumen, cuánto tarda en apagarse; 0 si se sostiene]. */
interface Timbre { onda: OscillatorType; parciales: [number, number, number][]; golpe?: [razon: number, indice: number] }
const TIMBRES: Record<string, Timbre> = {
  'sonido-caja': { onda: 'sine', parciales: [[1, 0.5, 0.7], [3, 0.12, 0.35], [6.27, 0.1, 0.12]] },
  'sonido-electrico': { onda: 'sine', parciales: [[1, 0.5, 0.9], [2, 0.08, 0.5]], golpe: [1, 1.8] },
  'sonido-organo': { onda: 'sine', parciales: [[1, 0.24, 0], [2, 0.15, 0], [3, 0.08, 0], [4, 0.06, 0]] },
  'sonido-8bits': { onda: 'square', parciales: [[1, 0.16, 0.5]] },
  'sonido-campanas': { onda: 'sine', parciales: [[1, 0.36, 1.2], [2.76, 0.16, 0.7], [5.4, 0.09, 0.3]] },
};
let timbre: Timbre | undefined;
export const ponerTimbre = (id?: string) => { timbre = TIMBRES[id ?? '']; };

function crearTimbre({ onda, parciales, golpe }: Timbre, tono: number, fuerza: number, donde: AudioNode) {
  const c = ctx!, t = c.currentTime, f = 440 * 2 ** ((tono - 69) / 12);
  const vol = c.createGain();
  vol.gain.setValueAtTime(0, t);
  // Parejo con el piano grabado, que suena más bajo que un oscilador.
  vol.gain.linearRampToValueAtTime(0.42 * fuerza, t + 0.006);
  vol.connect(donde);
  const osc = parciales.filter(([r]) => f * r < 12_000).map(([r, v, tau]) => {
    const o = c.createOscillator(), g = c.createGain();
    o.type = onda;
    o.frequency.value = f * r;
    g.gain.setValueAtTime(v, t);
    if (tau) g.gain.setTargetAtTime(0, t, tau);
    o.connect(g).connect(vol);
    return o;
  });
  if (golpe) {
    const m = c.createOscillator(), g = c.createGain();
    m.frequency.value = f * golpe[0];
    g.gain.setValueAtTime(f * golpe[1], t);
    g.gain.setTargetAtTime(f * 0.15, t, 0.18);
    m.connect(g).connect(osc[0].frequency);
    osc.push(m);
  }
  for (const o of osc) { o.start(t); o.stop(t + 6); }
  return (fin: number) => {
    vol.gain.setTargetAtTime(0, fin, cola);
    for (const o of osc) o.stop(fin + 7 * cola);
  };
}

function crear(tono: number, fuerza: number, donde: AudioNode = mezcla) {
  if (timbre) return crearTimbre(timbre, tono, fuerza, donde);
  const c = ctx!;
  const t = c.currentTime;
  const vol = c.createGain();
  vol.connect(donde);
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
    vol.gain.setTargetAtTime(0, fin, cola);
    fuente.stop(fin + 7 * cola);
  };
}

export function sonar(tono: number, duracion: number, fuerza = 0.6) {
  if (!ctx || !listo()) return;
  anotarSonido(tono, ctx.currentTime + duracion);
  crear(tono, fuerza)(ctx.currentTime + duracion);
}

/** `callada`: el piano ya suena solo, así que va nada más que a la grabación. */
export function presionar(tono: number, fuerza: number, callada = false) {
  if (callada && !toma) return;
  activarAudio();
  soltar(tono);
  flotan.get(tono)?.(ctx!.currentTime);
  flotan.delete(tono);
  activas.set(tono, crear(tono, fuerza, callada ? toma : mezcla));
  if (!callada) anotarSonido(tono, ctx!.currentTime + 0.3);
}

/** Con el pedal pisado, lo que se suelta sigue sonando. */
let pisado = false;
const flotan = new Map<number, (t: number) => void>();
export function pedal(bajo: boolean) {
  pisado = bajo;
  if (bajo) return;
  for (const callar of flotan.values()) callar(ctx!.currentTime);
  flotan.clear();
}

export function soltar(tono: number) {
  const callar = activas.get(tono);
  if (pisado && callar) {
    flotan.set(tono, callar);
    activas.delete(tono);
    return;
  }
  activas.get(tono)?.(ctx!.currentTime);
  activas.delete(tono);
}

type Golpe = (c: AudioContext, t: number, fuerte: boolean) => void;
/** Un tono que se apaga: [frecuencia, volumen, segundos, y a qué frecuencia llega]. */
function golpe(c: AudioContext, t: number, f: number, v: number, dura: number, hasta = f, onda: OscillatorType = 'sine') {
  const o = c.createOscillator(), g = c.createGain();
  o.type = onda;
  o.frequency.setValueAtTime(f, t);
  if (hasta !== f) o.frequency.exponentialRampToValueAtTime(hasta, t + dura * 0.6);
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dura);
  o.connect(g).connect(guia);
  o.start(t);
  o.stop(t + dura + 0.01);
}
const METRONOMOS: Record<string, Golpe> = {
  'metronomo-madera': (c, t, fuerte) => { golpe(c, t, fuerte ? 1250 : 880, fuerte ? 0.5 : 0.32, 0.07, undefined, 'triangle'); golpe(c, t, fuerte ? 2700 : 1900, 0.1, 0.03); },
  'metronomo-campanilla': (c, t, fuerte) => { const f = fuerte ? 2093 : 1568; golpe(c, t, f, fuerte ? 0.26 : 0.15, 0.4); golpe(c, t, f * 2.76, fuerte ? 0.09 : 0.04, 0.2); },
  'metronomo-gotas': (c, t, fuerte) => golpe(c, t, fuerte ? 700 : 480, fuerte ? 0.45 : 0.3, 0.12, fuerte ? 1900 : 1300),
  'metronomo-tambor': (c, t, fuerte) => { golpe(c, t, fuerte ? 170 : 330, fuerte ? 0.8 : 0.35, fuerte ? 0.22 : 0.09, fuerte ? 55 : 190); golpe(c, t, fuerte ? 900 : 1500, 0.1, 0.02, undefined, 'triangle'); },
};
let metronomo: Golpe | undefined;
export const ponerMetronomo = (id?: string) => { metronomo = METRONOMOS[id ?? '']; };

/** `cual`: para probar uno sin dejarlo puesto. */
export function clic(fuerte: boolean, cual?: string) {
  if (!ctx || !listo()) return;
  // Escuchando por micrófono va el pitido de siempre: es el que el Oído sabe distinguir de una palma o del piano.
  const suyo = cual ? METRONOMOS[cual] : oyendo ? undefined : metronomo;
  if (suyo) return suyo(ctx, ctx.currentTime, fuerte);
  const t = ctx.currentTime;
  ultima = Math.max(ultima, t - 1.2);
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.frequency.value = fuerte ? 1760 : 1175;
  g.gain.setValueAtTime(fuerte ? 0.35 : 0.2, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
  o.connect(g).connect(guia);
  o.start(t);
  o.stop(t + 0.07);
}

/** Una palma, para mostrar un ritmo. */
export function palma() {
  if (!ctx || !listo()) return;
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
  f.connect(filtro).connect(mezcla);
  f.start(t);
  anotarSonido(-1, t + 0.12);
}
