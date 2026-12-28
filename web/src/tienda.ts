// Lo que se gana y se gasta: teclas blancas y negras, colecciones por piezas, tienda y Gramola.
// Lo ganado se calcula del avance; solo se guarda lo comprado, lo sacado y lo que se lleva puesto.
import { puesta } from './apariencia';
import { ponerMetronomo, ponerTimbre } from './audio';
import { teclasDeJuegos } from './juegos-datos';
import { LECCIONES, guiaDe } from './camino';
import { CATALOGO, type Pieza } from './catalogo';
import type { Traje } from './coleccion';
import { COMPOSITORES } from './compositores';
import { ELENCO, QUIENES, type Quien } from './elenco';
import { diasPracticados, minutosTotales, guardar, leer, leerDeUsuario, type Usuario } from './guardado';
import { abierta, abrirCancion, amistad, cuantasMedallas, desafios, estrellasCancion, hecha, rango, RANGOS, totalEstrellas, unidadesListas } from './premios';
import { teclasDeNivel } from './nivelacion';
import { retosCompletos } from './retos';
import { COLOR } from './teclado';

export interface Avatar { id: string; nombre: string; quien?: Quien; traje?: Traje; compositor?: string }

// ---------- Colecciones por piezas ----------

export interface Coleccion { id: 'escala' | 'pentagrama' | 'laminas' | 'cromatica' | 'quintas'; nombre: string; como: string; piezas: string[]; van: () => number; regalo: Avatar }
const maestro = (quien: Quien): Avatar => ({ id: `maestro-${quien}`, nombre: `${ELENCO[quien].nombre} con birrete`, quien, traje: 'birrete' });
export const COLECCIONES: Coleccion[] = [
  { id: 'escala', nombre: 'La escala de Do', como: 'Una tecla cada dos lecciones', piezas: ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si', 'Do'], van: () => Math.floor(LECCIONES.filter(hecha).length / 2), regalo: maestro('tempo') },
  { id: 'pentagrama', nombre: 'El pentagrama', como: 'Una nota por cada lección con Clavelina', piezas: ['Mi', 'Fa', 'Sol', 'La', 'Si', 'Do', 'Re', 'Mi', 'Fa'], van: () => LECCIONES.filter(l => guiaDe(l) === 'clavelina' && hecha(l)).length, regalo: maestro('clavelina') },
  { id: 'laminas', nombre: 'El xilófono', como: 'Una lámina por cada día de práctica', piezas: ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si'], van: diasPracticados, regalo: maestro('ocho') },
  { id: 'cromatica', nombre: 'Blancas y negras', como: 'Una tecla por cada unidad completa', piezas: ['Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'], van: unidadesListas, regalo: maestro('bemol') },
  { id: 'quintas', nombre: 'El círculo de quintas', como: 'Un color por cada canción con 3 estrellas', piezas: ['Do', 'Sol', 'Re', 'La', 'Mi', 'Si', 'Fa♯', 'Re♭', 'La♭', 'Mi♭', 'Si♭', 'Fa'], van: () => CATALOGO.filter(p => estrellasCancion(p.id) >= 3).length, regalo: maestro('cola') },
];
export const piezasDe = (c: Coleccion) => Math.min(c.van(), c.piezas.length);
export const completa = (c: Coleccion) => piezasDe(c) >= c.piezas.length;

// ---------- Tienda ----------

export type Tipo = 'avatar' | 'marco' | 'piel' | 'efecto' | 'fondo' | 'sonido' | 'teclas' | 'confeti' | 'metronomo' | 'color';
export interface Articulo { id: string; tipo: Tipo; nombre: string; precio: number; negras?: boolean; /** Solo sale en la Gramola. */ rareza?: 'epica' | 'legendaria'; quien?: Quien; colores?: [string, string]; signos?: string[] }
const PRECIO: Record<Quien, number> = { tempo: 60, clavelina: 60, grave: 60, ocho: 80, coral: 80, eco: 80, trebol: 80, bemol: 100, pausa: 100, legato: 100, presta: 100, sincopa: 120, cola: 120, memo: 120, chispa: 120 };
export const TIENDA: Articulo[] = [
  ...QUIENES.map((q): Articulo => ({ id: `avatar-${q}`, tipo: 'avatar', nombre: ELENCO[q].nombre, precio: PRECIO[q], quien: q })),
  { id: 'marco-liso', tipo: 'marco', nombre: 'Tinta', precio: 40 },
  { id: 'marco-menta', tipo: 'marco', nombre: 'Menta', precio: 40 },
  { id: 'marco-teclado', tipo: 'marco', nombre: 'Teclado', precio: 120 },
  { id: 'marco-vinilo', tipo: 'marco', nombre: 'Vinilo', precio: 120 },
  { id: 'marco-arcoiris', tipo: 'marco', nombre: 'Arcoíris', precio: 4, negras: true },
  { id: 'marco-oro', tipo: 'marco', nombre: 'Oro', precio: 8, negras: true },
  { id: 'piel-madera', tipo: 'piel', nombre: 'Madera', precio: 120 },
  { id: 'piel-marmol', tipo: 'piel', nombre: 'Mármol', precio: 150 },
  { id: 'piel-caramelo', tipo: 'piel', nombre: 'Caramelo', precio: 150 },
  { id: 'piel-neon', tipo: 'piel', nombre: 'Neón nocturno', precio: 8, negras: true },
  { id: 'piel-galaxia', tipo: 'piel', nombre: 'Galaxia', precio: 0, rareza: 'epica' },
  { id: 'piel-oro', tipo: 'piel', nombre: 'Oro macizo', precio: 0, rareza: 'legendaria' },
  { id: 'efecto-notas', tipo: 'efecto', nombre: 'Notas que saltan', precio: 90 },
  { id: 'efecto-burbujas', tipo: 'efecto', nombre: 'Burbujas', precio: 90 },
  { id: 'efecto-petalos', tipo: 'efecto', nombre: 'Pétalos', precio: 120 },
  { id: 'efecto-ondas', tipo: 'efecto', nombre: 'Ondas de agua', precio: 5, negras: true },
  { id: 'efecto-fuego', tipo: 'efecto', nombre: 'Fuego', precio: 0, rareza: 'epica' },
  { id: 'efecto-rayos', tipo: 'efecto', nombre: 'Rayos', precio: 0, rareza: 'legendaria' },
  { id: 'fondo-atardecer', tipo: 'fondo', nombre: 'Atardecer', precio: 100 },
  { id: 'fondo-bosque', tipo: 'fondo', nombre: 'Bosque', precio: 100 },
  { id: 'fondo-mar', tipo: 'fondo', nombre: 'Fondo del mar', precio: 140 },
  { id: 'fondo-noche', tipo: 'fondo', nombre: 'Noche estrellada', precio: 6, negras: true },
  { id: 'fondo-escenario', tipo: 'fondo', nombre: 'Escenario', precio: 0, rareza: 'epica' },
  { id: 'sonido-caja', tipo: 'sonido', nombre: 'Caja de música', precio: 120 },
  { id: 'sonido-electrico', tipo: 'sonido', nombre: 'Piano eléctrico', precio: 150 },
  { id: 'sonido-8bits', tipo: 'sonido', nombre: '8 bits', precio: 120 },
  { id: 'sonido-organo', tipo: 'sonido', nombre: 'Órgano', precio: 6, negras: true },
  { id: 'sonido-campanas', tipo: 'sonido', nombre: 'Campanas', precio: 0, rareza: 'epica' },
  // Mano derecha y mano izquierda. Lejos del verde y del rojo de acierto y error.
  { id: 'teclas-mar', tipo: 'teclas', nombre: 'Mar', precio: 100, colores: ['#0d86b0', '#3a3f8f'] },
  { id: 'teclas-dulce', tipo: 'teclas', nombre: 'Algodón de azúcar', precio: 100, colores: ['#cf4fa8', '#4b83dc'] },
  { id: 'teclas-otono', tipo: 'teclas', nombre: 'Otoño', precio: 140, colores: ['#c26a00', '#6d4030'] },
  { id: 'teclas-uva', tipo: 'teclas', nombre: 'Uva', precio: 140, colores: ['#9440c9', '#45507a'] },
  { id: 'teclas-tinta', tipo: 'teclas', nombre: 'Tinta y oro', precio: 5, negras: true, colores: ['#a87a00', '#2a1a3e'] },
  { id: 'teclas-neon', tipo: 'teclas', nombre: 'Neón', precio: 6, negras: true, colores: ['#e0219a', '#0090b8'] },
  { id: 'confeti-notas', tipo: 'confeti', nombre: 'Notas', precio: 80, signos: ['♪', '♫', '♩', '♬'] },
  { id: 'confeti-corazones', tipo: 'confeti', nombre: 'Corazones', precio: 80, signos: ['♥'] },
  { id: 'confeti-estrellas', tipo: 'confeti', nombre: 'Estrellas', precio: 3, negras: true, signos: ['★', '✦'] },
  { id: 'metronomo-madera', tipo: 'metronomo', nombre: 'Madera', precio: 60 },
  { id: 'metronomo-campanilla', tipo: 'metronomo', nombre: 'Campanilla', precio: 60 },
  { id: 'metronomo-gotas', tipo: 'metronomo', nombre: 'Gotas', precio: 90 },
  { id: 'metronomo-tambor', tipo: 'metronomo', nombre: 'Tambor', precio: 4, negras: true },
  // Botones y fondo de la app.
  { id: 'color-mar', tipo: 'color', nombre: 'Mar', precio: 100, colores: ['#0b6fa4', '#ebf3f8'] },
  { id: 'color-bosque', tipo: 'color', nombre: 'Bosque', precio: 100, colores: ['#25764a', '#eef4ed'] },
  { id: 'color-frambuesa', tipo: 'color', nombre: 'Frambuesa', precio: 100, colores: ['#b8246f', '#faeff4'] },
  { id: 'color-cafe', tipo: 'color', nombre: 'Café', precio: 140, colores: ['#8a4f22', '#f7f0e8'] },
  { id: 'color-uva', tipo: 'color', nombre: 'Uva', precio: 5, negras: true, colores: ['#7339b3', '#f3ecfb'] },
];

// ---------- Gramola ----------

export type Rareza = 'comun' | 'rara' | 'epica' | 'legendaria';
export const RAREZAS: Record<Rareza, { nombre: string; traje: Traje; trae: string; color: string; blanco: number; negro: number }> = {
  comun: { nombre: 'Común', traje: 'fiesta', trae: 'Canciones y elenco de fiesta', color: '#2f9e7c', blanco: 60, negro: 0 },
  rara: { nombre: 'Rara', traje: 'lentes', trae: 'Canciones difíciles y elenco con lentes', color: '#2f7fd6', blanco: 27, negro: 68 },
  epica: { nombre: 'Épica', traje: 'audifonos', trae: 'Compositores, elenco con audífonos, Galaxia, Fuego, Escenario y Campanas', color: '#8a4bd6', blanco: 10, negro: 25 },
  legendaria: { nombre: 'Legendaria', traje: 'corona', trae: 'Beethoven, Mozart, Bach, Chopin, elenco con corona, teclado de oro y Rayos', color: '#d99400', blanco: 3, negro: 7 },
};
const APODO: Record<string, string> = { fiesta: 'de fiesta', lentes: 'con estilo', audifonos: 'con audífonos', corona: 'con corona' };
/** Lo que cae de la Gramola: una figurita, que sirve de avatar, o una canción que estaba cerrada. */
export interface Premio extends Avatar { rareza: Rareza; cancion?: Pieza; articulo?: Articulo }
export const FIGURITAS: Premio[] = [...Object.entries(COMPOSITORES).map(([k, c]): Premio => ({ id: `compositor-${k}`, nombre: c.nombre, compositor: k, rareza: c.grande ? 'legendaria' : 'epica' })), ...(Object.keys(RAREZAS) as Rareza[]).flatMap(rareza => QUIENES.map(quien => ({
  id: `${RAREZAS[rareza].traje}-${quien}`, nombre: `${ELENCO[quien].nombre} ${APODO[RAREZAS[rareza].traje]}`, quien, traje: RAREZAS[rareza].traje, rareza,
})))];
/** Las canciones cerradas: la mitad fácil del catálogo es común; la otra, rara. */
const premioCancion = (p: Pieza, i: number): Premio => ({ id: `cancion-${p.id}`, nombre: p.nombre, cancion: p, rareza: i < CATALOGO.length / 2 ? 'comun' : 'rara' });
const canciones = () => CATALOGO.flatMap((p, i) => (abierta(p.id) ? [] : [premioCancion(p, i)]));
const DE_GRAMOLA = TIENDA.flatMap((a): Premio[] => (a.rareza ? [{ id: a.id, nombre: a.nombre, rareza: a.rareza, articulo: a }] : []));
/** Lo que queda por salir de una rareza, por familias: cada familia tiene la misma opción. */
const quedan = (r: Rareza) => [FIGURITAS.filter(f => f.traje), FIGURITAS.filter(f => f.compositor), canciones(), DE_GRAMOLA].map(x => x.filter(p => p.rareza === r && !sacada(p.id))).filter(x => x.length);
export const GIRO = { blanco: 25, negro: 3 };
/** A los diez giros sin épica o legendaria, la siguiente lo es. */
export const SEGURO = 10;

const compras = new Set(leer<string[]>('compras', []));
const gramola = { sacadas: [] as string[], negros: 0, seguidas: 0, ...leer('gramola', {}) };
export const sacada = (id: string) => gramola.sacadas.includes(id);
export const paraSeguro = () => SEGURO - gramola.seguidas;
export const quedanFiguritas = (negro: boolean) => (Object.keys(RAREZAS) as Rareza[]).some(r => (!negro || r !== 'comun') && quedan(r).length);

// ---------- Teclas ----------

const suma = (x: number[]) => x.reduce((a, b) => a + b, 0);
/** Cada canción comprada guarda lo que costó («cancion-kalinka:180»), porque el precio cambia si crece el catálogo. */
const enCanciones = () => suma([...new Map([...compras].filter(c => c.startsWith('cancion-')).map(c => c.split(':') as [string, string])).values()].map(Number).filter(Number.isFinite));
/** De 50 a 250 teclas blancas, según su lugar de fácil a difícil. */
export const precioCancion = (id: string) => Math.round((50 + (200 * CATALOGO.findIndex(p => p.id === id)) / (CATALOGO.length - 1)) / 10) * 10;
export function comprarCancion(id: string) {
  const precio = precioCancion(id);
  if (abierta(id) || !alcanza(precio)) return false;
  compras.add(`cancion-${id}:${precio}`);
  guardar('compras', [...compras]);
  abrirCancion(id);
  return true;
}
const gastado = (negras: boolean) => (negras ? 0 : enCanciones()) + suma(TIENDA.filter(a => compras.has(a.id) && !!a.negras === negras).map(a => a.precio))
  + (negras ? GIRO.negro * gramola.negros : GIRO.blanco * (gramola.sacadas.length - gramola.negros));
/** Los minutos también pagan: practicar vale aunque ese día no salga. */
const ganado = () => ({ blancas: 5 * totalEstrellas() + minutosTotales() + teclasDeJuegos().blancas + teclasDeNivel().blancas, negras: teclasDeJuegos().negras + teclasDeNivel().negras + desafios() + cuantasMedallas() + retosCompletos() + 3 * COLECCIONES.filter(completa).length });
export function saldo() {
  const g = ganado();
  return { blancas: Math.max(0, g.blancas - gastado(false)), negras: Math.max(0, g.negras - gastado(true)) };
}
export const alcanza = (precio: number, negras = false) => saldo()[negras ? 'negras' : 'blancas'] >= precio;

export const tiene = (a: Articulo) => compras.has(a.id) || sacada(a.id);
export function comprar(a: Articulo) {
  if (a.rareza || tiene(a) || !alcanza(a.precio, a.negras)) return false;
  compras.add(a.id);
  guardar('compras', [...compras]);
  return true;
}

const premioDe = (id = ''): Premio | undefined => FIGURITAS.find(f => f.id === id) ?? DE_GRAMOLA.find(p => p.id === id)
  ?? CATALOGO.flatMap((p, i): Premio[] => (`cancion-${p.id}` === id ? [premioCancion(p, i)] : []))[0];
export const ultimoPremio = () => premioDe(gramola.sacadas.at(-1));

/** Lo que salió y todavía no se abre, por tipo de giro. Al volver a girar sale lo mismo: cerrar la cápsula no cuesta ni cambia la suerte. */
const sinAbrir: { blanco?: string; negro?: string } = leer('gramola', {} as { sinAbrir?: object }).sinAbrir ?? {};

/** Elige algo que falte, sin cobrar: se paga al abrir la cápsula. Si la rareza que tocó ya está completa, da otra: primero hacia arriba. */
export function girar(negro: boolean, azar = Math.random): Premio | undefined {
  if (!alcanza(GIRO[negro ? 'negro' : 'blanco'], negro) || !quedanFiguritas(negro)) return;
  const orden = Object.keys(RAREZAS) as Rareza[];
  const guardada = sinAbrir[negro ? 'negro' : 'blanco'];
  const espera = orden.flatMap(x => quedan(x).flat()).find(p => p.id === guardada);
  if (espera) return espera;
  let n = azar() * 100;
  let i = orden.findIndex(r => (n -= RAREZAS[r][negro ? 'negro' : 'blanco']) < 0);
  if (i < 0) i = 0;
  if (gramola.seguidas >= SEGURO - 1) i = Math.max(i, 2);
  const minimo = negro ? 1 : 0;
  const r = [...orden.slice(i), ...orden.slice(minimo, i).reverse()].find(x => quedan(x).length)!;
  const familias = quedan(r), familia = familias[Math.floor(azar() * familias.length)];
  const f = familia[Math.floor(azar() * familia.length)];
  sinAbrir[negro ? 'negro' : 'blanco'] = f.id;
  guardar('gramola', { ...gramola, sinAbrir });
  return f;
}
/** Abre la cápsula: recién aquí se cobra y el premio queda guardado. */
export function abrirCapsula(p: Premio, negro: boolean) {
  if (sacada(p.id) || !alcanza(GIRO[negro ? 'negro' : 'blanco'], negro)) return false;
  if (p.cancion) abrirCancion(p.cancion.id);
  gramola.sacadas.push(p.id);
  if (negro) gramola.negros++;
  gramola.seguidas = Object.keys(RAREZAS).indexOf(p.rareza) >= 2 ? 0 : gramola.seguidas + 1;
  delete sinAbrir[negro ? 'negro' : 'blanco'];
  guardar('gramola', { ...gramola, sinAbrir });
  return true;
}

// ---------- Lo ganado en una vuelta ----------

let antes = { piezas: [] as number[], blancas: 0, negras: 0 };
/** Piezas y teclas nuevas desde la última vez. */
export function revisarTeclas() {
  const ahora = { piezas: COLECCIONES.map(piezasDe), ...ganado() };
  const r = {
    piezas: COLECCIONES.flatMap((c, i) => (ahora.piezas[i] > (antes.piezas[i] ?? 0) ? [{ c, van: ahora.piezas[i] }] : [])),
    blancas: ahora.blancas - antes.blancas, negras: ahora.negras - antes.negras,
  };
  antes = ahora;
  return r;
}

// ---------- Lo puesto ----------

export type Puesto = Partial<Record<Tipo | 'titulo' | 'companero', string>>;
export const puesto: Puesto = leer('puesto', {});
export function poner(tipo: keyof Puesto, id?: string) {
  if (id) puesto[tipo] = id; else delete puesto[tipo];
  guardar('puesto', puesto);
  pintarTeclas();
}
const DE_FABRICA = [COLOR[1], COLOR[2]];
/** Pone en la práctica lo elegido: colores de cada mano, piel, efecto, fondo y sonido. */
export function pintarTeclas() {
  [COLOR[1], COLOR[2]] = TIENDA.find(a => a.id === puesto.teclas)?.colores ?? DE_FABRICA;
  // Solo lo que de verdad tiene.
  const mio = (tipo: Tipo) => TIENDA.find(a => a.id === puesto[tipo] && tiene(a))?.id;
  Object.assign(puesta, { piel: mio('piel'), efecto: mio('efecto'), fondo: mio('fondo') });
  ponerTimbre(mio('sonido'));
  ponerMetronomo(mio('metronomo'));
  pintarApp(TIENDA.find(a => a.id === mio('color'))?.colores);
}
/** Los botones y el fondo; lo demás sale de esos dos. */
function pintarApp(colores?: [string, string]) {
  const raiz = document.documentElement.style;
  const [accion, fondo] = colores ?? [];
  const pon = (k: string, v?: string) => (v ? raiz.setProperty(k, v) : raiz.removeProperty(k));
  pon('--accion', accion);
  pon('--accion-borde', accion && `color-mix(in srgb, ${accion} 74%, black)`);
  pon('--fondo', fondo);
  pon('--linea', accion && `color-mix(in srgb, ${accion} 20%, white)`);
  pon('--carril', accion && `color-mix(in srgb, ${accion} 15%, white)`);
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', fondo ?? '#f3eff9');
}

// ---------- Título y acompañante ----------

export interface Titulo { id: string; nombre: string }
const TITULOS: Titulo[] = [...RANGOS.map(([nombre], i) => ({ id: `rango-${i + 1}`, nombre })), ...QUIENES.map(q => ({ id: `amigo-${q}`, nombre: `Inseparable de ${ELENCO[q].nombre}` }))];
const SIN_TITULO = 'sin';
/** Los rangos alcanzados y las amistades completas, lo último primero. */
export const misTitulos = () => [...QUIENES.filter(q => amistad(q).nivel === 3).map(q => `amigo-${q}`), ...Array.from({ length: rango().numero }, (_, i) => `rango-${i + 1}`).reverse()].map(id => TITULOS.find(t => t.id === id)!);
/** Sin elegir, el rango de ahora. */
export const tituloPuesto = () => (puesto.titulo === SIN_TITULO ? undefined : misTitulos().find(t => t.id === puesto.titulo) ?? { id: '', nombre: rango().nombre });
/** `undefined`: el del rango, que va cambiando. */
export const ponerTitulo = (id?: string | false) => poner('titulo', id === false ? SIN_TITULO : id);

/** Desde «Amigos» puede acompañar todo lo que se toca, en vez de quien guía cada lección. */
export const puedeAcompanar = (q: Quien) => amistad(q).nivel >= 2;
export const companero = () => QUIENES.find(q => q === puesto.companero && puedeAcompanar(q));
export const signosConfeti = () => TIENDA.find(a => a.id === puesto.confeti)?.signos;

const AVATARES: Avatar[] = [...COLECCIONES.map(c => c.regalo), ...FIGURITAS, ...TIENDA.flatMap(a => (a.quien ? [{ id: a.id, nombre: a.nombre, quien: a.quien }] : []))];
export const misAvatares = () => AVATARES.filter(a => compras.has(a.id) || sacada(a.id) || COLECCIONES.some(c => c.regalo === a && completa(c)));
/** Cómo se ve una persona de este aparato. */
export function aspectoDeUsuario(u: Usuario) {
  const p = leerDeUsuario<Puesto>(u, 'puesto', {});
  return { avatar: AVATARES.find(a => a.id === p.avatar), marco: TIENDA.some(a => a.id === p.marco) ? p.marco : undefined, titulo: TITULOS.find(t => t.id === p.titulo)?.nombre };
}
