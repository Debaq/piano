// Crea los audios que oye el micrófono de mentira, desde los sonidos de la app. Requiere ffmpeg.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { SALIDA, SRC } from './base.mjs';

mkdirSync(SALIDA + 'crudo', { recursive: true });
const M = {};
for (const f of readdirSync(SRC + 'sonidos').filter(f => f.endsWith('.mp3'))) {
  const [, letra, octava] = f.match(/^(A|C|Ds)(\d)/), tono = 12 * (Number(octava) + 1) + { C: 0, Ds: 3, A: 9 }[letra];
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `${SRC}sonidos/${f}`, '-t', '3', '-ac', '1', '-ar', '48000', '-f', 'f32le', `${SALIDA}crudo/${tono}.f32`]);
  const b = readFileSync(`${SALIDA}crudo/${tono}.f32`);
  M[tono] = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
}
function wav(nombre, tonos, paso = 1.1) {
  const x = new Float32Array(Math.round(48000 * paso * tonos.length)), n = 48000;
  tonos.forEach((t, i) => {
    const c = Object.keys(M).map(Number).reduce((a, b) => (Math.abs(b - t) < Math.abs(a - t) ? b : a)), r = 2 ** ((t - c) / 12), a = M[c];
    for (let k = 0; k < n; k++) { const p = k * r, q = Math.floor(p), j = Math.round(i * paso * 48000) + k; if (q + 1 >= a.length || j >= x.length) break; x[j] += (a[q] * (1 - p + q) + a[q + 1] * (p - q)) * Math.min(1, (n - k) / 4800); }
  });
  const b = Buffer.alloc(44 + x.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(48000, 24); b.writeUInt32LE(96000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40);
  x.forEach((v, i) => b.writeInt16LE(Math.trunc(Math.max(-1, Math.min(1, v * 1.6)) * 32000), 44 + i * 2));
  writeFileSync(`${SALIDA}${nombre}.wav`, b);
}
wav('entrena', [36, 43, 55, 60, 67, 72, 84, 91, 96]);
wav('do', [60]);
wav('mal', [62]);
