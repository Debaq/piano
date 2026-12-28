// Evaluar el nivel: un trozo por etapa, de fácil a difícil. Cada uno que sale da la etapa por sabida y paga un paquete de teclas.
import { LECCIONES, UNIDADES, type Leccion } from './camino';
import { guardar, leer, mejorLeccion } from './guardado';

export interface Prueba { archivo: string; tramo: [number, number]; /** Teclas al pasarla. */ blancas: number; negras: number }
/** La sexta etapa no se evalúa: se toca. */
export const PRUEBAS: Prueba[] = [
  { archivo: 'claro-de-la-luna', tramo: [0, 8], blancas: 60, negras: 2 },
  { archivo: 'mananitas', tramo: [0, 8], blancas: 80, negras: 3 },
  { archivo: 'minueto', tramo: [0, 8], blancas: 100, negras: 4 },
  { archivo: 'mozart', tramo: [0, 8], blancas: 120, negras: 5 },
  { archivo: 'arabesca', tramo: [0, 10], blancas: 140, negras: 6 },
];
/** Velocidad de la prueba, y cuántas veces más lento se puede ir: encontrar las teclas una por una no es saberla. */
export const PASO = 0.7, HOLGURA = 2;
/** Porcentaje de notas que llegan con el pulso propio. Es más blando que el de las notas: se está leyendo por primera vez. */
export const PAREJO = 60;
/** Qué faltó para pasar, si algo faltó. */
export const falta = (puntaje: number, tardo: number, dura: number, parejo = 100) => puntaje < 80 ? 'notas' : tardo > (dura / PASO) * HOLGURA ? 'lento' : parejo < PAREJO ? 'ritmo' : undefined;

const d = { etapa: 0, blancas: 0, negras: 0, ...leer('nivelacion', {}) };
const ETAPA = new Map(UNIDADES.flatMap(u => u.lecciones.map(l => [l, u.etapa] as const)));
export const etapaSabida = () => d.etapa;
export const teclasDeNivel = () => ({ blancas: d.blancas, negras: d.negras });
/** Ya no hace falta pasar por ella: la aprobó, o es de una etapa que demostró saber. */
export const pasada = (l: Leccion, sabida = d.etapa, puntaje = mejorLeccion(l.id)) => puntaje >= 50 || ETAPA.get(l)! <= sabida;

/** Da por sabidas las etapas hasta `n`. Cada una paga una sola vez, y no paga la que ya terminó lección por lección. */
export function convalidar(n: number) {
  for (let e = d.etapa + 1; e <= n; e++) {
    if (LECCIONES.every(l => ETAPA.get(l) !== e || mejorLeccion(l.id) >= 50)) continue;
    d.blancas += PRUEBAS[e - 1].blancas;
    d.negras += PRUEBAS[e - 1].negras;
  }
  d.etapa = Math.max(d.etapa, n);
  guardar('nivelacion', d);
}

// ---------- Lecciones a medias ----------

const medias = leer<Record<string, number>>('medias', {});
/** Compás donde quedó una lección que dejó a medias, contando desde cero. */
export const mediaDe = (l: Leccion): number | undefined => medias[l.id];
export function guardarMedia(l: Leccion, compas?: number) {
  if (medias[l.id] === compas) return;
  if (compas) medias[l.id] = compas; else delete medias[l.id];
  guardar('medias', medias);
}
