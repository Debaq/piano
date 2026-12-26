// Sintetizador simple: armónicos con caída tipo cuerda golpeada.
let ctx: AudioContext | undefined;
let salida: AudioNode;
let onda: PeriodicWave;
const activas = new Map<number, (t: number) => void>();

export function activarAudio() {
  if (!ctx) {
    ctx = new AudioContext({ latencyHint: 'interactive' });
    const compresor = ctx.createDynamicsCompressor();
    const ganancia = ctx.createGain();
    ganancia.gain.value = 0.5;
    ganancia.connect(compresor).connect(ctx.destination);
    salida = ganancia;
    onda = ctx.createPeriodicWave(new Float32Array(8), new Float32Array([0, 1, 0.45, 0.22, 0.14, 0.07, 0.05, 0.02]));
  }
  if (ctx.state !== 'running') void ctx.resume();
}

function crear(tono: number, fuerza: number) {
  const c = ctx!;
  const t = c.currentTime;
  const osc = c.createOscillator();
  const filtro = c.createBiquadFilter();
  const vol = c.createGain();
  const hz = 440 * 2 ** ((tono - 69) / 12);
  osc.setPeriodicWave(onda);
  osc.frequency.value = hz;
  filtro.type = 'lowpass';
  filtro.frequency.setValueAtTime(Math.min(hz * 8, 12000), t);
  filtro.frequency.exponentialRampToValueAtTime(hz * 2, t + 1.2);
  vol.gain.setValueAtTime(0, t);
  vol.gain.linearRampToValueAtTime(0.45 * fuerza, t + 0.005);
  vol.gain.setTargetAtTime(0, t + 0.005, 1.1 * 2 ** ((60 - tono) / 24));
  osc.connect(filtro).connect(vol).connect(salida);
  osc.start(t);
  osc.stop(t + 8);
  return (fin: number) => {
    vol.gain.setTargetAtTime(0, fin, 0.07);
    osc.stop(fin + 0.6);
  };
}

export function sonar(tono: number, duracion: number, fuerza = 0.7) {
  if (ctx?.state === 'running') crear(tono, fuerza)(ctx.currentTime + duracion);
}

export function presionar(tono: number, fuerza: number) {
  activarAudio();
  soltar(tono);
  activas.set(tono, crear(tono, fuerza));
}

export function soltar(tono: number) {
  activas.get(tono)?.(ctx!.currentTime);
  activas.delete(tono);
}
