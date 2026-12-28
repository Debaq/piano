// Estrellas, canciones que se abren y medallas. Todo sale del avance guardado; lo ganado no se pierde.
import { firmes, melodiasLeidas, nivelLectura } from './lectura-datos';
import { conciertos, marca, vecesJugado } from './juegos-datos';
import { ETAPAS, LECCIONES, UNIDADES, guiaDe, siguienteDe, type Leccion } from './camino';
import { CATALOGO, type Pieza } from './catalogo';
import type { Forma } from './coleccion';
import { ELENCO, QUIENES, type Quien } from './elenco';
import { pasada } from './nivelacion';
import { claveDe } from './versiones';
import { ajustes, diasPracticados, estrellas, guardar, leer, mejorLeccion, metasCumplidas, pasoRuta, rachaDias } from './guardado';
import { retosCompletos } from './retos';

export const hecha = (l: Leccion) => mejorLeccion(l.id) >= 50;

/** Una estrella por tocarla completa paso a paso, otra lenta y otra a tiempo, en cualquiera de sus versiones. */
export const PASOS_COMPLETA = ['todo:espera', 'todo:lento', 'todo:ritmo'];
export const estrellasCancion = (id: string) => PASOS_COMPLETA.filter(c => ([0, 1, 2] as const).some(v => pasoRuta(claveDe(id, v), c) >= 80)).length;
/** Canciones tocadas a tiempo en Desafío. */
export const desafioHecho = (id: string) => pasoRuta(claveDe(id, 2), 'todo:ritmo') >= 80;
export const desafios = () => CATALOGO.filter(p => desafioHecho(p.id)).length;
export const totalEstrellas = () => LECCIONES.reduce((a, l) => a + estrellas(mejorLeccion(l.id)), 0)
  + CATALOGO.reduce((a, p) => a + estrellasCancion(p.id), 0) + metasCumplidas() + retosCompletos();

// ---------- Canciones que se abren ----------

/** El catálogo va de fácil a difícil: ese es el orden en que se abre. */
const GRATIS = { '': 4, cero: 4, algo: 14, lee: 40 };
/** Estrellas para abrir la canción i. Cada una cuesta un poco más que la anterior. */
export function costo(i: number) {
  const k = i - GRATIS[ajustes.nivel] + 1;
  return k <= 0 ? 0 : Math.round(2 * k + (k * k) / 16);
}
const abiertas = new Set(leer<string[]>('abiertas', []));
export const abierta = (id: string) => abiertas.has(id) || !CATALOGO.some(p => p.id === id);
export function abrirCancion(id: string) { abiertas.add(id); guardar('abiertas', [...abiertas]); }
export const costoDe = (id: string) => costo(CATALOGO.findIndex(p => p.id === id));
export const proxima = (): Pieza | undefined => CATALOGO.find(p => !abiertas.has(p.id));

// ---------- Rangos y medallas ----------

export const RANGOS: [string, number][] = [
  ['Primeras notas', 0], ['Dedo curioso', 5], ['Aprendiz', 12], ['Pulso firme', 22], ['Dos manos', 34], ['Lector de pentagramas', 48], ['Amigo de los acordes', 64],
  ['Intérprete', 82], ['Paseante de escalas', 102], ['Caballero de las negras', 124], ['Solista de salón', 148], ['Narrador de melodías', 174], ['Bailarín de minuetos', 202],
  ['Alma de blues', 232], ['Solista', 264], ['Dedos de seda', 298], ['Domador de arpegios', 334], ['Arquitecto de fugas', 372], ['Pianista de medianoche', 412],
  ['Concertista', 454], ['Señor del pedal', 498], ['Voz del romanticismo', 544], ['Pintor de sonidos', 592], ['Rey del ragtime', 642], ['Virtuoso', 694],
  ['Gran virtuoso', 750], ['Maestro', 810], ['Gran maestro', 880], ['Inmortal', 960], ['Leyenda del piano', 1050],
];
export const CUANTOS_RANGOS = RANGOS.length;
export function rango(total = totalEstrellas()) {
  const i = RANGOS.findLastIndex(r => total >= r[1]);
  return { numero: i + 1, nombre: RANGOS[i][0], desde: RANGOS[i][1], siguiente: RANGOS[i + 1] as [string, number] | undefined };
}

