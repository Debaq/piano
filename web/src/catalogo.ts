import { Motor } from './wasm/motor.js';

const textos = import.meta.glob<string>(['./canciones/*.txt', './lecciones/*.txt'], { query: '?raw', import: 'default', eager: true });
const midis = import.meta.glob<string>('./canciones/*.mid', { query: '?url', import: 'default', eager: true });

export type Abrir = () => Motor | Promise<Motor>;
export interface Pieza { id: string; nombre: string; autor: string; tono: number; propia?: boolean }
export const NIVELES: [string, number][] = [['Fáciles', 4.9], ['Intermedias', 6.6], ['Difíciles', 7.95], ['Muy difíciles', 11]];

/** Negras antes del primer compás completo, según la partitura de cada fuente. El MIDI no lo dice. */
const ANACRUSA: Record<string, number> = {
  elisa: 0.5, francesa: 0.5, chopin4: 1, chopin7: 1, ensueno: 1, gondola: 0.5, czerny1: 1, czerny2: 0.5, maple: 0.5, 'minueto-lam': 1, coral: 0.5, impertinencia: 1, tambourin: 2, gavota: 1, turca: 1, sonata20: 1, 'vals-si': 1,
};

export async function abrirIncluida(id: string): Promise<Motor> {
  const texto = textos[`./lecciones/${id}.txt`] ?? textos[`./canciones/${id}.txt`];
  if (texto) return Motor.desde_texto(texto);
  const r = await fetch(midis[`./canciones/${id}.mid`]);
  return Motor.desde_midi(new Uint8Array(await r.arrayBuffer()), ANACRUSA[id] ?? 0);
}

