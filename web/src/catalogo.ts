export interface Pieza { id: string; nombre: string; autor: string; tono: number }
const p = (id: string, nombre: string, autor: string, tono: number): Pieza => ({ id, nombre, autor, tono });

export const CATALOGO: [string, Pieza[]][] = [
  ['Primeros pasos', [
    p('1-derecha', 'Mano derecha', 'Cinco notas, de Do a Sol', 28),
    p('2-izquierda', 'Mano izquierda', 'Las mismas, más graves', 168),
    p('3-juntas', 'Las dos manos', 'Primero por turnos', 268),
  ]],
  ['Fáciles', [
    p('canon-facil', 'Canon', 'Pachelbel, versión fácil en Do', 330),
    p('estrellita', 'Estrellita', 'Tradicional', 232),
    p('martinillo', 'Martinillo', 'Tradicional', 130),
    p('alegria', 'Himno a la alegría', 'Beethoven', 12),
    p('cascabel', 'Cascabel', 'Pierpont', 356),
  ]],
  ['Intermedias', [
    p('canon-re', 'Canon en Re', 'Pachelbel', 312),
    p('minueto', 'Minueto en Sol', 'Petzold, cuaderno de Anna Magdalena Bach', 92),
    p('preludio', 'Preludio en Do', 'Bach', 200),
    p('candor', 'La Candeur', 'Burgmüller', 180),
    p('arabesca', 'Arabesca', 'Burgmüller', 18),
    p('gimnopedia', 'Gymnopédie n.º 1', 'Satie', 250),
  ]],
  ['Difíciles', [
    p('elisa', 'Para Elisa', 'Beethoven', 345),
    p('mozart', 'Sonata K. 331, tema', 'Mozart', 42),
    p('claro', 'Claro de luna', 'Debussy', 218),
  ]],
];
