// Pantallas de Premios donde se junta, se compra y se gira: colecciones, tienda y Gramola.
import { calma } from './animar';
import { Efectos, fondoDe, pielDe, pintarFondo } from './apariencia';
import { activarAudio, clic, ponerTimbre, presionar, soltar } from './audio';
import { dibujoAvatar, dibujoGramola, dibujoPiezas, dibujoPremio, tecla } from './coleccion';
import { COMPOSITORES } from './compositores';
import { CATALOGO, type Pieza } from './catalogo';
import { h, opciones } from './dom';
import { abierta } from './premios';
import { ajustarLienzo, dibujarTeclado, medirTeclas } from './teclado';
import { usuario, type Usuario } from './guardado';
import {
  abrirCapsula, precioCancion, ultimoPremio, COLECCIONES, FIGURITAS, GIRO, RAREZAS, TIENDA, alcanza, aspectoDeUsuario, completa, comprar, girar, misAvatares, misTitulos, ponerTitulo, tituloPuesto, paraSeguro, piezasDe, pintarTeclas, poner, puesto, quedanFiguritas, sacada, saldo, tiene,
  type Articulo, type Avatar, type Premio, type Rareza, type Tipo,
} from './tienda';

export interface Marco {
  mostrarHoja(clase: string, ...hijos: Parameters<typeof h>[2][]): void;
  cerrar(): void;
  repintar(): void;
  arpegio(notas: number[]): void;
  confeti(): HTMLElement;
  /** Avisa la próxima tecla que se toque en el piano. Devuelve si de verdad puede oírlo. */
  esperarTecla(f?: () => void): Promise<boolean>;
  verCanciones(): void;
  /** La hoja de una canción cerrada, donde se oye y se compra. */
  verCerrada(p: Pieza): void;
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
const comoGanar = () => h('p', { class: 'como-ganar' }, tecla(), ' 1 por cada minuto que practicas, salga como salga, y 5 por cada ★ nueva. ', tecla(true), ' 1 por cada premio, reto del día completo o canción en Desafío, y 3 por colección.');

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

const NOMBRES: Record<Tipo, string> = { piel: 'Teclados', efecto: 'Efectos', fondo: 'Fondos', sonido: 'Sonidos', avatar: 'Avatares', marco: 'Marcos', teclas: 'Manos', confeti: 'Confeti', metronomo: 'Metrónomos', color: 'Colores' };
let viendo: Tipo | 'cancion' = 'cancion';

function muestra(a: Articulo) {
  if (a.quien) return h('span', { class: 'muestra' }, dibujoAvatar({ quien: a.quien }));
  if (a.tipo === 'marco') return h('span', { class: 'muestra' }, cara(usuario, { marco: a.id }));
  if (['piel', 'efecto', 'fondo'].includes(a.tipo)) {
    const lienzo = h('canvas');
    // Se dibuja cuando ya tiene tamaño en pantalla.
    new ResizeObserver((_, o) => { if (lienzo.clientWidth) { o.disconnect(); escena(lienzo, a).cuadro(0); } }).observe(lienzo);
    return h('span', { class: 'muestra lienzo' }, lienzo);
  }
  if (a.tipo === 'sonido') return h('span', { class: 'muestra sonido' }, dibujoPremio({ forma: 'disco', grado: TIENDA.indexOf(a) % 8, de: '♪' }));
  if (a.tipo === 'metronomo') return h('span', { class: 'muestra' }, dibujoAvatar({ quien: 'tempo' }));
  if (a.tipo === 'color') return h('span', { class: 'muestra app', style: `--a:${a.colores![0]};--f:${a.colores![1]}` }, h('i'), h('i'), h('i'));
  if (a.colores) return h('span', { class: 'muestra manos' }, ...[a.colores[1], a.colores[0]].flatMap((c, i) => [0, 1, 2].map(k => h('i', { style: `background:${c};height:${[60, 84, 46, 70, 52, 88][i * 3 + k]}%` }))));
  return h('span', { class: 'muestra signos' }, ...a.signos!.concat(a.signos!, a.signos!).slice(0, 5).map((s, i) => h('i', { style: `color:${COLORES_CONFETI[i % 4]}` }, s)));
}
/** Un pedacito de la práctica con el artículo puesto. En la tienda queda quieto; en el probador se toca. */
function escena(lienzo: HTMLCanvasElement, a: Articulo) {
  const c = ajustarLienzo(lienzo), [w, alto] = [lienzo.clientWidth, lienzo.clientHeight];
  const chico = w < 200, base = alto * (a.tipo === 'piel' ? (chico ? 0 : 0.36) : 0.62);
  const { teclas } = medirTeclas(60, chico ? 64 : w < 420 ? 72 : 76, w);
  const efectos = new Efectos(), apretadas = new Set<number>();
  const efecto = a.tipo === 'efecto' ? a.id : puesto.efecto;
  const fondo = fondoDe(a.tipo === 'fondo' ? a.id : a.tipo === 'efecto' ? '' : undefined), piel = pielDe(a.tipo === 'piel' ? a.id : undefined);
  if (chico && a.tipo === 'efecto') { efectos.lanzar(w / 2, base, 0, efecto); efectos.dibujar(c, a.id === 'efecto-rayos' ? 0.02 : a.id === 'efecto-ondas' ? 0.3 : 0.22); }
  return {
    teclas, apretadas, base,
    lanza(tono: number) { const k = teclas.get(tono)!; if (!calma.matches) efectos.lanzar(k.x + k.ancho / 2, base, 0, efecto); },
    cuadro(dt: number) {
      c.clearRect(0, 0, w, alto);
      if (base) pintarFondo(c, w, base, fondo, calma.matches ? 0 : performance.now() / 1000);
      efectos.dibujar(c, dt);
      dibujarTeclado(c, teclas, base, alto - base, new Map(), apretadas, !chico, piel);
      c.fillStyle = piel.fieltro;
      if (base) c.fillRect(0, base - 2, w, 4);
    },
  };
}

/** Teclado para probar antes de comprar. Al cerrar la hoja, todo vuelve a lo que estaba puesto. */
function probador(a: Articulo) {
  const lienzo = h('canvas', { class: 'probador', role: 'img', 'aria-label': `Teclado para probar ${a.nombre}` });
  let e: ReturnType<typeof escena> | undefined;
  const dedos = new Map<number, number>();
  const suelta = (id: number) => { const t = dedos.get(id); if (t === undefined) return; dedos.delete(id); e?.apretadas.delete(t); soltar(t); };
  lienzo.onpointerdown = ev => {
    const r = lienzo.getBoundingClientRect(), [x, y] = [ev.clientX - r.left, ev.clientY - r.top - (e?.base ?? 0)];
    if (!e || y < 0) return;
    const debajo = [...e.teclas].filter(([, k]) => x >= k.x && x < k.x + k.ancho && (!k.negra || y < (r.height - e!.base) * 0.62));
    const tono = (debajo.find(([, k]) => k.negra) ?? debajo[0])?.[0];
    if (tono === undefined) return;
    lienzo.setPointerCapture(ev.pointerId);
    dedos.set(ev.pointerId, tono);
    e.apretadas.add(tono);
    e.lanza(tono);
    presionar(tono, 0.7);
  };
  lienzo.onpointerup = lienzo.onpointercancel = ev => suelta(ev.pointerId);
  if (a.tipo === 'sonido') ponerTimbre(a.id);
  let antes = 0;
  const cuadro = (t: number) => {
    if (!lienzo.isConnected || !lienzo.closest('dialog')?.open) { for (const id of [...dedos.keys()]) suelta(id); pintarTeclas(); return; }
    if (lienzo.clientWidth) { e ??= escena(lienzo, a); e.cuadro(Math.min((t - antes) / 1000, 0.1)); }
    antes = t;
    requestAnimationFrame(cuadro);
  };
  requestAnimationFrame(t => { antes = t; cuadro(t); });
  return lienzo;
}
/** Dos compases de cuatro. */
function oirMetronomo(a: Articulo) {
  activarAudio();
  for (let i = 0; i < 8; i++) setTimeout(() => clic(i % 4 === 0, a.id), i * 480);
}
const sePrueba = (a: Articulo) => ['piel', 'efecto', 'fondo', 'sonido'].includes(a.tipo);
export const COLORES_CONFETI = ['#d8431f', '#ffb800', '#4f49cf', '#13965c'];

export function panelTienda(m: Marco) {
  const caja = h('div', { class: 'estante' });
  const usar = (a: Articulo) => { poner(a.tipo, puesto[a.tipo] === a.id ? undefined : a.id); m.repintar(); };
  const cerradas = () => CATALOGO.filter(p => !abierta(p.id)).map(p => h('button', { class: 'articulo', onclick: () => m.verCerrada(p) },
    h('span', { class: 'muestra sonido' }, dibujoPremio({ forma: 'disco', grado: p.tono % 8, de: '♪' })), h('b', {}, p.nombre), h('small', {}, p.autor), monedas(precioCancion(p.id))));
  const pinta = () => viendo === 'cancion' ? caja.replaceChildren(...(cerradas().length ? cerradas() : [h('p', { class: 'texto' }, 'Ya tienes todas las canciones.')])) : caja.replaceChildren(...TIENDA.filter(a => a.tipo === viendo).map(a => {
    const mio = tiene(a), en = puesto[a.tipo] === a.id;
    return h('button', { class: en ? 'articulo en-uso' : mio ? 'articulo mio' : 'articulo', onclick: () => (mio ? usar(a) : hojaCompra(a, m)) },
      muestra(a), h('b', {}, a.nombre), mio ? h('small', {}, en ? 'En uso. Quitar' : 'Usar') : a.rareza ? h('small', { class: 'en-gramola', style: `--q:${RAREZAS[a.rareza].color}` }, 'En la Gramola') : monedas(a.precio, a.negras));
  }));
  pinta();
  return h('section', { class: 'panel tienda' }, h('h2', {}, 'Tienda'), comoGanar(),
    opciones<Tipo | 'cancion'>('Qué ver', [{ valor: 'cancion', texto: 'Canciones' }, ...(Object.keys(NOMBRES) as Tipo[]).map(t => ({ valor: t, texto: NOMBRES[t] }))], viendo, t => { viendo = t; pinta(); }), caja);
}

function hojaCompra(a: Articulo, m: Marco) {
  const s = saldo()[a.negras ? 'negras' : 'blancas'], falta = a.precio - s;
  m.mostrarHoja('compra', sePrueba(a) ? probador(a) : muestra(a), h('h2', {}, a.nombre), sePrueba(a) && h('p', { class: 'pista' }, a.tipo === 'fondo' ? 'Se ve en la vista Cascada.' : a.tipo === 'sonido' ? 'Toca las teclas: así sonará la app.' : 'Toca las teclas para probarlo.'),
    a.tipo === 'metronomo' && h('button', { class: 'oir', onclick: () => oirMetronomo(a) }, 'Oírlo'), a.tipo === 'metronomo' && h('p', { class: 'pista' }, 'Con micrófono suena el de siempre, para no confundir a tu Oído.'),
    a.tipo === 'color' && h('p', { class: 'pista' }, 'Cambia los botones y el fondo de la app.'),
    h('p', { class: 'texto' }, a.rareza ? `Sale de la Gramola, en los premios ${a.rareza === 'epica' ? 'épicos' : 'legendarios'}.` : falta > 0 ? `Te faltan ${falta} ${a.negras ? `negras. Cada premio o reto del día completo da una.` : `blancas. Cada minuto de práctica da una, y cada ★ nueva, cinco.`}` : `Te quedarían ${-falta}.`),
    h('div', { class: 'acciones' }, h('button', { onclick: m.cerrar }, 'Volver'),
      !a.rareza && falta <= 0 && h('button', { class: 'principal', onclick: () => { if (comprar(a)) { poner(a.tipo, a.id); m.arpegio([72, 76, 79, 84]); } m.cerrar(); m.repintar(); } }, 'Comprar ', monedas(a.precio, a.negras))));
}

// ---------- Gramola ----------

const dibujoDe = (p: Premio) => (p.articulo ? muestra(p.articulo) : p.cancion ? dibujoPremio({ forma: 'disco', grado: p.cancion.tono % 8, de: '♪' }) : dibujoAvatar(p));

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
      setTimeout(() => hojaCapsula(p, negro, m), calma.matches ? 100 : 1300);
    };
    return b;
  };
  const ultimo = ultimoPremio();
  const n = paraSeguro(), rarezas = Object.keys(RAREZAS) as Rareza[];
  return [
    h('section', { class: 'panel gramola' }, maquina, h('div', { class: 'gramola-lado' }, h('h2', {}, 'La Gramola'),
      h('p', {}, 'Dentro hay canciones cerradas, compositores, el elenco disfrazado y teclados, efectos y fondos que no están a la venta. Nunca sale algo repetido.'),
      h('div', { class: 'giros' }, boton(false), boton(true)),
      ultimo && h('p', {}, 'Lo último que te salió: ', h('button', { class: 'ultimo-premio', onclick: () => hojaFigurita(ultimo, m) }, ultimo.nombre)),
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

const fichaDe = (p: Premio) => (p.compositor ? `${COMPOSITORES[p.compositor].anos}. ${COMPOSITORES[p.compositor].dato}` : p.cancion ? `De ${p.cancion.autor}. Ya está abierta en Canciones.` : p.articulo ? `${{ piel: 'Un teclado nuevo', efecto: 'Un efecto al acertar', fondo: 'Un fondo para la cascada', sonido: 'Un sonido para tu piano' }[p.articulo.tipo as string]}. Queda en tu Tienda.` : '');

function hojaFigurita(p: Premio, m: Marco, nueva = false) {
  const tipo = p.articulo?.tipo ?? 'avatar', en = puesto[tipo] === p.id;
  m.mostrarHoja(`figura${nueva ? ' nueva' : ''}`, nueva && (p.rareza === 'epica' || p.rareza === 'legendaria') && m.confeti(),
    h('div', { class: `destello ${p.rareza}`, style: `--q:${RAREZAS[p.rareza].color}` }, dibujoDe(p)), h('p', { class: 'rareza', style: `--q:${RAREZAS[p.rareza].color}` }, p.cancion ? `Canción nueva · ${RAREZAS[p.rareza].nombre}` : RAREZAS[p.rareza].nombre),
    h('h2', {}, p.nombre), fichaDe(p) && h('p', { class: 'texto' }, fichaDe(p)),
    h('div', { class: 'acciones' }, h('button', { onclick: m.cerrar }, 'Listo'),
      p.cancion ? h('button', { class: 'principal', onclick: () => { m.cerrar(); m.verCanciones(); } }, 'Ir a Canciones')
        : h('button', { class: 'principal', disabled: en, onclick: () => { poner(tipo, p.id); m.cerrar(); m.repintar(); } }, en ? 'En uso' : p.articulo ? 'Usar' : 'Usar de avatar')));
}

/** La cápsula cerrada: se abre tocándola o con cualquier tecla del piano. Se cobra al abrirla. */
function hojaCapsula(p: Premio, negro: boolean, m: Marco) {
  m.repintar();
  let abierta = false;
  const abre = () => {
    if (abierta) return;
    abierta = true;
    void m.esperarTecla();
    if (!abrirCapsula(p, negro)) return m.cerrar();
    m.repintar();
    m.arpegio({ comun: [60, 64, 67], rara: [60, 64, 67, 72], epica: [60, 63, 67, 72, 75, 79], legendaria: [60, 64, 67, 72, 76, 79, 84, 88] }[p.rareza]);
    hojaFigurita(p, m, true);
  };
  const capsula = h('button', { class: 'capsula', style: `--q:${RAREZAS[p.rareza].color}`, 'aria-label': 'Abrir la cápsula', onclick: abre }, h('i'), h('i'));
  const texto = h('p', { class: 'texto', role: 'status' }, 'Toca la cápsula para abrirla. Las teclas se gastan recién al abrirla.');
  m.mostrarHoja('figura', capsula, h('h2', {}, '¿Qué será?'), texto);
  // Solo se ofrece el piano si de verdad se puede oír.
  void m.esperarTecla(abre).then(oye => { if (oye && !abierta) texto.textContent = 'Toca cualquier tecla de tu piano, o la cápsula. Las teclas se gastan recién al abrirla.'; });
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

/** El título que va bajo el nombre: el rango de ahora, uno ya ganado o ninguno. */
export function elegirTitulo(m: Marco, volver: () => void) {
  const pon = (id?: string | false) => { ponerTitulo(id); m.repintar(); volver(); };
  const boton = (texto: string, detalle: string, en: boolean, id?: string | false) => h('button', { 'aria-pressed': String(en), onclick: () => pon(id) }, h('b', {}, texto), detalle && h('small', {}, detalle));
  const puestoAhora = tituloPuesto();
  m.mostrarHoja('', h('h2', {}, 'Tu título'), h('p', { class: 'texto' }, 'Va junto a tu nombre. Ganas uno con cada rango y otro cuando te haces inseparable de alguien del elenco.'),
    h('div', { class: 'tarjetas titulos' }, boton('Mi rango de ahora', 'Cambia solo cuando subes', puestoAhora?.id === ''), ...misTitulos().map(t => boton(t.nombre, '', puestoAhora?.id === t.id, t.id)), boton('Ninguno', '', !puestoAhora, false)),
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
