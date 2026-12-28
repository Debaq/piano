// Qué salió bien, qué conviene mejorar y con qué ejercicio, a partir de lo que se acaba de tocar.
import type { Motor } from './wasm/motor.js';
import type { Actividad } from './actividades';
import { conCifra, esNegra, nombre } from './teclado';

const RITMO = 1;
export interface Informe {
  /** Paso a paso: porcentaje de intervalos parejos respecto del pulso propio. Falta si hay muy pocas notas. */
  parejo?: number;
  bien: string[];
  mejora: Mejora[];
}
export interface Mejora { texto: string; ejercicio: Ejercicio }
export type Ejercicio =
  | { tipo: 'palmas' | 'leer'; act: Actividad }
  | { tipo: 'compas'; desde: number; hasta: number }
  | { tipo: 'mano'; mano: 1 | 2 }
  | { tipo: 'lamina'; id: string };
export const BOTON: Record<Ejercicio['tipo'], string> = { palmas: 'Aplaudir ese ritmo', leer: 'Practicar esas notas', compas: 'Repetir esa parte', mano: 'Esa mano sola', lamina: 'Ver el dibujo' };

const FIGURA: [number, string][] = [[4, 'r'], [3, 't'], [2, 'b'], [1.5, 'p'], [1, 'n'], [0.5, 'c'], [0.25, 'd']];
const enumerar = (x: (string | number)[]) => (x.length > 1 ? `${x.slice(0, -1).join(', ')} y ${x.at(-1)}` : String(x[0]));
const losCompases = (k: number[]) => { const v = [...k].sort((a, b) => a - b).map(x => x + 1); return `${v.length > 1 ? 'los compases' : 'el compás'} ${enumerar(v)}`; };

/** El ritmo de dos compases para aplaudirlo, dicho dos veces. Nada si no se puede escribir con las figuras de las palmas. */
export function palmasDe(m: Motor, manos: number, compas: number, velocidad: number): Actividad | undefined {
  const notas = m.notas(), negras = m.negras(), c = m.compases(), k = Math.min(compas, Math.max(0, c.length - 3));
  const de = (mano: number) => { const v: number[] = []; for (let i = 0; i < negras.length; i++) if (notas[i * 4 + 3] === mano && notas[i * 4 + 1] > c[k] - 0.01 && notas[i * 4 + 1] < c[k + 2] - 0.01 && !v.some(t => Math.abs(t - notas[i * 4 + 1]) < 0.02)) v.push(notas[i * 4 + 1]); return v; };
  if (c.length < 3) return;
  let i = 0;
  for (; i < negras.length && notas[i * 4 + 1] < c[k] - 0.01; i++);
  const negra = notas[i * 4 + 2] / negras[i], pulsos = (c[k + 1] - c[k]) / negra;
  if (!Number.isFinite(negra) || Math.abs(pulsos - Math.round(pulsos)) > 0.02) return;
  const golpes = (manos & 1 && de(1).length ? de(1) : de(2)).map(t => (t - c[k]) / negra);
  if (golpes.length < 3 || golpes[0] > 0.02) return;
  let ritmo = '';
  for (const [j, t] of golpes.entries()) {
    const largo = (golpes[j + 1] ?? pulsos * 2) - t, f = FIGURA.find(([d]) => Math.abs(d - largo) < 0.03);
    if (!f) return;
    ritmo += f[1];
  }
  return { tipo: 'palmas', ritmo: ritmo + ritmo, compas: Math.round(pulsos), bpm: Math.round(Math.min(96, Math.max(56, (60 / negra) * velocidad * 0.9))) };
}

