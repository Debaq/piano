// Pantallas de Premios donde se junta, se compra y se gira: colecciones, tienda y Gramola.
import { calma } from './animar';
import { dibujoAvatar, dibujoGramola, dibujoPiezas, dibujoPremio, tecla } from './coleccion';
import { COMPOSITORES } from './compositores';
import { h, opciones } from './dom';
import { usuario, type Usuario } from './guardado';
import {
  COLECCIONES, FIGURITAS, GIRO, RAREZAS, TIENDA, alcanza, aspectoDeUsuario, completa, comprar, girar, misAvatares, paraSeguro, piezasDe, poner, puesto, quedanFiguritas, sacada, saldo, tiene,
  type Articulo, type Avatar, type Premio, type Rareza, type Tipo,
} from './tienda';

export interface Marco {
  mostrarHoja(clase: string, ...hijos: Parameters<typeof h>[2][]): void;
  cerrar(): void;
  repintar(): void;
  arpegio(notas: number[]): void;
  confeti(): HTMLElement;
  /** Avisa la próxima tecla que se toque en el piano. */
  esperarTecla(f?: () => void): void;
  verCanciones(): void;
  nombreNota(n: string): string;
}

/** El círculo de cada persona: su avatar o su inicial, con el marco que eligió. */
export function cara(u: Usuario, prueba: { avatar?: Avatar; marco?: string } = {}) {
  const { avatar, marco } = { ...aspectoDeUsuario(u), ...prueba };
  return h('span', { class: `cara${marco ? ` ${marco}` : ''}`, 'aria-hidden': 'true' },
    h('span', { class: 'cara-fondo', style: `background:${avatar ? `color-mix(in srgb, ${u.color} 26%, white)` : u.color}` }, avatar ? dibujoAvatar(avatar) : [...u.nombre][0]?.toUpperCase() ?? '♪'));
}

export const monedas = (precio: number, negras = false) => h('span', { class: 'monedas', 'aria-label': `${precio} ${precio === 1 ? 'tecla' : 'teclas'} ${negras ? (precio === 1 ? 'negra' : 'negras') : precio === 1 ? 'blanca' : 'blancas'}` }, tecla(negras), String(precio));
export function fichaSaldo() {
  const s = saldo();
  return h('span', { class: 'dato saldo' }, monedas(s.blancas), monedas(s.negras, true));
}
const comoGanar = () => h('p', { class: 'como-ganar' }, tecla(), ' 1 por cada minuto que practicas, salga como salga, y 5 por cada ★ nueva. ', tecla(true), ' 1 por cada premio o reto del día completo, y 3 por colección.');

// ---------- Colecciones ----------

export function panelColecciones(m: Marco) {
  return COLECCIONES.map(c => {
    const van = piezasDe(c), lista = completa(c), en = puesto.avatar === c.regalo.id;
    return h('section', { class: lista ? 'panel coleccion lista' : 'panel coleccion' },
      h('div', {}, h('h2', {}, c.nombre), h('p', {}, lista ? '¡Completa!' : `${c.como}. ${van} de ${c.piezas.length}`), dibujoPiezas(c.id, c.piezas.map(m.nombreNota), van)),
      h('div', { class: lista ? 'regalo' : 'regalo falta' }, dibujoAvatar(c.regalo), h('b', {}, c.regalo.nombre),
        lista ? h('button', { disabled: en, onclick: () => { poner('avatar', c.regalo.id); m.repintar(); } }, en ? 'En uso' : 'Usar de avatar') : h('small', {}, 'Al completarla: este avatar y 3 teclas negras')));
  });
}

// ---------- Tienda ----------

const NOMBRES: Record<Tipo, string> = { avatar: 'Avatares', marco: 'Marcos', teclas: 'Colores de las manos', confeti: 'Confeti' };
let viendo: Tipo = 'avatar';

function muestra(a: Articulo) {
  if (a.quien) return h('span', { class: 'muestra' }, dibujoAvatar({ quien: a.quien }));
  if (a.tipo === 'marco') return h('span', { class: 'muestra' }, cara(usuario, { marco: a.id }));
  if (a.colores) return h('span', { class: 'muestra manos' }, ...[a.colores[1], a.colores[0]].flatMap((c, i) => [0, 1, 2].map(k => h('i', { style: `background:${c};height:${[60, 84, 46, 70, 52, 88][i * 3 + k]}%` }))));
  return h('span', { class: 'muestra signos' }, ...a.signos!.concat(a.signos!, a.signos!).slice(0, 5).map((s, i) => h('i', { style: `color:${COLORES_CONFETI[i % 4]}` }, s)));
}
export const COLORES_CONFETI = ['#d8431f', '#ffb800', '#4f49cf', '#13965c'];

