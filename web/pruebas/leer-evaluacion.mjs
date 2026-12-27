// node pruebas/leer-evaluacion.mjs archivo.wav: muestra una evaluación y pasa su sonido por el Oído clásico de este código.
// Si aquí reconoce lo que allá no, el problema es la velocidad del aparato; si tampoco, el sonido o el Oído.
import { readFileSync } from 'node:fs';
import { SRC } from './base.mjs';
const b = readFileSync(process.argv[2]);
if (b.toString('latin1', 0, 4) !== 'RIFF') { console.log(b.toString()); process.exit(); }
let audio, i;
for (let p = 12; p + 8 <= b.length;) {
  const id = b.toString('latin1', p, p + 4), n = b.readUInt32LE(p + 4), d = b.subarray(p + 8, p + 8 + n);
  if (id === 'data') audio = Float32Array.from({ length: n >> 1 }, (_, k) => d.readInt16LE(k * 2) / 32767);
  if (id === 'eval') i = JSON.parse(d.toString());
  p += 8 + n + (n % 2);
}
if (!i) throw new Error('Este WAV no trae la evaluación');
const { sucesos, pasos, medidas, ganancia, ...resto } = i;
console.log(JSON.stringify(resto, null, 1));
const { default: iniciar, Oido } = await import(SRC + 'wasm/motor.js');
await iniciar({ module_or_path: readFileSync(SRC + 'wasm/motor_bg.wasm') });
const oido = new Oido(i.audio.frecuencia), aqui = pasos.map(() => []);
if (i.ajustes.perfil?.length) oido.cargar_perfil(new Float32Array(i.ajustes.perfil));
for (let k = 0; k + 512 <= audio.length; k += 512) {
  const n = pasos.findLastIndex(p => p.muestra <= k), pide = n < 0 ? [] : pasos[n].tonos, faltan = pide.filter(t => !aqui[n].includes(t));
  const notas = oido.escuchar(audio.slice(k, k + 512).map(x => x / ganancia), new Uint8Array(faltan), new Uint8Array(pide.filter(t => !faltan.includes(t))));
  if (n >= 0) aqui[n].push(...notas);
}
console.log('\npide\tallá\taquí\tvolumen\tsobre el ruido\ttardó (ms)');
medidas.forEach((m, k) => console.log([m.tonos, [...m.oidas, ...m.otras.map(t => `(${t})`)], aqui[k].map(t => (t < 128 ? t : `(${t - 128})`)), m.volumen.toFixed(4), `${(m.volumen / (i.ruido || 1e-6)).toFixed(0)}x`, m.tardo ?? '-'].map(x => String(x) || '-').join('\t')));
