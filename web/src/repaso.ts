// Compases que cuestan: se anotan al practicar y vuelven en el reto del día hasta que salen bien.
import { apuntar, guardar, leer } from './guardado';

/** Por canción o lección: compás → [cuánto cuesta, manos con que falló]. */
export interface Dificil { nombre: string; compases: Record<string, [number, number]> }
const dificiles = leer<Record<string, Dificil>>('repaso', {});

export interface Repaso { id: string; nombre: string; desde: number; hasta: number; manos: number }

/** `errores` por compás; solo cuentan los compases [desde, hasta) que alcanzó a tocar. */
export function anotarErrores(id: string, nombre: string, manos: number, errores: number[], desde: number, hasta: number) {
  const d = (dificiles[id] ??= { nombre, compases: {} });
  d.nombre = nombre;
  let superados = 0;
  for (let c = desde; c < hasta; c++) {
    const [antes, manosAntes] = d.compases[c] ?? [0, 0];
    if (errores[c]) d.compases[c] = [Math.min(9, antes + Math.min(3, errores[c])), manos];
    // Cada vez que sale limpio pesa la mitad, hasta olvidarse. Una mano sola no salda lo que falló con las dos.
    else if (antes && (manos & manosAntes) === manosAntes) {
      if (antes < 2) { delete d.compases[c]; superados++; } else d.compases[c] = [Math.floor(antes / 2), manosAntes];
    }
  }
  if (!Object.keys(d.compases).length) delete dificiles[id];
  guardar('repaso', dificiles);
  if (superados) apuntar('repaso', id, nombre, 0, superados);
}

/** El lugar que más cuesta de todo lo tocado, con el compás anterior para tomar vuelo. */
export function masDificil(): Repaso | undefined {
  let [mejor, peso] = [undefined as Repaso | undefined, 1];
  for (const [id, d] of Object.entries(dificiles)) for (const [k, [p, manos]] of Object.entries(d.compases)) {
    if (p <= peso) continue;
    peso = p;
    mejor = { id, nombre: d.nombre, desde: Math.max(0, Number(k) - 1), hasta: Number(k) + 1, manos };
  }
  return mejor;
}

export const conDificiles = () => Object.keys(dificiles);
export function olvidar(id: string) {
  delete dificiles[id];
  guardar('repaso', dificiles);
}