export function panelTienda(m: Marco) {
  const caja = h('div', { class: 'estante' });
  const usar = (a: Articulo) => { poner(a.tipo, puesto[a.tipo] === a.id ? undefined : a.id); m.repintar(); };
  const pinta = () => caja.replaceChildren(...TIENDA.filter(a => a.tipo === viendo).map(a => {
    const mio = tiene(a), en = puesto[a.tipo] === a.id;
    return h('button', { class: en ? 'articulo en-uso' : mio ? 'articulo mio' : 'articulo', onclick: () => (mio ? usar(a) : hojaCompra(a, m)) },
      muestra(a), h('b', {}, a.nombre), mio ? h('small', {}, en ? 'En uso. Quitar' : 'Usar') : monedas(a.precio, a.negras));
  }));
  pinta();
  return h('section', { class: 'panel tienda' }, h('h2', {}, 'Tienda'), comoGanar(),
    opciones('Qué ver', (Object.keys(NOMBRES) as Tipo[]).map(t => ({ valor: t, texto: NOMBRES[t] })), viendo, t => { viendo = t; pinta(); }), caja);
}

function hojaCompra(a: Articulo, m: Marco) {
  const s = saldo()[a.negras ? 'negras' : 'blancas'], falta = a.precio - s;
  m.mostrarHoja('compra', muestra(a), h('h2', {}, a.nombre),
    h('p', { class: 'texto' }, falta > 0 ? `Te faltan ${falta} ${a.negras ? `negras. Cada premio o reto del día completo da una.` : `blancas. Cada minuto de práctica da una, y cada ★ nueva, cinco.`}` : `Te quedarían ${-falta}.`),
    h('div', { class: 'acciones' }, h('button', { onclick: m.cerrar }, 'Volver'),
      falta <= 0 && h('button', { class: 'principal', onclick: () => { if (comprar(a)) { poner(a.tipo, a.id); m.arpegio([72, 76, 79, 84]); } m.cerrar(); m.repintar(); } }, 'Comprar ', monedas(a.precio, a.negras))));
}

// ---------- Gramola ----------

const dibujoDe = (p: Premio) => (p.cancion ? dibujoPremio({ forma: 'disco', grado: p.cancion.tono % 8, de: '♪' }) : dibujoAvatar(p));

export function panelGramola(m: Marco) {
  const maquina = dibujoGramola();
  const boton = (negro: boolean) => {
    const precio = GIRO[negro ? 'negro' : 'blanco'];
    const b = h('button', { class: negro ? 'giro negro' : 'giro principal', disabled: !alcanza(precio, negro) || !quedanFiguritas(negro) }, h('b', {}, negro ? 'Giro negro' : 'Girar'), monedas(precio, negro));
    b.onclick = () => {
      const p = girar(negro);
      if (!p) return;
      for (const x of maquina.parentElement!.querySelectorAll<HTMLButtonElement>('.giro')) x.disabled = true;
      maquina.classList.add('gira');
      m.arpegio([48, 52, 55, 60, 64]);
      setTimeout(() => hojaCapsula(p, m), calma.matches ? 100 : 1300);
    };
    return b;
  };
  const n = paraSeguro(), rarezas = Object.keys(RAREZAS) as Rareza[];
  return [
    h('section', { class: 'panel gramola' }, maquina, h('div', { class: 'gramola-lado' }, h('h2', {}, 'La Gramola'),
      h('p', {}, 'Dentro hay canciones cerradas, compositores y al elenco disfrazado. Nunca sale algo repetido.'),
      h('div', { class: 'giros' }, boton(false), boton(true)),
      h('p', {}, n === 1 ? 'El próximo giro es épico o legendario, seguro.' : `Épica o legendaria segura en ${n} giros. El giro negro da rara o mejor.`),
      h('details', {}, h('summary', {}, 'Qué puede salir'), h('table', {}, h('tr', {}, h('th', {}, ''), h('th', {}, 'Girar'), h('th', {}, 'Giro negro')),
        ...rarezas.map(r => h('tr', {}, h('td', {}, h('b', { style: `color:${RAREZAS[r].color}` }, RAREZAS[r].nombre), h('small', {}, RAREZAS[r].trae)), h('td', {}, `${RAREZAS[r].blanco} %`), h('td', {}, `${RAREZAS[r].negro} %`))))),
      comoGanar())),
    h('section', { class: 'panel' }, h('h2', {}, `Álbum: ${FIGURITAS.filter(f => sacada(f.id)).length} de ${FIGURITAS.length}`), ...[...rarezas].reverse().map(r => {
      const suyas = FIGURITAS.filter(f => f.rareza === r);
      return h('div', { class: 'grupo-medallas' }, h('h3', {}, RAREZAS[r].nombre, h('small', {}, `${suyas.filter(f => sacada(f.id)).length} de ${suyas.length}`)), h('div', { class: 'album' }, ...suyas.map(f => {
        const mia = sacada(f.id);
        return h('button', { class: mia ? 'figurita' : 'figurita falta', style: `--q:${RAREZAS[r].color}`, disabled: !mia, 'aria-label': mia ? f.nombre : 'Por descubrir', onclick: () => hojaFigurita(f, m) }, dibujoAvatar(f), h('small', {}, mia ? f.nombre : '?'));
      })));
    })),
  ];
}