/** Lección que toca ahora. */
const saltadas = new Set(leer<string[]>('saltadas', []));
/** La deja para más adelante: deja de ser la que toca, sin darse por aprendida. */
export function dejarParaDespues(l: Leccion) { saltadas.add(l.id); guardar('saltadas', [...saltadas]); }
export const siguienteLeccion = () => siguienteDe(l => pasada(l) || saltadas.has(l.id), ajustes.nivel) ?? LECCIONES.find(l => !pasada(l)) ?? LECCIONES.find(l => !hecha(l));

// ---------- Amistades ----------

/** Lecciones, retos o días para cada grado. Pausa tiene pocas: con ella basta hacerlas todas. */
const gradosDe = (q: Quien) => [3, 8, q === 'pausa' ? 12 : 15];
export const NOMBRE_AMISTAD = ['Por conocer', 'Conocidos', 'Amigos', 'Inseparables'];
/** Lo vivido con cada uno: sus lecciones; con Chispa, los retos; con Memo, los días de práctica. */
export const vivido = (q: Quien) => (q === 'chispa' ? retosCompletos() : q === 'memo' ? diasPracticados() : LECCIONES.filter(l => guiaDe(l) === q && hecha(l)).length);
export function amistad(q: Quien) {
  const van = vivido(q);
  const grados = gradosDe(q);
  const nivel = grados.filter(n => van >= n).length;
  return { van, nivel, nombre: NOMBRE_AMISTAD[nivel], siguiente: grados[nivel] as number | undefined };
}

// ---------- Medallas ----------

/** `forma` y `grado`: qué objeto de colección es y cuán vistoso. */
export interface Medalla { id: string; forma: Forma; grado: number; nombre: string; como: string; grupo: string; van: () => number; de: number; quien?: Quien }
const canciones = (n: number) => () => CATALOGO.filter(p => estrellasCancion(p.id) >= n).length;
const lecciones = () => LECCIONES.filter(hecha).length;
export const unidadesListas = () => UNIDADES.filter(u => u.lecciones.every(hecha)).length;
const actividades = (...tipos: string[]) => () => LECCIONES.filter(l => l.actividad && tipos.includes(l.actividad.tipo) && hecha(l)).length;
const perfectas = () => LECCIONES.filter(l => !l.actividad && mejorLeccion(l.id) >= 100).length + CATALOGO.filter(p => pasoRuta(p.id, 'todo:ritmo') >= 100).length;
/** Una familia de medallas: la misma meta, cada vez más lejos. */
const serie = (grupo: string, forma: Forma, van: () => number, como: (n: number) => string, lista: [string, string, number][], quien?: Quien): Medalla[] =>
  lista.map(([id, nombre, de], grado) => ({ id, nombre, de, van, grupo, forma, grado, quien, como: como(de) }));

