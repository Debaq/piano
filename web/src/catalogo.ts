import { Motor } from './wasm/motor.js';

const textos = import.meta.glob<string>(['./canciones/*.txt', './lecciones/*.txt'], { query: '?raw', import: 'default', eager: true });
const midis = import.meta.glob<string>('./canciones/*.mid', { query: '?url', import: 'default', eager: true });

export type Abrir = () => Motor | Promise<Motor>;
export interface Pieza { id: string; nombre: string; autor: string; tono: number; propia?: boolean }
export const NIVELES: [string, number][] = [['Fáciles', 4.9], ['Intermedias', 6.6], ['Difíciles', 7.95], ['Muy difíciles', 11]];

export async function abrirIncluida(id: string): Promise<Motor> {
  const texto = textos[`./lecciones/${id}.txt`] ?? textos[`./canciones/${id}.txt`];
  if (texto) return Motor.desde_texto(texto);
  const r = await fetch(midis[`./canciones/${id}.mid`]);
  return Motor.desde_midi(new Uint8Array(await r.arrayBuffer()), id === 'elisa' ? 0.5 : 0);
}

const p = (id: string, nombre: string, autor: string, tono: number): Pieza => ({ id, nombre, autor, tono });
/** Se agrupan solas por dificultad, que calcula el motor. */
export const CATALOGO: Pieza[] = [
  p('canon-facil', 'Canon', 'Pachelbel, versión fácil', 330),
  p('estrellita', 'Estrellita', 'Tradicional', 232),
  p('martinillo', 'Martinillo', 'Tradicional', 152),
  p('alegria', 'Himno a la alegría', 'Beethoven', 12),
  p('cascabel', 'Cascabel', 'Pierpont', 356),
  p('canon-re', 'Canon en Re', 'Pachelbel', 312),
  p('minueto', 'Minueto en Sol', 'Petzold', 150),
  p('francesa', 'Vieja canción francesa', 'Chaikovski', 262),
  p('preludio', 'Preludio en Do', 'Bach', 200),
  p('oracion', 'Oración de la mañana', 'Chaikovski', 34),
  p('gimnopedia', 'Gymnopédie n.º 1', 'Satie', 250),
  p('candor', 'La Candeur', 'Burgmüller', 180),
  p('soldaditos', 'Marcha de los soldaditos', 'Chaikovski', 8),
  p('pastoral', 'Pastoral', 'Burgmüller', 128),
  p('flor', 'Tierna flor', 'Burgmüller', 322),
  p('inocencia', 'Inocencia', 'Burgmüller', 206),
  p('arabesca', 'Arabesca', 'Burgmüller', 18),
  p('mozart', 'Sonata K. 331, tema', 'Mozart', 28),
  p('elisa', 'Para Elisa', 'Beethoven', 345),
  p('napolitana', 'Danza napolitana', 'Chaikovski', 160),
  p('claro', 'Claro de luna', 'Debussy', 218),
  p('montana', 'En la gruta del rey de la montaña', 'Grieg', 280),
  p('entertainer', 'The Entertainer', 'Joplin', 40),
  p('patitos', 'Los patitos', 'Tradicional alemana', 48),
  p('puente', 'El puente de Londres', 'Tradicional inglesa', 204),
  p('santos', 'When the Saints', 'Tradicional', 22),
  p('cumple', 'Cumpleaños feliz', 'Hermanas Hill', 338),
  p('noche', 'Noche de paz', 'Gruber', 226),
  p('gracia', 'Sublime gracia', 'Tradicional', 172),
  p('greensleeves', 'Greensleeves', 'Tradicional inglesa', 142),
  p('susana', 'Oh, Susana', 'Foster', 4),
  p('cuna', 'Canción de cuna', 'Brahms', 256),
  p('nuevo-mundo', 'Largo del Nuevo Mundo', 'Dvořák', 192),
  p('czerny1', 'Estudio melódico n.º 1', 'Czerny', 92),
  p('czerny2', 'Estudio melódico n.º 2', 'Czerny', 112),
  p('czerny3', 'Estudio melódico n.º 3', 'Czerny', 132),
  p('minueto-re', 'Minueto en Fa', 'Cuaderno de Anna Magdalena Bach', 160),
  p('minueto-sol2', 'Minueto en Sol n.º 2', 'Cuaderno de Anna Magdalena Bach', 184),
  p('tierras', 'De tierras y gentes lejanas', 'Schumann', 290),
  p('ensueno', 'Ensueño', 'Schumann', 240),
  p('chopin4', 'Preludio n.º 4', 'Chopin', 214),
  p('chopin7', 'Preludio n.º 7', 'Chopin', 316),
  p('chopin20', 'Preludio n.º 20', 'Chopin', 350),
  p('gota', 'Preludio «Gota de lluvia»', 'Chopin', 196),
  p('minuto', 'Vals del minuto', 'Chopin', 36),
  p('maple', 'Maple Leaf Rag', 'Joplin', 16),
  p('arabesque', 'Arabesque n.º 1', 'Debussy', 176),
  p('gimnopedia3', 'Gymnopédie n.º 3', 'Satie', 270),
  p('gondola', 'Barcarola veneciana', 'Mendelssohn', 208),
  p('vals-brahms', 'Vals n.º 15', 'Brahms', 300),
];