const fichaDe = (p: Premio) => (p.compositor ? `${COMPOSITORES[p.compositor].anos}. ${COMPOSITORES[p.compositor].dato}` : p.cancion ? `De ${p.cancion.autor}. Ya está abierta en Canciones.` : '');

function hojaFigurita(p: Premio, m: Marco, nueva = false) {
  const en = puesto.avatar === p.id;
  m.mostrarHoja(`figura${nueva ? ' nueva' : ''}`, nueva && (p.rareza === 'epica' || p.rareza === 'legendaria') && m.confeti(),
    h('div', { class: `destello ${p.rareza}`, style: `--q:${RAREZAS[p.rareza].color}` }, dibujoDe(p)), h('p', { class: 'rareza', style: `--q:${RAREZAS[p.rareza].color}` }, p.cancion ? `Canción nueva · ${RAREZAS[p.rareza].nombre}` : RAREZAS[p.rareza].nombre),
    h('h2', {}, p.nombre), fichaDe(p) && h('p', { class: 'texto' }, fichaDe(p)),
    h('div', { class: 'acciones' }, h('button', { onclick: m.cerrar }, 'Listo'),
      p.cancion ? h('button', { class: 'principal', onclick: () => { m.cerrar(); m.verCanciones(); } }, 'Ir a Canciones')
        : h('button', { class: 'principal', disabled: en, onclick: () => { poner('avatar', p.id); m.cerrar(); m.repintar(); } }, en ? 'En uso' : 'Usar de avatar')));
}

/** La cápsula cerrada: se abre tocándola o con cualquier tecla del piano. */
function hojaCapsula(p: Premio, m: Marco) {
  m.repintar();
  let abierta = false;
  const abre = () => {
    if (abierta) return;
    abierta = true;
    m.esperarTecla();
    m.arpegio({ comun: [60, 64, 67], rara: [60, 64, 67, 72], epica: [60, 63, 67, 72, 75, 79], legendaria: [60, 64, 67, 72, 76, 79, 84, 88] }[p.rareza]);
    hojaFigurita(p, m, true);
  };
  const capsula = h('button', { class: 'capsula', style: `--q:${RAREZAS[p.rareza].color}`, 'aria-label': 'Abrir la cápsula', onclick: abre }, h('i'), h('i'));
  m.mostrarHoja('figura', capsula, h('h2', {}, '¿Qué será?'), h('p', { class: 'texto' }, 'Toca cualquier tecla de tu piano para abrirla, o toca la cápsula.'));
  m.esperarTecla(abre);
}

// ---------- Elegir avatar ----------

export function elegirAvatar(m: Marco, volver: () => void) {
  const mios = misAvatares();
  const pon = (id?: string) => { poner('avatar', id); m.repintar(); elegirAvatar(m, volver); };
  m.mostrarHoja('', h('h2', {}, 'Tu avatar'), !mios.length && h('p', { class: 'texto' }, 'Los avatares se ganan en Colecciones y en la Gramola, o se compran en la Tienda. Todo está en Premios.'),
    h('div', { class: 'album' }, h('button', { class: 'figurita', 'aria-pressed': String(!puesto.avatar), onclick: () => pon() }, cara(usuario, { avatar: undefined }), h('small', {}, 'Tu inicial')),
      ...mios.map(a => h('button', { class: 'figurita', 'aria-pressed': String(puesto.avatar === a.id), onclick: () => pon(a.id) }, dibujoAvatar(a), h('small', {}, a.nombre)))),
    h('div', { class: 'acciones' }, h('button', { class: 'principal', onclick: volver }, 'Listo')));
}

/** Piezas y teclas ganadas, para el final de la práctica. */
export function filasGanadas(g: { piezas: { c: typeof COLECCIONES[number]; van: number }[]; blancas: number; negras: number }, nombreNota: Marco['nombreNota']) {
  return [
    (g.blancas > 0 || g.negras > 0) && h('p', { class: 'gana-teclas' }, g.blancas > 0 && monedas(g.blancas), g.negras > 0 && monedas(g.negras, true)),
    ...g.piezas.slice(0, 2).map(({ c, van }) => h('div', { class: 'gana-pieza' }, h('b', {}, completa(c) ? `¡Completaste «${c.nombre}»! Ganaste a ${c.regalo.nombre}` : `${c.nombre}: ${van} de ${c.piezas.length}`),
      completa(c) ? dibujoAvatar(c.regalo) : dibujoPiezas(c.id, c.piezas.map(nombreNota), van))),
  ];
}