const p = (id: string, nombre: string, autor: string, tono: number): Pieza => ({ id, nombre, autor, tono });
/** De fácil a difícil, según el motor: es el orden en que se abren. Los grupos salen de la misma medida. */
export const CATALOGO: Pieza[] = [
  p('puente', 'El puente de Londres', 'Tradicional inglesa', 204),
  p('patitos', 'Los patitos', 'Tradicional alemana', 48),
  p('estrellita', 'Estrellita', 'Tradicional', 232),
  p('nuevo-mundo', 'Largo del Nuevo Mundo', 'Dvořák', 192),
  p('martinillo', 'Martinillo', 'Tradicional', 152),
  p('alegria', 'Himno a la alegría', 'Beethoven', 12),
  p('santos', 'When the Saints', 'Tradicional', 22),
  p('canon-facil', 'Canon', 'Pachelbel, versión fácil', 330),
  p('gracia', 'Sublime gracia', 'Tradicional', 172),
  p('cuna', 'Canción de cuna', 'Brahms', 256),
  p('cascabel', 'Cascabel', 'Pierpont', 356),
  p('noche', 'Noche de paz', 'Gruber', 226),
  p('auld', 'Auld Lang Syne', 'Popular escocesa', 166),
  p('lago', 'El lago de los cisnes', 'Chaikovski', 198),
  p('susana', 'Oh, Susana', 'Foster', 4),
  p('bella-ciao', 'Bella ciao', 'Popular italiana', 350),
  p('valle', 'El valle del río Rojo', 'Popular norteamericana', 10),
  p('cumple', 'Cumpleaños feliz', 'Hermanas Hill', 338),
  p('danny', 'Danny Boy', 'Popular irlandesa', 140),
  p('mananitas', 'Las mañanitas', 'Popular mexicana', 44),
  p('korobeiniki', 'Korobéiniki', 'Popular rusa, la de Tetris', 210),
  p('greensleeves', 'Greensleeves', 'Tradicional inglesa', 142),
  p('cucaracha', 'La cucaracha', 'Popular mexicana', 24),
  p('minueto-lam', 'Minueto en La menor', 'Cuaderno de Anna Magdalena Bach', 340),
  p('coral', 'Coral en Mi menor', 'Cuaderno de Anna Magdalena Bach', 52),
  p('francesa', 'Vieja canción francesa', 'Chaikovski', 262),
  p('minueto-sib', 'Minueto en Si bemol', 'Cuaderno de Anna Magdalena Bach', 118),
  p('polonesa', 'Polonesa en Re menor', 'Cuaderno de Anna Magdalena Bach', 264),
  p('cancan', 'Can-can', 'Offenbach', 328),
  p('impertinencia', 'Impertinencia', 'Händel', 14),
  p('campanas', 'Canción de las campanas', 'Leontóvich', 236),
  p('minueto-dom', 'Minueto en Do menor', 'Cuaderno de Anna Magdalena Bach', 232),
  p('tambourin', 'Tambourin', 'Rameau', 88),
  p('danubio', 'El Danubio azul', 'Strauss', 220),
  p('canon-re', 'Canon en Re', 'Pachelbel', 312),
  p('minueto', 'Minueto en Sol', 'Petzold', 150),
  p('preludio', 'Preludio en Do', 'Bach', 200),
  p('oracion', 'Oración de la mañana', 'Chaikovski', 34),
  p('mozart', 'Sonata K. 331, tema', 'Mozart', 28),
  p('rondo', 'Rondó', 'Vaňhal', 170),
  p('minueto-sol2', 'Minueto en Sol n.º 2', 'Cuaderno de Anna Magdalena Bach', 184),
  p('ensueno', 'Ensueño', 'Schumann', 240),
  p('quejas', 'Las tiernas quejas', 'Rameau', 306),
  p('minueto-re', 'Minueto en Fa', 'Cuaderno de Anna Magdalena Bach', 160),
  p('chopin6', 'Preludio n.º 6', 'Chopin', 204),
  p('gimnopedia3', 'Gymnopédie n.º 3', 'Satie', 270),
  p('gavota', 'Gavota', 'Händel', 30),
  p('consolacion', 'Consolación', 'Burgmüller', 148),
  p('gimnopedia', 'Gymnopédie n.º 1', 'Satie', 250),
  p('candor', 'La Candeur', 'Burgmüller', 180),
  p('soldaditos', 'Marcha de los soldaditos', 'Chaikovski', 8),
  p('sonatina-handel', 'Sonatina en Si bemol', 'Händel', 276),
  p('pastoral', 'Pastoral', 'Burgmüller', 128),
  p('flor', 'Tierna flor', 'Burgmüller', 322),
  p('tierras', 'De tierras y gentes lejanas', 'Schumann', 290),
  p('gondola', 'Barcarola veneciana', 'Mendelssohn', 208),
  p('inocencia', 'Inocencia', 'Burgmüller', 206),
  p('ase', 'La muerte de Åse', 'Grieg', 222),
  p('chopin4', 'Preludio n.º 4', 'Chopin', 214),
  p('turca', 'Marcha turca', 'Mozart', 2),
  p('czerny3', 'Estudio melódico n.º 3', 'Czerny', 132),
  p('sonata20', 'Sonata n.º 20, minueto', 'Beethoven', 130),
  p('invencion8', 'Invención n.º 8', 'Bach', 96),
  p('kuhlau', 'Sonatina op. 20 n.º 1', 'Kuhlau', 44),
  p('arabesca', 'Arabesca', 'Burgmüller', 18),
  p('invencion13', 'Invención n.º 13', 'Bach', 246),
  p('napolitana', 'Danza napolitana', 'Chaikovski', 160),
  p('czerny1', 'Estudio melódico n.º 1', 'Czerny', 92),
  p('balada', 'Balada', 'Burgmüller', 354),
  p('chopin7', 'Preludio n.º 7', 'Chopin', 316),
  p('elisa', 'Para Elisa', 'Beethoven', 345),
  p('claro', 'Claro de luna', 'Debussy', 218),
  p('chopin20', 'Preludio n.º 20', 'Chopin', 350),
  p('gota', 'Preludio «Gota de lluvia»', 'Chopin', 196),
  p('czerny2', 'Estudio melódico n.º 2', 'Czerny', 112),
  p('patetica', 'Sonata «Patética», adagio', 'Beethoven', 212),
  p('momento', 'Momento musical n.º 3', 'Schubert', 24),
  p('vals-si', 'Vals en Si menor', 'Chopin', 290),
  p('arabesque', 'Arabesque n.º 1', 'Debussy', 176),
  p('montana', 'En la gruta del rey de la montaña', 'Grieg', 280),
  p('entertainer', 'The Entertainer', 'Joplin', 40),
  p('vals-brahms', 'Vals n.º 15', 'Brahms', 300),
  p('minuto', 'Vals del minuto', 'Chopin', 36),
  p('maple', 'Maple Leaf Rag', 'Joplin', 16),
];