export const MEDALLAS: Medalla[] = [
  ...serie('El camino', 'pin', lecciones, n => (n === 1 ? 'Pasa tu primera lección' : n === LECCIONES.length ? 'Pasa todas las lecciones' : `Pasa ${n} lecciones`), [
    ['primera', 'Primer paso', 1], ['lecciones5', 'Cinco dedos', 5], ['lecciones10', 'Con ganas', 10], ['lecciones25', 'En marcha', 25], ['lecciones50', 'Medio centenar', 50],
    ['lecciones100', 'Cien lecciones', 100], ['lecciones150', 'Sin mirar atrás', 150], ['lecciones200', 'Doscientas', 200], ['lecciones300', 'Trescientas', 300], ['camino', 'Fin del camino', LECCIONES.length]]),
  ...serie('El camino', 'estampilla', unidadesListas, n => (n === 1 ? 'Termina todas las lecciones de una unidad' : `Termina ${n} unidades`), [
    ['unidad', 'Unidad completa', 1], ['unidades5', 'Cinco unidades', 5], ['unidades10', 'Diez unidades', 10], ['unidades20', 'Veinte unidades', 20], ['unidades30', 'Treinta unidades', 30]]),
  ...ETAPAS.map((e, i): Medalla => {
    const suyas = UNIDADES.filter(u => u.etapa === i + 1).flatMap(u => u.lecciones);
    return { id: `etapa${i + 1}`, forma: 'diploma', grado: i, nombre: `Diploma ${e.nombre.toLowerCase()}`, como: `Pasa toda la etapa ${i + 1}`, grupo: 'El camino', van: () => suyas.filter(hecha).length, de: suyas.length };
  }),
  ...serie('Canciones', 'disco', canciones(1), n => (n === 1 ? 'Toca una canción completa' : `Toca ${n} canciones completas`), [
    ['cancion', 'Primera canción', 1], ['canciones5', 'Repertorio', 5], ['canciones10', 'Diez canciones', 10], ['canciones20', 'Gran repertorio', 20], ['canciones40', 'Recital', 40], ['canciones60', 'Gira nacional', 60], ['canciones84', 'Cancionero completo', CATALOGO.length]]),
  ...serie('Canciones', 'cuadro', canciones(3), n => (n === 1 ? 'Gana las 3 estrellas de una canción' : `Gana las 3 estrellas en ${n} canciones`), [
    ['dominada', 'Dominada', 1], ['dominadas5', 'Cinco dominadas', 5], ['dominadas10', 'Diez dominadas', 10], ['dominadas25', 'Veinticinco dominadas', 25], ['dominadas50', 'Cincuenta dominadas', 50]]),
  ...serie('Estrellas', 'cielo', () => totalEstrellas(), n => `Junta ${n} estrellas`, [
    ['estrellas25', 'Puñado de estrellas', 25], ['estrellas75', 'Constelación', 75], ['estrellas150', 'Cielo despejado', 150], ['estrellas300', 'Vía Láctea', 300], ['estrellas500', 'Galaxia', 500], ['estrellas750', 'Supernova', 750], ['estrellas1000', 'Universo', 1000]]),
  ...serie('Precisión', 'trofeo', perfectas, n => (n === 1 ? 'Saca 100 % a tiempo' : `Saca 100 % a tiempo ${n} veces, en piezas distintas`), [
    ['perfecta', 'Sin errores', 1], ['perfectas10', 'Mano de relojero', 10], ['perfectas25', 'Cristalina', 25], ['perfectas50', 'Impecable', 50], ['perfectas100', 'Perfección', 100]]),
  ...serie('Constancia', 'planta', () => rachaDias().mejor, n => `Practica ${n} días seguidos`, [
    ['dias3', 'Tres seguidos', 3], ['dias7', 'Semana completa', 7], ['dias14', 'Quincena', 14], ['dias30', 'Un mes al piano', 30], ['dias60', 'Dos meses', 60], ['dias100', 'Cien días', 100]]),
  ...serie('Constancia', 'calendario', metasCumplidas, n => `Cumple tu meta diaria ${n} veces`, [
    ['metas5', 'Palabra cumplida', 5], ['metas20', 'Buena costumbre', 20], ['metas50', 'De hierro', 50], ['metas150', 'Ya es tuyo', 150]]),
  ...serie('Constancia', 'cinta', retosCompletos, n => (n === 1 ? 'Completa el reto del día' : `Completa el reto del día ${n} veces`), [
    ['retos1', 'Primer reto', 1], ['retos7', 'Siete retos', 7], ['retos30', 'Treinta retos', 30], ['retos100', 'Cien retos', 100]]),
  ...serie('Talentos', 'escudo', actividades('palmas', 'tempo'), n => `Pasa ${n} actividades de palmas o tempo`, [['pulso', 'Buen pulso', 4], ['pulso12', 'Palmas de fuego', 12], ['pulso22', 'Metrónomo humano', 22]], 'tempo'),
  ...serie('Talentos', 'escudo', actividades('voz'), n => `Pasa ${n} actividades cantando`, [['voz', 'A viva voz', 3], ['voz7', 'Voz de canaria', 7]], 'coral'),
  ...serie('Talentos', 'escudo', actividades('leer'), n => `Pasa ${n} actividades de lectura`, [['lectura', 'Lector', 4], ['lectura8', 'Lectura veloz', 8]], 'clavelina'),
  ...serie('Talentos', 'escudo', actividades('dictado'), n => `Pasa ${n} dictados`, [['oido', 'Buen oído', 3], ['oido8', 'Oído fino', 8], ['oido14', 'Oído de murciélago', 14]], 'eco'),
  ...serie('Talentos', 'escudo', actividades('dedos'), n => `Pasa ${n} actividades de dedos`, [['dedos4', 'Dedos despiertos', 4], ['dedos8', 'Dedos de pulpo', 8]], 'ocho'),
  ...serie('Lectura', 'cuadro', melodiasLeidas, n => (n === 1 ? 'Lee una melodía a primera vista' : `Lee ${n} melodías a primera vista`), [
    ['vista1', 'Primera vista', 1], ['vista10', 'Ojos despiertos', 10], ['vista40', 'Lector de corrido', 40], ['vista120', 'Come partituras', 120]]),
  ...serie('Lectura', 'estampilla', firmes, n => `Ten ${n} notas firmes en tu mapa`, [['mapa5', 'Cinco firmes', 5], ['mapa12', 'Una clave y más', 12], ['mapa24', 'Mapa completo', 24]]),
  ...serie('Lectura', 'pin', nivelLectura, n => `Llega al nivel ${n} de lectura`, [['nivel-lectura6', 'A dos manos, leyendo', 6], ['nivel-lectura8', 'Lector de verdad', 8]]),
  ...serie('Juegos', 'cinta', vecesJugado, n => (n === 1 ? 'Juega una partida' : `Juega ${n} partidas`), [
    ['juegos1', 'A jugar', 1], ['juegos15', 'Otra más', 15], ['juegos50', 'Sala de juegos', 50], ['juegos150', 'Jugador de leyenda', 150]]),
  ...serie('Juegos', 'escudo', conciertos, n => (n === 1 ? 'Da un concierto' : `Da conciertos con ${n} canciones distintas`), [['concierto1', 'Primer concierto', 1], ['concierto8', 'Gira', 8], ['concierto25', 'Teatro lleno', 25]], 'cola'),
  ...serie('Juegos', 'escudo', () => marca('atrapa') ?? 0, n => `Atrapa ${n} notas en una partida`, [['atrapa12', 'Buen ojo', 12], ['atrapa25', 'Ojo de lechuza', 25], ['atrapa40', 'Lector relámpago', 40]], 'clavelina'),
  ...serie('Juegos', 'escudo', () => marca('eco') ?? 0, n => `Repite un eco de ${n} notas`, [['eco5', 'Eco claro', 5], ['eco8', 'Eco de caverna', 8], ['eco12', 'Memoria de murciélago', 12]], 'eco'),
  ...serie('Juegos', 'escudo', () => marca('cuerda') ?? 0, n => `Da ${n} pasos en la cuerda`, [['cuerda25', 'Buen equilibrio', 25], ['cuerda38', 'Artista de circo', 38]], 'memo'),
  ...([['memorice14', 'Buena memoria', 14], ['memorice10', 'Memoria de elefante', 10]] as const).map(([id, nombre, de], grado): Medalla => ({ id, nombre, grado, forma: 'escudo', quien: 'trebol', grupo: 'Juegos', como: `Termina el Memorice en ${de} turnos o menos`, van: () => ((marca('memorice') ?? -99) >= -de ? 1 : 0), de: 1 })),
  ...QUIENES.flatMap(q => gradosDe(q).map((de, i): Medalla => ({
    id: `amistad-${q}-${i + 1}`, forma: 'sticker', grado: i, quien: q, grupo: 'Amistades', de, van: () => vivido(q), nombre: `${ELENCO[q].nombre}: ${NOMBRE_AMISTAD[i + 1].toLowerCase()}`,
    como: q === 'chispa' ? `Completa ${de} retos del día` : q === 'memo' ? `Practica ${de} días` : `Pasa ${de} lecciones con ${ELENCO[q].nombre}`,
  }))),
];
const ganadas = new Set(leer<string[]>('medallas', []));
export const ganada = (id: string) => ganadas.has(id);
export const cuantasMedallas = () => MEDALLAS.filter(m => ganadas.has(m.id)).length;

let antes = 0;
/** Guarda lo recién ganado y lo devuelve para celebrarlo. */
export function revisar() {
  const total = totalEstrellas();
  const aprendidas = new Set(LECCIONES.filter(l => !l.tramo && hecha(l)).map(l => l.archivo ?? l.id));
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
