// Las versiones de una canción: la original, una más fácil y otra con octavas. Las arma el motor (`versiones.rs`).
import type { Motor } from './wasm/motor.js';

export type Version = 0 | 1 | 2;
export const NOMBRE_VERSION = ['Original', 'Fácil', 'Desafío'];
const SUFIJO = ['', '~facil', '~desafio'];
/** Con qué nombre se guarda el avance de cada versión. */
export const claveDe = (id: string, v: Version = 0) => id + SUFIJO[v];
export const partes = (clave: string): [id: string, v: Version] => {
  const v = SUFIJO.findIndex((s, i) => i && clave.endsWith(s));
  return v > 0 ? [clave.slice(0, -SUFIJO[v].length), v as Version] : [clave, 0];
};

export function enVersion(m: Motor, v: Version) {
  if (!v) return m;
  const otra = m.version(v);
  m.free();
  return otra;
}

/** El nivel de cada versión. Solo están las que de verdad cambian y se pueden tocar. */
export function nivelesDe(m: Motor) {
  const mide = (v: Version) => { const x = m.version(v), r = { nivel: x.dificultad(3), tocable: x.tocable() }; x.free(); return r; };
  const [o, f, d] = [mide(0), mide(1), mide(2)];
  const r = new Map<Version, number>();
  if (o.nivel - f.nivel >= 0.5) r.set(1, f.nivel);
  r.set(0, o.nivel);
  if (d.nivel - o.nivel >= 0.4 && d.nivel < 9 && d.tocable >= 0.95) r.set(2, d.nivel);
  return r;
}