/** `falladas`: índice de cada nota que se tocó mal o no se tocó. */
export function informar(m: Motor, o: { modo: number; manos: number; velocidad: number; falladas: Set<number>; leyendo: boolean; puntaje: number }): Informe {
  const notas = m.notas(), compases = m.compases(), estados = m.estados(), bien: string[] = [], mejora: Mejora[] = [];
  const enCompas = (i: number) => compases.findLastIndex(c => c <= notas[i * 4 + 1] + 0.01);
  const mias = [...estados.keys()].filter(i => estados[i] === 1 || estados[i] === 2), usa = new Set(mias.map(i => notas[i * 4 + 3]));
  const cuenta = (que: (i: number) => number) => { const v = new Map<number, number>(); for (const i of o.falladas) v.set(que(i), (v.get(que(i)) ?? 0) + 1); return [...v].sort((a, b) => b[1] - a[1]); };
  const aplaudir = (k: number): Ejercicio => { const act = palmasDe(m, o.manos, k, o.velocidad); return act ? { tipo: 'palmas', act } : { tipo: 'compas', desde: Math.max(0, k - 1), hasta: k + 1 }; };

  // El ritmo.
  let parejo: number | undefined, ritmo: Mejora | undefined;
  if (o.modo === RITMO) {
    const d = m.desfases(), dadas = mias.filter(i => estados[i] === 1), antes = dadas.filter(i => d[i] < 0), despues = dadas.filter(i => d[i] > 0), corridas = antes.length + despues.length;
    if (dadas.length >= 8) {
      if (corridas < dadas.length * 0.25) bien.push('Vas justo con el pulso.');
      else {
        const lado = despues.length >= 2 * antes.length ? despues : antes.length >= 2 * despues.length ? antes : undefined;
        const por = new Map<number, number>();
        for (const i of lado ?? [...antes, ...despues]) por.set(enCompas(i), (por.get(enCompas(i)) ?? 0) + 1);
        const peores = [...por].sort((a, b) => b[1] - a[1]).slice(0, 2).map(x => x[0]);
        ritmo = { texto: `${lado === despues ? 'Tiendes a llegar tarde' : lado === antes ? 'Tiendes a adelantarte' : 'Unas notas llegan antes y otras después'}, sobre todo en ${losCompases(peores)}.`, ejercicio: aplaudir(peores[0]) };
      }
    }
  } else {
    const [p, ...donde] = m.pulso();
    parejo = p;
    // Mientras busca las teclas no se le habla del ritmo.
    if (p >= 80) bien.push(donde.length ? 'El ritmo te salió casi todo parejo.' : 'El ritmo te salió parejo.');
    if (donde.length && o.puntaje >= 70) ritmo = { texto: `El ritmo cambia en ${losCompases(donde.slice(0, 2))}.`, ejercicio: aplaudir(donde[0]) };
  }

  if (mias.length >= 4 && !o.falladas.size) bien.unshift('Todas las notas, sin equivocarte.');
  else if (o.puntaje >= 90) bien.unshift('Casi todas las notas a la primera.');

  // Las notas: primero lo más concreto.
  const porMano = cuenta(i => notas[i * 4 + 3]), [peorCompas] = cuenta(enCompas);
  if (usa.size > 1 && o.falladas.size >= 4 && porMano[0][1] >= o.falladas.size * 0.75) {
    const mano = porMano[0][0] as 1 | 2;
    mejora.push({ texto: `La mano ${mano === 1 ? 'derecha' : 'izquierda'} es la que más se enreda.`, ejercicio: { tipo: 'mano', mano } });
  }
  const tonos = cuenta(i => notas[i * 4]).filter(x => x[1] >= 2).slice(0, 2).map(x => x[0]);
  if (tonos.length) {
    const lista = [...new Set(tonos.map(t => nombre(t, m.bemoles())))], graves = tonos[0] < 60;
    // Para leerlas se mezclan con sus vecinas del mismo pentagrama.
    const vecinas = [...new Set(tonos.filter(t => t < 60 === graves).flatMap(t => [t - 4, t - 3, t - 2, t - 1, t, t + 1, t + 2, t + 3, t + 4]))].filter(t => (!esNegra(t) || tonos.includes(t)) && (graves ? t >= 41 && t < 60 : t >= 60 && t <= 81));
    mejora.push({ texto: `Se te ${lista.length > 1 ? 'escapan' : 'escapa'} el ${enumerar(lista).replace(' y ', ' y el ')}.`, ejercicio: o.leyendo && vecinas.length > 2 ? { tipo: 'leer', act: { tipo: 'leer', notas: vecinas, cuantas: 10 } } : { tipo: 'lamina', id: tonos.some(esNegra) ? (m.bemoles() ? 'bemol' : 'sostenido') : 'teclas' } });
  }
  if (ritmo) o.puntaje >= 80 ? mejora.unshift(ritmo) : mejora.push(ritmo);
  if (peorCompas?.[1] >= 2) mejora.push({ texto: `Lo más difícil fue ${losCompases([peorCompas[0]])}.`, ejercicio: { tipo: 'compas', desde: Math.max(0, peorCompas[0] - 1), hasta: peorCompas[0] + 1 } });
  return { parejo, bien: bien.slice(0, 2).map(conCifra), mejora: mejora.slice(0, 2).map(x => ({ ...x, texto: conCifra(x.texto) })) };
}
