import type { Actividad } from './actividades';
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

/** Cuánta ayuda se ve: de las notas que caen sobre las teclas a la partitura sola. */
export enum Ayuda { Cascada, ConNombres, SoloTeclas, Ninguna }
export interface Leccion { id: string; nombre: string; texto: string; cancion?: boolean; ayuda?: Ayuda; archivo?: string; actividad?: Actividad }
export interface Unidad { nombre: string; detalle: string; color: string; ayuda: Ayuda; lecciones: Leccion[] }
const l = (id: string, nombre: string, texto: string): Leccion => ({ id, nombre, texto });
const c = (id: string, nombre: string, texto: string): Leccion => ({ id, nombre, texto, cancion: true });
/** Actividad sin piano. */
const a = (id: string, nombre: string, texto: string, actividad: Actividad): Leccion => ({ id, nombre, texto, actividad });
const palmas = (ritmo: string, bpm = 76, compas = 4): Actividad => ({ tipo: 'palmas', ritmo, compas, bpm });

export const UNIDADES: Unidad[] = [
  { nombre: 'Tu mano derecha', detalle: 'Cinco teclas y tus dos primeras canciones', color: '#d8431f', ayuda: Ayuda.Cascada, lecciones: [
    l('do-central', 'El Do central', 'Las teclas negras van en grupos de dos y de tres. El Do está justo a la izquierda de cada grupo de dos. Busca el del medio del piano y tócalo con el pulgar, el dedo 1.'),
    a('dedos-derecha', 'Despierta los dedos', 'Cada dedo tiene un número: pulgar 1, índice 2, medio 3, anular 4, meñique 5. Apoya la tablet en la mesa y toca los círculos con la mano curva, sin apretar.', { tipo: 'dedos', mano: 1, series: ['1 2 3 4 5 4 3 2 1', '1 3 2 4 3 5 4 2 1', '1 5 2 4 3 3 4 2 5 1'] }),
    l('do-re-mi', 'Do, Re, Mi', 'Pulgar en Do, índice en Re, medio en Mi. Un dedo por tecla: la mano no se mueve.'),
    a('palmas-pulso', 'Aplaude el pulso', 'La música late, como el corazón. La negra dura un latido y se dice «ta». Di «ta» y aplaude a la vez. El signo del silencio también dura un latido: ahí abres las manos y no suena nada.', palmas('nnnn nnns nnnn nsns')),
    l('cinco-dedos', 'Cinco dedos', 'Agrega Fa con el anular y Sol con el meñique. Deja los dedos curvos, como si sostuvieras una pelota.'),
    a('canta-primeras', 'Canta Do, Re, Mi', 'Escucha la nota y cántala con su nombre. No importa si tu voz es más grave o más aguda que el piano: vale en cualquier altura.', { tipo: 'voz', notas: [60, 62, 64, 62, 60], ayuda: true }),
    c('corderito', 'Corderito', 'Tu primera canción. Usa los mismos cinco dedos.'),
    c('alegria-derecha', 'Himno a la alegría', 'La melodía de Beethoven cabe entera en cinco teclas.'),
  ] },
  { nombre: 'Leer notas', detalle: 'La partitura, con lo que ya sabes tocar', color: '#a8570a', ayuda: Ayuda.ConNombres, lecciones: [
    l('lineas', 'Arriba y abajo', 'Esto es una partitura. Se lee de izquierda a derecha, y mientras más arriba está la nota, más a la derecha está la tecla. El Do central es el que lleva su propia rayita.'),
    a('leer-tres', '¿Qué nota es?', 'El Do lleva su propia rayita. El Re cuelga bajo la primera línea. El Mi se sienta en ella. Elige el nombre o toca la tecla.', { tipo: 'leer', notas: [60, 62, 64], cuantas: 8 }),
    l('escalones', 'Pasos y saltos', 'De una línea al espacio de al lado hay un paso: la tecla vecina. De línea a línea hay un salto: te saltas una tecla.'),
    a('leer-cinco', 'Lee cinco notas', 'El Fa va en el primer espacio y el Sol en la segunda línea, donde se enrosca la clave.', { tipo: 'leer', notas: [60, 62, 64, 65, 67], cuantas: 10 }),
    l('figuras', 'Cuánto dura', 'Rellena con palito dura un pulso. Hueca con palito, dos. Hueca sin palito, cuatro. Cuenta en voz alta.'),
    a('palmas-figuras', 'Ta, ta-a', 'La blanca dura dos latidos: aplaude una vez y deja las manos juntas mientras dices «ta-a». La redonda dura cuatro.', palmas('nnb nnb bb r')),
    a('canta-leyendo', 'Canta lo que lees', 'Esta vez solo te doy la primera nota. Mira si la siguiente sube o baja, imagínala y cántala.', { tipo: 'voz', notas: [60, 62, 64, 65, 67, 64, 60], ayuda: false }),
    { ...c('corderito-leer', 'Corderito, leyendo', 'Ya la sabes tocar. Ahora los nombres están solo en las teclas: mira si la nota sube o baja.'), archivo: 'corderito', ayuda: Ayuda.SoloTeclas },
  ] },
  { nombre: 'Tu mano izquierda', detalle: 'Los graves y la clave de Fa', color: '#4f49cf', ayuda: Ayuda.ConNombres, lecciones: [
    { ...l('menique', 'El Do grave', 'En la izquierda el pulgar también es el dedo 1, así que el Do queda bajo el meñique, el 5.'), ayuda: Ayuda.Cascada },
    a('dedos-izquierda', 'Dedos de la izquierda', 'La mano que menos usas necesita más cariño. Suelta el hombro y toca liviano.', { tipo: 'dedos', mano: 2, series: ['5 4 3 2 1 2 3 4 5', '5 3 4 2 3 1 2 4 5', '1 5 2 4 3 3 4 2 5 1'] }),
    l('cinco-dedos-izq', 'Cinco dedos', 'Do, Re, Mi, Fa, Sol, del meñique al pulgar. Los graves se escriben en otra pauta, la de la clave de Fa: el signo de los dos puntos.'),
    a('leer-fa', 'Lee la clave de Fa', 'El Fa está en la línea que pasa entre los dos puntos. El Do grave, en el segundo espacio.', { tipo: 'leer', notas: [48, 50, 52, 53, 55], cuantas: 10 }),
    a('dictado-vecinas', '¿Sube o baja?', 'Ahora trabaja el oído. Te toco dos notas vecinas y te digo la primera. Escucha si la otra sube o baja, y toca las dos.', { tipo: 'dictado', teclas: [60, 62, 64, 65, 67], largo: 2, salto: 1, cuantas: 6 }),
    l('saltos', 'Saltos', 'De Do a Sol sin mirar la mano: el meñique y el pulgar ya están sobre su tecla.'),
    c('corderito-izq', 'Corderito', 'La misma canción, ahora con la izquierda.'),
  ] },
  { nombre: 'Las dos manos', detalle: 'Primero por turnos, después juntas', color: '#0b7f6d', ayuda: Ayuda.ConNombres, lecciones: [
    l('turnos', 'Por turnos', 'Una mano toca y la otra espera en su lugar.'),
    a('tempo-andante', 'Lleva el pulso', 'Tempo es la velocidad de la música. Andante es el paso de alguien que camina tranquilo. Marca el pulso con palmas, con el dedo o moviendo el teléfono como un director.', { tipo: 'tempo', tempos: [['Andante', 76]] }),
    l('notas-largas', 'Notas largas', 'La izquierda sostiene una nota mientras la derecha canta la melodía.'),
    l('a-la-vez', 'A la vez', 'Las dos manos se mueven juntas. Si se enreda, baja la velocidad.'),
    a('leer-dos', 'Las dos claves', 'Mira primero la clave y después la nota: el mismo lugar tiene otro nombre.', { tipo: 'leer', notas: [48, 50, 52, 53, 55, 60, 62, 64, 65, 67], cuantas: 12 }),
    a('dictado-tres', 'Dictado de tres notas', 'Escucha, cántala por dentro y tócala. Entre una nota y otra hay un paso o un salto.', { tipo: 'dictado', teclas: [60, 62, 64, 65, 67], largo: 3, salto: 2, cuantas: 6 }),
    c('alegria-dos', 'Himno a la alegría', 'La melodía que ya conoces, con acompañamiento.'),
  ] },
  { nombre: 'Manos independientes', detalle: 'Cada una con lo suyo', color: '#2f6b1f', ayuda: Ayuda.ConNombres, lecciones: [
    l('una-espera', 'Una sostiene', 'Una mano deja la tecla abajo mientras la otra camina. Después cambian los papeles.'),
    a('dedos-firmes', 'Un dedo quieto', 'Deja un dedo apoyado mientras los otros trabajan. El anular y el meñique se quejan al principio: es normal.', { tipo: 'dedos', mano: 1, series: ['1= 2 3 4 5 4 3 2', '5= 1 2 3 4 3 2 1', '3= 1 2 4 5 4 2 1'] }),
    l('eco-manos', 'Eco', 'La izquierda repite lo que acaba de decir la derecha.'),
    a('palmas-silencios', 'El silencio suena', 'Los silencios se cuentan igual que las notas. Di «sh» en cada uno.', palmas('nsnn snns nnsn bsn', 84)),
    l('dos-por-una', 'Dos por una', 'La derecha toca dos notas por cada una de la izquierda. Caen juntas la primera y la tercera.'),
    l('juntas', 'Hacia el mismo lado', 'Las dos tocan lo mismo, pero con dedos distintos: donde la derecha parte con el pulgar, la izquierda parte con el meñique.'),
    c('puente', 'El puente de Londres', 'La derecha no para y la izquierda sostiene.'),
  ] },
  { nombre: 'Acordes', detalle: 'Tres notas a la vez', color: '#b3246b', ayuda: Ayuda.ConNombres, lecciones: [
    l('acorde-do', 'Do mayor', 'Do, Mi y Sol a la vez, con los dedos 5, 3 y 1. Baja los tres juntos, con el peso del brazo. Si apagaste la sensibilidad de tu teclado, este es buen momento para volver a encenderla.'),
    a('canta-acorde', 'Canta el acorde', 'Do, Mi, Sol: las mismas tres notas, una tras otra. Así el oído reconoce el acorde antes que los dedos.', { tipo: 'voz', notas: [60, 64, 67, 64, 60], ayuda: true }),
    l('acorde-sol', 'Sol mayor', 'Desde Do mayor, el Sol se queda y los otros dos dedos bajan a Si y Re.'),
    l('acorde-fa', 'Fa mayor', 'Desde Do mayor, el Do se queda y los otros suben a Fa y La.'),
    a('dictado-acorde', 'El acorde, de oído', 'Do, Mi y Sol, en cualquier orden. Ya las cantaste: ahora reconócelas.', { tipo: 'dictado', teclas: [60, 64, 67], largo: 3, salto: 2, cuantas: 6 }),
    c('estrellita-acordes', 'Estrellita', 'Con esos tres acordes se acompañan cientos de canciones.'),
  ] },
  { nombre: 'Ritmo', detalle: 'Corcheas, vals y puntillo', color: '#1f63b8', ayuda: Ayuda.SoloTeclas, lecciones: [
    a('palmas-corcheas', 'Ti-ti', 'La corchea dura medio latido y se dice «ti». Dos caben en un «ta»: ti-ti.', palmas('nnccn ccccnn ccnccn ccccb')),
    l('corcheas', 'Corcheas', 'Dos corcheas caben en un pulso. Cuenta «uno y dos y».'),
    a('palmas-vals', 'Palmas de vals', 'Tres latidos por compás. El primero, más fuerte.', palmas('nnn bn nccn t', 100, 3)),
    l('vals', 'Vals', 'Tres pulsos por compás: grave, acorde, acorde.'),
    a('palmas-puntillo', 'Ta-i, ti', 'La negra con punto dura un latido y medio. La corchea entra justo antes del pulso que sigue.', palmas('pcnn pcb nnpc r', 72)),
    l('puntillo', 'El puntillo', 'El punto alarga la nota la mitad de su valor. La siguiente llega corta.'),
    a('tempo-tres', 'Adagio, Andante, Allegro', 'Lento y calmado, caminando, rápido y alegre. En cada uno el metrónomo te da un compás y se calla.', { tipo: 'tempo', tempos: [['Adagio', 60], ['Andante', 84], ['Allegro', 126]] }),
    c('canon-facil', 'Canon', 'El Canon de Pachelbel, con todo lo que ya sabes.'),
  ] },
  { nombre: 'La mano viaja', detalle: 'Más allá de las cinco teclas', color: '#8a4b08', ayuda: Ayuda.ConNombres, lecciones: [
    l('cambio', 'Cambiar de lugar', 'La mano se muda de Do a Sol y vuelve. Usa los silencios para moverte.'),
    l('pulgar', 'El pulgar pasa', 'Después del medio, el pulgar pasa por debajo de la mano y toca el Fa. La muñeca no gira.'),
    l('escala-do', 'Escala de Do', 'Ocho teclas con cinco dedos: 1 2 3, pasa el pulgar, 1 2 3 4 5. De bajada, el medio cruza por encima.'),
    a('canta-escala', 'Canta la escala', 'De Do a Do. Cada nota es un peldaño; entre Mi y Fa, y entre Si y Do, el peldaño es más chico.', { tipo: 'voz', notas: [60, 62, 64, 65, 67, 69, 71, 72], ayuda: true }),
    a('leer-octava', 'Hasta el La agudo', 'Ahora todo el pentagrama. En los espacios, de abajo arriba: Fa, La, Do, Mi.', { tipo: 'leer', notas: [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81], cuantas: 14 }),
    a('dictado-escala', 'Dictado en la escala', 'Las siete notas y saltos más grandes. Si te pierdes, canta la escala desde la primera nota.', { tipo: 'dictado', teclas: [60, 62, 64, 65, 67, 69, 71], largo: 3, salto: 4, cuantas: 8 }),
    l('escala-izq', 'Escala, izquierda', 'Sube del meñique al pulgar y ahí el medio cruza por encima para llegar al La.'),
    c('santos', 'When the Saints', 'La izquierda ahora cambia de lugar con cada acorde.'),
  ] },
  { nombre: 'Teclas negras', detalle: 'Sostenidos y bemoles', color: '#7a35a8', ayuda: Ayuda.ConNombres, lecciones: [
    l('fa-sostenido', 'Fa sostenido', 'El sostenido sube a la tecla negra de la derecha. Tócalo con el medio.'),
    a('leer-sostenidos', 'Con sostenido', 'El signo va antes de la nota y cambia su nombre: Fa sostenido no es Fa.', { tipo: 'leer', notas: [62, 64, 65, 66, 67, 69, 60, 61], cuantas: 10 }),
    l('si-bemol', 'Si bemol', 'El bemol baja a la tecla negra de la izquierda. Tócalo con el anular.'),
    l('escala-sol', 'Escala de Sol', 'Igual que la de Do, partiendo en Sol. El Fa va con sostenido para que suene bien.'),
    a('dictado-negras', '¿Fa o Fa sostenido?', 'Entre Mi y Fa hay medio tono. Entre Mi y Fa sostenido, uno entero: suena más abierto.', { tipo: 'dictado', teclas: [62, 64, 65, 66, 67], largo: 3, salto: 2, cuantas: 8 }),
    c('mananitas', 'Las mañanitas', 'En Sol mayor: todos los Fa son sostenidos.'),
  ] },
  { nombre: 'Acompañar', detalle: 'La izquierda se mueve sola', color: '#0a6a8a', ayuda: Ayuda.ConNombres, lecciones: [
    l('bajo-quebrado', 'Bajo quebrado', 'En vez de tocar el acorde junto, la izquierda alterna grave y agudo.'),
    l('alberti', 'Bajo de Alberti', 'Grave, agudo, medio, agudo. Mozart lo usó en medio mundo. Tócalo suave, para que se oiga la melodía.'),
    a('dedos-alberti', 'Vaivén', 'El movimiento del bajo de Alberti, sin teclas: la muñeca acompaña y los dedos descansan.', { tipo: 'dedos', mano: 2, series: ['5 1 3 1 5 1 3 1', '5 1 2 1 5 1 2 1', '5= 1 3 1 2 1 3 1'] }),
    l('arpegio', 'Arpegios', 'El acorde se abre hasta la octava: 5, 2, 1, 2. La mano salta en cada compás.'),
    l('terceras', 'Dos notas en la derecha', 'La melodía con una compañera debajo. Que bajen exactamente a la vez.'),
    c('lago', 'El lago de los cisnes', 'En la segunda vuelta la izquierda hace arpegios.'),
  ] },
  { nombre: 'Rumbo a las intermedias', detalle: 'Lo último antes de volar', color: '#9c2f2f', ayuda: Ayuda.SoloTeclas, lecciones: [
    a('palmas-semis', 'Ti-ri-ti-ri', 'Cuatro golpes por latido. Si no alcanzas con palmas, usa dos dedos en la mesa.', palmas('nddddnn ccddddnn ddddnddddn ccccb', 60)),
    l('semicorcheas', 'Semicorcheas', 'Cuatro notas por pulso. Parte lento: parejas valen más que rápidas.'),
    a('palmas-sincopa', 'Ti-ta-ti', 'La nota larga queda entre dos pulsos. Marca el pulso con el pie y deja que las palmas caigan al medio.', palmas('cncnn cncb nncnc r', 72)),
    l('sincopa', 'Síncopa', 'La nota larga cae entre dos pulsos. La izquierda marca el pulso; apóyate en ella.'),
    c('francesa', 'Vieja canción francesa', 'Chaikovski, del Álbum para la juventud. Tu primera pieza original.'),
    { ...c('minueto', 'Minueto en Sol', 'Del cuaderno que Bach le regaló a Anna Magdalena.'), ayuda: Ayuda.SoloTeclas },
    { ...c('canon-re', 'Canon en Re', 'En su tono original y con las variaciones rápidas.'), ayuda: Ayuda.SoloTeclas },
  ] },
];