export interface Leccion { id: string; nombre: string; texto: string; cancion?: boolean }
export interface Unidad { nombre: string; detalle: string; color: string; lecciones: Leccion[] }
const l = (id: string, nombre: string, texto: string): Leccion => ({ id, nombre, texto });
const c = (id: string, nombre: string, texto: string): Leccion => ({ id, nombre, texto, cancion: true });

export const UNIDADES: Unidad[] = [
  { nombre: 'Tu mano derecha', detalle: 'Cinco notas y tus dos primeras canciones', color: '#d8431f', lecciones: [
    l('do-central', 'El Do central', 'Las teclas negras van en grupos de dos y de tres. El Do está justo a la izquierda de cada grupo de dos. Busca el del medio del piano y tócalo con el pulgar, el dedo 1.'),
    l('do-re-mi', 'Do, Re, Mi', 'Pulgar en Do, índice en Re, medio en Mi. Un dedo por tecla: la mano no se mueve.'),
    l('cinco-dedos', 'Cinco dedos', 'Agrega Fa con el anular y Sol con el meñique. Deja los dedos curvos, como si sostuvieras una pelota.'),
    c('corderito', 'Corderito', 'Tu primera canción. Usa los mismos cinco dedos.'),
    c('alegria-derecha', 'Himno a la alegría', 'La melodía de Beethoven cabe entera en cinco teclas.'),
  ] },
  { nombre: 'Tu mano izquierda', detalle: 'La clave de Fa y los graves', color: '#4f49cf', lecciones: [
    l('menique', 'El Do grave', 'En la izquierda el pulgar también es el dedo 1, así que el Do queda bajo el meñique, el 5. Estas notas se leen en la clave de Fa.'),
    l('cinco-dedos-izq', 'Cinco dedos', 'Do, Re, Mi, Fa, Sol, del meñique al pulgar.'),
    l('saltos', 'Saltos', 'De Do a Sol sin mirar la mano: el meñique y el pulgar ya están sobre su tecla.'),
    c('corderito-izq', 'Corderito', 'La misma canción, ahora con la izquierda.'),
  ] },
  { nombre: 'Las dos manos', detalle: 'Primero por turnos, después juntas', color: '#0b7f6d', lecciones: [
    l('turnos', 'Por turnos', 'Una mano toca y la otra espera en su lugar.'),
    l('notas-largas', 'Notas largas', 'La izquierda sostiene una nota mientras la derecha canta la melodía.'),
    l('a-la-vez', 'A la vez', 'Las dos manos se mueven juntas. Si se enreda, baja la velocidad.'),
    c('alegria-dos', 'Himno a la alegría', 'La melodía que ya conoces, con acompañamiento.'),
  ] },
  { nombre: 'Acordes', detalle: 'Tres notas a la vez', color: '#b3246b', lecciones: [
    l('acorde-do', 'Do mayor', 'Do, Mi y Sol a la vez, con los dedos 5, 3 y 1. Baja los tres juntos, con el peso del brazo.'),
    l('acorde-sol', 'Sol mayor', 'Desde Do mayor, el Sol se queda y los otros dos dedos bajan a Si y Re.'),
    l('acorde-fa', 'Fa mayor', 'Desde Do mayor, el Do se queda y los otros suben a Fa y La.'),
    c('estrellita-acordes', 'Estrellita', 'Con esos tres acordes se acompañan cientos de canciones.'),
  ] },
  { nombre: 'Ritmo', detalle: 'Corcheas, vals y puntillo', color: '#1f63b8', lecciones: [
    l('corcheas', 'Corcheas', 'Dos corcheas caben en un pulso. Cuenta «uno y dos y».'),
    l('vals', 'Vals', 'Tres pulsos por compás: grave, acorde, acorde.'),
    l('puntillo', 'El puntillo', 'El punto alarga la nota la mitad de su valor. La siguiente llega corta.'),
    c('canon-facil', 'Canon', 'El Canon de Pachelbel, con todo lo que ya sabes.'),
  ] },
  { nombre: 'Teclas negras', detalle: 'Sostenidos y bemoles', color: '#7a35a8', lecciones: [
    l('fa-sostenido', 'Fa sostenido', 'El sostenido sube a la tecla negra de la derecha. Tócalo con el medio.'),
    l('si-bemol', 'Si bemol', 'El bemol baja a la tecla negra de la izquierda. Tócalo con el anular.'),
    c('minueto', 'Minueto en Sol', 'Del cuaderno que Bach le regaló a Anna Magdalena.'),
    c('canon-re', 'Canon en Re', 'En su tono original y con las variaciones rápidas.'),
  ] },
];
