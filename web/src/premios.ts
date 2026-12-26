// Estrellas, canciones que se abren y medallas. Todo sale del avance guardado; lo ganado no se pierde.
import { CATALOGO, UNIDADES, type Leccion, type Pieza } from './catalogo';
import { ajustes, estrellas, guardar, leer, mejorLeccion, metasCumplidas, pasoRuta, rachaDias } from './guardado';
import { retosCompletos } from './retos';

const LECCIONES = UNIDADES.flatMap(u => u.lecciones);
const hecha = (l: Leccion) => mejorLeccion(l.id) >= 50;

/** Una estrella por tocarla completa paso a paso, otra lenta y otra a tiempo. */
export const PASOS_COMPLETA = ['todo:espera', 'todo:lento', 'todo:ritmo'];
export const estrellasCancion = (id: string) => PASOS_COMPLETA.filter(c => pasoRuta(id, c) >= 80).length;
export const totalEstrellas = () => LECCIONES.reduce((a, l) => a + estrellas(mejorLeccion(l.id)), 0)
  + CATALOGO.reduce((a, p) => a + estrellasCancion(p.id), 0) + metasCumplidas() + retosCompletos();

// ---------- Canciones que se abren ----------

/** El catálogo va de fácil a difícil: ese es el orden en que se abre. */
const GRATIS = { '': 4, cero: 4, algo: 14, lee: 40 };
/** Estrellas para abrir la canción i. Cada una cuesta un poco más que la anterior. */
export function costo(i: number) {
  const k = i - GRATIS[ajustes.nivel] + 1;
  return k <= 0 ? 0 : Math.round(2 * k + (k * k) / 60);
}
const abiertas = new Set(leer<string[]>('abiertas', []));
export const abierta = (id: string) => abiertas.has(id) || !CATALOGO.some(p => p.id === id);
export const costoDe = (id: string) => costo(CATALOGO.findIndex(p => p.id === id));
export const proxima = (): Pieza | undefined => CATALOGO.find(p => !abiertas.has(p.id));

// ---------- Rangos y medallas ----------

const RANGOS: [string, number][] = [['Primeras notas', 0], ['Aprendiz', 12], ['Intérprete', 40], ['Solista', 90], ['Concertista', 150], ['Leyenda del piano', 220]];
export function rango(total = totalEstrellas()) {
  const i = RANGOS.findLastIndex(r => total >= r[1]);
  return { numero: i + 1, nombre: RANGOS[i][0], desde: RANGOS[i][1], siguiente: RANGOS[i + 1] as [string, number] | undefined };
}

export interface Medalla { id: string; signo: string; nombre: string; como: string; van: () => number; de: number }
const canciones = (n: number) => () => CATALOGO.filter(p => estrellasCancion(p.id) >= n).length;
const lecciones = () => LECCIONES.filter(hecha).length;
const actividades = (...tipos: string[]) => () => LECCIONES.filter(l => l.actividad && tipos.includes(l.actividad.tipo) && hecha(l)).length;
export const MEDALLAS: Medalla[] = [
  { id: 'primera', signo: '1', nombre: 'Primer paso', como: 'Pasa tu primera lección', van: lecciones, de: 1 },
  { id: 'unidad', signo: '✓', nombre: 'Unidad completa', como: 'Termina todas las lecciones de una unidad', van: () => Number(UNIDADES.some(u => u.lecciones.every(hecha))), de: 1 },
  { id: 'camino', signo: '⚑', nombre: 'Fin del camino', como: 'Pasa todas las lecciones', van: lecciones, de: LECCIONES.length },
  { id: 'cancion', signo: '♪', nombre: 'Primera canción', como: 'Toca una canción completa', van: canciones(1), de: 1 },
  { id: 'canciones5', signo: '♫', nombre: 'Repertorio', como: 'Toca 5 canciones completas', van: canciones(1), de: 5 },
  { id: 'canciones20', signo: '♬', nombre: 'Gran repertorio', como: 'Toca 20 canciones completas', van: canciones(1), de: 20 },
  { id: 'dominada', signo: '★', nombre: 'Dominada', como: 'Gana las 3 estrellas de una canción', van: canciones(3), de: 1 },
  { id: 'dominadas10', signo: '★10', nombre: 'Diez dominadas', como: 'Gana las 3 estrellas en 10 canciones', van: canciones(3), de: 10 },
  { id: 'perfecta', signo: '100', nombre: 'Sin errores', como: 'Saca 100 % a tiempo', van: () => Number(LECCIONES.some(l => !l.actividad && mejorLeccion(l.id) >= 100) || CATALOGO.some(p => pasoRuta(p.id, 'todo:ritmo') >= 100)), de: 1 },
  { id: 'pulso', signo: '♩', nombre: 'Buen pulso', como: 'Pasa 4 actividades de palmas o tempo', van: actividades('palmas', 'tempo'), de: 4 },
  { id: 'voz', signo: '♭♯', nombre: 'A viva voz', como: 'Pasa 3 actividades cantando', van: actividades('voz'), de: 3 },
  { id: 'lectura', signo: 'ABC', nombre: 'Lector', como: 'Pasa 4 actividades de lectura', van: actividades('leer'), de: 4 },
  { id: 'oido', signo: '♪?', nombre: 'Buen oído', como: 'Pasa 3 dictados', van: actividades('dictado'), de: 3 },
  { id: 'retos7', signo: '✦', nombre: 'Siete retos', como: 'Completa el reto del día 7 veces', van: retosCompletos, de: 7 },
  { id: 'dias3', signo: '3', nombre: 'Tres seguidos', como: 'Practica 3 días seguidos', van: rachaDias, de: 3 },
  { id: 'dias7', signo: '7', nombre: 'Semana completa', como: 'Practica 7 días seguidos', van: rachaDias, de: 7 },
  { id: 'dias30', signo: '30', nombre: 'Un mes al piano', como: 'Practica 30 días seguidos', van: rachaDias, de: 30 },
];
const ganadas = new Set(leer<string[]>('medallas', []));
export const ganada = (id: string) => ganadas.has(id);

let antes = 0;
/** Guarda lo recién ganado y lo devuelve para celebrarlo. */
export function revisar() {
  const total = totalEstrellas();
  const aprendidas = new Set(LECCIONES.filter(hecha).map(l => l.archivo ?? l.id));
  const nuevas = CATALOGO.filter((p, i) => !abiertas.has(p.id) && (total >= costo(i) || aprendidas.has(p.id) || pasoRuta(p.id, 'todo:espera') >= 0));
  const medallas = MEDALLAS.filter(m => !ganadas.has(m.id) && m.van() >= m.de);
  nuevas.forEach(p => abiertas.add(p.id));
  medallas.forEach(m => ganadas.add(m.id));
  if (nuevas.length) guardar('abiertas', [...abiertas]);
  if (medallas.length) guardar('medallas', [...ganadas]);
  const r = { total, sumadas: total - antes, canciones: nuevas, medallas, subio: rango(total).numero > rango(antes).numero };
  antes = total;
  return r;
}
