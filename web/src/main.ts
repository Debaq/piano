import '@fontsource-variable/bricolage-grotesque';
import './style.css';
import iniciarWasm, { Motor } from './wasm/motor.js';
import { trasActualizar, vigilarVersion } from './actualizar';
import { abrirActividad, dibujarMuestra, enActividad, esperadasEnActividad, masFacil, teclaEnActividad, type Actividad, type Marco as MarcoJuego } from './actividades';
import { animarCamino, animarFinal, mascota } from './animar';
import { activarAudio, ponerVolumen, sonar, sonoHace, sesionDeAudio, presionar as sonarTecla, soltar as callarTecla, pedal as sostener } from './audio';
import { Ayuda, ETAPAS, LECCIONES, UNIDADES, guiaDe, unidadDe, type Leccion, type Unidad, conPedal } from './camino';
import { CATALOGO, NIVELES, abrirIncluida, incluida, type Abrir, type Pieza } from './catalogo';
import { $, h, opciones } from './dom';
import { evaluar } from './evaluacion';
import { elegirPorDibujo, enPalabras, fijarPiano, mostrarMiPiano, vigilaOctava, type Marco as MarcoTeclado } from './mi-teclado';
import { PASO, PRUEBAS, falta, convalidar, etapaSabida, guardarMedia, mediaDe, pasada } from './nivelacion';
import { aMano, dibujarMano, glosario, porVer, verLaminas, type Marco as MarcoLamina } from './laminas';
import { BOTON, type Ejercicio } from './mejorar';
import { conSignos, fuentesListas, letras } from './fuentes';
import { FORMAS, dibujoPlanta, dibujoPremio } from './coleccion';
import { alcanza, aspectoDeUsuario, companero, comprarCancion, precioCancion, saldo, pintarTeclas, poner, puedeAcompanar, revisarTeclas, signosConfeti, tituloPuesto } from './tienda';
import { monedas, COLORES_CONFETI, cara, elegirAvatar, elegirTitulo, fichaSaldo, filasGanadas, panelColecciones, panelGramola, panelTienda, type Marco } from './tienda-vista';
import { ELENCO, QUIENES, callarVoz, frase, hablar, puedeHablar, type Animo, type Linea, type Quien } from './elenco';
import {
  ajustes, minutosTotales, anotar, anotarLeccion, anotarPaso, corregirMano, manosCorregidas, dibujoEstrellas, estrellas, guardarAjustes, importadas, importar,
  guardar, leer, mejor, mejorLeccion, minutosHoy, diasSinTocar, hoy, pasoRuta, quitar, rachaDias, COMODINES_MAX, apuntar,
  borrarUsuario, cambiarA, crearUsuario, nombrar, usuario, usuarios, type Importada, type Usuario,
  type Apunte,
} from './guardado';
import * as microfono from './microfono';
import { callarToma, filaToma, guardarToma, puedeGrabarse, quitarTomasDe, tomas, type Toma } from './toma';
import * as avanzado from './oido-avanzado';
import { enGrabar, grabar, type Marco as MarcoGrabar } from './grabar';
import { cable, conectarMidi, hayMidi } from './midi';
import { resumenPedal } from './pedal';
import { CUANTOS_RANGOS, MEDALLAS, PASOS_COMPLETA, abierta, amistad, costoDe, desafioHecho, estrellasCancion, ganada, proxima, rango, revisar, dejarParaDespues, hecha, siguienteLeccion, totalEstrellas, type Medalla } from './premios';
import { COLOR_ESTADO, aMedida, dibujarMapa, type Sala } from './lectura';
import { anotarSinParar, nivelSinParar, pasoLectura, NIVELES_LECTURA, QUE_TRAE, anotarLectura, anotarNota, firmes, inventarMelodia, lasQueCuestan, nivelLectura, tapaLectura } from './lectura-datos';
import { atrapa, concierto, cuerda, eco, memorice, type OpcionesConcierto, type Resultado as Partida } from './juegos';
import { vecesJugado, POR_JUEGO, leyoHoy, pagarLectura, LISTA, abrirSorpresa, anotarJuego, da, dejarRegalo, marca, pendiente, quizasSorpresa, type Juego } from './juegos-datos';
import { retosCompletos, anotarReto, limpiarRepasos, quitarRepaso, repasoDeHoy, retoHecho, retosDe } from './retos';
import { anotarErrores, olvidar, type Repaso } from './repaso';
import { ESCUCHA, ESPERA, RITMO, ajustarRetraso, cerrarPractica, corregirEn, corrigiendo, cuadro, desdeElPrincipio, masLento, moverPartitura, notaSoltada, notaTocada, pedalMovido, pausarSiToca, porOir, yaAcertadas, practicar, siReacciona, soltarTodo, teclaEn, unaPedida, type Resultado, type Sesion } from './practica';
import { crearRespaldo, esMasNueva, leerRespaldo, parejas, restaurar } from './respaldo';
import { puedeCuadros } from './cuadros';
import { enviar, recibir } from './traspaso';
import { comparar, enTexto, resumenDe, titular } from './resumen';
import { NOMBRE_VERSION, claveDe, enVersion, nivelesDe, partes, type Version } from './versiones';
import { COLOR, LETRA, TINTA, ajustarLienzo, conCifra, cualEs, dibujarTeclado, dondeEsta, esNegra, medirTeclas, nombre, type Marca } from './teclado';
import { NOVEDADES, hayNovedades, novedadesVistas } from './novedades';
import { anotarPractica, apagarAviso, calendario, encenderAviso, horaRecordatorio, puedeAvisar } from './recordatorio';
import { dibujarDisco, dibujarPortada, type Aspecto } from './vista';

declare const VERSION: { commit: string; fecha: string; hecha: number };
const REPO = 'https://github.com/Debaq/piano';
const enlace = (href: string, texto: string, clase = '') => h('a', { href, class: clase, target: '_blank', rel: 'noopener' }, texto);

type Seccion = 'aprender' | 'canciones' | 'premios' | 'ajustes';
const hoja = $<HTMLDialogElement>('hoja');
let seccion: Seccion = 'aprender';
let midi = { texto: hayMidi ? 'Sin piano conectado' : 'Este navegador no recibe MIDI', conectado: false };
let alTocarTecla: ((tono: number) => void) | undefined;
/** Mientras se graba, recibe lo que llega por cable tal como viene. */
let grabadora: Parameters<MarcoGrabar['porCable']>[0];
const apretadas = new Set<number>();
let instalador: (Event & { prompt(): Promise<unknown> }) | undefined;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); instalador = e as typeof instalador; });
addEventListener('appinstalled', () => { instalador = undefined; if (seccion === 'ajustes') void ir('ajustes'); });

/** El micrófono está encendido solo para una tecla cualquiera, como la que abre la cápsula. */
let oyendoCualquiera = false;
const TODAS = Uint8Array.from({ length: 61 }, (_, i) => 36 + i);

const oyente = {
  // Esperando cualquier tecla, y ya sin el eco de la propia app.
  esperadas: () => (oyendoCualquiera ? (sonoHace() > 0.8 ? TODAS : new Uint8Array()) : enActividad() ? esperadasEnActividad() : porOir()),
  acertadas: () => (oyendoCualquiera || enActividad() ? new Uint8Array() : yaAcertadas()),
  nota: (t: number) => { presionar(t, 0.7, false); setTimeout(() => soltar(t), 250); },
};
/** Un mensaje corto que no interrumpe. */
function avisar(texto: string) {
  document.querySelector('.recado')?.remove();
  const e = h('div', { class: 'recado', role: 'status' }, texto);
  document.body.append(e);
  setTimeout(() => e.remove(), 7000);
}
// Lo que falla sin que nadie lo espere se dice: un botón que no hace nada parece roto.
addEventListener('unhandledrejection', e => { console.error(e.reason); if ((e.reason as Error | undefined)?.name !== 'AbortError') avisar('Eso no se pudo abrir. Prueba otra vez.'); });
microfono.siVuelveAlClasico(motivo => { ajustarRetraso(); avisar(motivo); });

/** Una pregunta con botones: lo elegido, o nada si cierra la hoja. */
function preguntar<T>(cabeza: Node[], botones: { valor: T; texto: string; detalle?: string }[]) {
  return new Promise<T | undefined>(listo => {
    let elegido: T | undefined;
    mostrarHoja('', ...cabeza, h('div', { class: 'tarjetas como-oigo' }, ...botones.map(b => h('button', { onclick: () => { elegido = b.valor; hoja.close(); } }, h('b', {}, b.texto), b.detalle ? h('small', {}, b.detalle) : undefined))));
    // El cierre de la hoja anterior avisa tarde, con esta ya abierta: ese no cuenta.
    const alCerrar = () => { if (hoja.open) return; hoja.removeEventListener('close', alCerrar); listo(elegido); };
    hoja.addEventListener('close', alCerrar);
  });
}
/** Eligió tocar en la pantalla: no se le vuelve a preguntar hasta que abra la app de nuevo. */
let conPantalla = false;

/** Se asegura de que la app pueda oír el piano antes de partir. Devuelve false si prefirió no seguir. */
async function escuchar(clasico = false): Promise<boolean> {
  if (conPantalla || midi.conectado) return true;
  if (ajustes.entrada !== 'microfono') {
    const como = await preguntar([h('h2', {}, '¿Cómo te escucho?'), h('p', { class: 'texto' }, 'Todavía no oigo tu piano.')], [
      { valor: 'microfono' as const, texto: 'Con el micrófono', detalle: 'Para cualquier piano. Deja el aparato cerca.' },
      ...(hayMidi ? [{ valor: 'cable' as const, texto: 'Con cable USB', detalle: 'Para pianos digitales y teclados.' }] : []),
      { valor: 'pantalla' as const, texto: 'Toco en la pantalla', detalle: 'Sin piano, por ahora.' },
    ]);
    if (!como) return false;
    if (como === 'pantalla') return (conPantalla = true);
    if (como === 'cable') {
      await conectar();
      if (!midi.conectado) avisar('No encuentro el piano. Revisa el cable y que esté encendido, o usa el micrófono.');
      return midi.conectado || escuchar(clasico);
    }
    ajustes.entrada = 'microfono';
    guardarAjustes();
    document.getElementById('estado-midi')?.replaceWith(estadoMidi());
  }
  try {
    await microfono.encender(oyente, clasico);
    return true;
  } catch (e) {
    console.warn(e);
    const que = await preguntar([h('h2', {}, 'No pude usar el micrófono'), h('p', { class: 'texto' }, 'Toca el candado junto a la dirección y permite el micrófono. También puedes conectar el piano por USB.')], [
      { valor: 'otra' as const, texto: 'Probar otra vez' }, { valor: 'pantalla' as const, texto: 'Toco en la pantalla' }]);
    if (que === 'pantalla') return (conPantalla = true);
    return que === 'otra' && escuchar(clasico);
  }
}
/** Se cortó a mitad de camino: lo enciende de nuevo, o pregunta, apenas la app esté a la vista. */
let cortado = false;
async function recuperarOido() {
  if (!cortado || document.hidden) return;
  cortado = false;
  if ($('practica').hidden && $('actividad').hidden) return;
  if (!(await escuchar())) return avisar('Ya no te escucho. Sal y vuelve a entrar para elegir cómo oírte.');
  ajustarRetraso();
  if (microfono.activo()) avisar('El micrófono se había cortado. Ya te escucho de nuevo.');
}
microfono.siSeCorta(() => { cortado = true; void recuperarOido(); });
document.addEventListener('visibilitychange', () => void recuperarOido());

async function empezarSesion(sesion: Sesion) {
  if (sesion.modo !== ESCUCHA && !(await escuchar())) { sesion.motor.free(); return; }
  practicar(sesion);
}
let repintarMini: (() => void) | undefined;

function mostrarHoja(clase: string, ...hijos: Parameters<typeof h>[2][]) {
  hoja.className = clase;
  hoja.replaceChildren(...hijos.filter((x): x is Node => x instanceof Node));
  if (!hoja.open) hoja.showModal();
  hoja.scrollTop = 0;
}
hoja.addEventListener('close', () => { callarVoz(); callarToma(); marco.esperarTecla(); });
hoja.addEventListener('click', e => { if (e.target === hoja && !hoja.classList.contains('final')) hoja.close(); });

// ---------- Los personajes ----------

const ALTAVOZ = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/></svg>';
/** Alguien del elenco con su globo. Con `solo`, lee en voz alta si así se eligió. */
function dialogo(q: Quien, animo: Animo, texto: string, titulo?: string, solo = false) {
  const p = ELENCO[q];
  const altavoz = h('button', { class: 'altavoz', type: 'button', 'aria-label': `Escuchar a ${p.nombre}`, onclick: () => hablar(q, texto) });
  altavoz.innerHTML = ALTAVOZ;
  if (solo && ajustes.hablan) hablar(q, texto);
  return h('div', { class: 'explica' }, mascota(q, animo), h('div', {}, titulo !== undefined && h('h2', {}, titulo),
    h('div', { class: 'globo', style: `--q:${p.color}` }, h('b', { class: 'habla' }, p.nombre), h('p', { class: 'texto' }, texto), puedeHablar && altavoz)));
}
const retrato = (q: Quien) => h('span', { class: 'retrato', style: `--q:${ELENCO[q].color}`, 'aria-hidden': 'true' }, mascota(q, 'sigue'));

/** Conversación al empezar una unidad: una línea por toque. */
function verEscena(u: Unidad, luego: () => void, k = 0) {
  const lineas: Linea[] = u.escena;
  const [q, texto] = lineas[k];
  const ultima = k === lineas.length - 1;
  const seguir = () => { callarVoz(); if (ultima) luego(); else verEscena(u, luego, k + 1); };
  mostrarHoja('escena', h('p', { class: 'migaja' }, `Etapa ${u.etapa} · ${u.nombre}`), dialogo(q, k % 2 ? 'sigue' : 'hola', conCifra(texto), undefined, true),
    h('div', { class: 'puntos', 'aria-hidden': 'true' }, ...lineas.map((_, i) => h('i', { class: i === k ? 'va' : '' }))),
    h('div', { class: 'acciones' }, !ultima && h('button', { onclick: () => { callarVoz(); luego(); } }, 'Saltar'), h('button', { class: 'principal', onclick: seguir }, ultima ? 'Vamos' : 'Sigue')));
}
const vistas = new Set(leer<string[]>('escenas', []));

/** Quien acompaña lo que se está tocando: reacciona en la práctica y cierra al final. */
let anfitrion: Quien = 'cola';
/** El que eligió la persona, si ya son amigos; si no, quien guía. */
const acompana = () => companero() ?? anfitrion;
let ultimaReaccion = -Infinity;
siReacciona((que, n, tonos = []) => {
  const quitar = () => document.querySelector('.comenta')?.remove();
  if (que === 'nada') return quitar();
  if (que !== 'tecla' && performance.now() - ultimaReaccion < 9000) return;
  ultimaReaccion = performance.now();
  quitar();
  const suena = () => tonos.forEach(t => sonar(t, 0.9, 0.5));
  const texto = que === 'racha' ? `¡${n} seguidas!` : que === 'perdido' ? 'Espera el próximo 1 y vuelve a entrar' : que === 'tecla' ? dondeEsta(tonos, !conPantalla) : '¿Vamos más lento?';
  const e = h('div', { class: 'comenta', role: 'status', style: `--q:${ELENCO[acompana()].color}` }, mascota(acompana(), que === 'racha' ? 'feliz' : 'sigue'), h('span', {}, texto),
    que === 'tecla' && h('button', { onclick: suena }, 'Oírla'), que === 'enredo' && h('button', { onclick: () => { masLento(); e.remove(); } }, 'Más lento'));
  $('escena').append(e);
  // Dónde está la tecla se queda hasta que la encuentre.
  if (que === 'tecla') suena();
  else setTimeout(() => e.remove(), que === 'enredo' ? 7000 : 2800);
});

/** Un personaje distinto cada día, con algo que contar. Tocarlo trae otra cosa. */
/** Quien vuelve tras unos días parte por algo que ya le sale. Va primero que todo. */
function bienvenida() {
  const conocida = usuario.nombre && ajustes.nivel && diasSinTocar() >= 3 && LECCIONES.findLast(l => !l.actividad && hecha(l));
  return conocida && h('section', { class: 'visita' }, dialogo('memo', 'feliz', `¡Qué bueno verte! Te guardé el lugar, no se perdió nada. ¿Calentamos con «${titulo(conocida)}», que ya te sale?`),
    h('button', { class: 'principal', onclick: () => void tocarLeccion(conocida, ESPERA) }, 'Calentar'));
}
function visitaDeHoy() {
  if (!usuario.nombre || !ajustes.nivel) return document.createDocumentFragment();
  // Chispa ya sale en el reto.
  const pueden = QUIENES.filter(x => x !== 'chispa');
  const q = pueden[[...hoy()].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % pueden.length];
  const caja = h('section', { class: 'visita' });
  const datos = ELENCO[q].dato;
  let i = new Date().getDate() % datos.length;
  const pinta = (texto: string, animo: Animo) => caja.replaceChildren(dialogo(q, animo, conCifra(texto)),
    h('button', { onclick: () => { i = (i + 1) % datos.length; pinta(datos[i], 'feliz'); } }, 'Cuéntame otra'));
  pinta(minutosHoy() ? datos[i] : frase(q, 'saluda'), 'hola');
  return caja;
}

// ---------- Marco ----------

/** Contenido de la sección, con la versión arriba y la licencia abajo. */
function ponerSeccion(nodos: Node[]) {
  $('seccion').replaceChildren(enlace(`${REPO}/commit/${VERSION.commit}`, `Versión ${VERSION.commit} · ${VERSION.fecha}`, 'version'), ...nodos,
    h('footer', {}, '© 2026 Debaq · ', enlace(`${REPO}/blob/main/LICENSE`, 'Licencia MIT'), ' · ', enlace(`${REPO}#origen-de-la-música-y-los-sonidos`, 'Música y sonidos')));
}

async function ir(s: Seccion) {
  const cambia = seccion !== s || !$('seccion').firstChild;
  seccion = s;
  alTocarTecla = repintarMini = undefined;
  if ($('practica').hidden) microfono.apagar();
  for (const b of $('menu').querySelectorAll<HTMLButtonElement>('[data-s]')) {
    if (b.dataset.s === s) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  }
  // Mientras se arma la lista de canciones sigue a la vista lo anterior.
  $('seccion').setAttribute('aria-busy', 'true');
  let nodos: Node[];
  try { nodos = s === 'aprender' ? aprender() : s === 'canciones' ? await canciones() : s === 'premios' ? premios() : miPiano(); }
  finally { if (seccion === s) $('seccion').removeAttribute('aria-busy'); }
  if (seccion === s) {
    $('seccion').classList.toggle('entra', cambia);
    ponerSeccion(nodos);
    if (cambia) animarCamino($('seccion'));
  }
  (repintarMini as (() => void) | undefined)?.();
}
for (const b of $('menu').querySelectorAll<HTMLButtonElement>('[data-s]')) b.onclick = () => { void ir(b.dataset.s as Seccion); $('seccion').scrollTop = 0; };

const fichaEstrellas = () => h('button', { class: 'dato oro', 'aria-label': `${totalEstrellas()} estrellas`, onclick: () => ir('premios') }, h('i', {}, '★'), String(totalEstrellas()));
const avance = (v: number, de: number) => h('span', { class: 'barra' }, h('i', { style: `width:${Math.min(100, Math.max(0, v / de) * 100)}%` }));

// ---------- Quién toca ----------

const marco: Marco = {
  mostrarHoja, cerrar: () => hoja.close(), repintar: () => { pintarUsuario(); void ir(seccion); }, arpegio: n => arpegio(n), confeti: () => confeti(),
  esperarTecla: async f => {
    alTocarTecla = f;
    if (!f) {
      if (oyendoCualquiera && $('practica').hidden) microfono.apagar();
      return (oyendoCualquiera = false);
    }
    if (midi.conectado) return true;
    if (ajustes.entrada !== 'microfono') return false;
    oyendoCualquiera = true;
    const oye = await microfono.encender(oyente).then(() => true, () => false);
    // La cerró mientras se encendía.
    if (alTocarTecla !== f) { if ($('practica').hidden) microfono.apagar(); return false; }
    return (oyendoCualquiera = oye);
  }, verCanciones: () => void ir('canciones'), verCerrada: p => hojaCerrada(p), nombreNota: conCifra,
};
const pintarUsuario = () => $('quien').replaceChildren(cara(usuario), h('small', {}, usuario.nombre));
function pedirNombre(boton: string, actual: string, listo: (nombre: string) => void) {
  const campo = h('input', { class: 'nombre', maxlength: 20, placeholder: 'Tu nombre', 'aria-label': 'Nombre', autocomplete: 'off', value: actual });
  return h('form', {
    class: 'fila', onsubmit: (e: Event) => { e.preventDefault(); const n = campo.value.trim(); if (n) listo(n); else campo.focus(); },
  }, campo, h('button', { class: 'principal' }, boton));
}
function hojaUsuarios() {
  const nueva = () => mostrarHoja('', h('h2', {}, 'Persona nueva'), h('p', { class: 'texto' }, 'Parte con su propio camino, sus estrellas y sus medallas.'), pedirNombre('Empezar', '', crearUsuario));
  const editar = (u: Usuario) => {
    const borrar = h('button', {
      onclick: () => {
        if (borrar.dataset.seguro) { void quitarTomasDe(u.id).catch(console.warn).then(() => { borrarUsuario(u); hojaUsuarios(); }); return; }
        borrar.dataset.seguro = '1';
        borrar.textContent = `Sí, borrar todo el avance de ${u.nombre || 'esta persona'}`;
      },
    }, 'Borrar persona');
    mostrarHoja('', h('h2', {}, u.nombre || 'Sin nombre'), h('div', { style: 'margin-top:16px' }, pedirNombre('Guardar', u.nombre, n => { nombrar(u, n); pintarUsuario(); void ir(seccion); hojaUsuarios(); })),
      h('div', { class: 'acciones' }, usuarios.length > 1 && borrar, u === usuario && h('button', { onclick: () => elegirAvatar(marco, () => editar(u)) }, 'Cambiar avatar'), u === usuario && h('button', { onclick: () => elegirTitulo(marco, () => editar(u)) }, 'Cambiar título'), h('button', { onclick: hojaUsuarios }, 'Volver')));
  };
  mostrarHoja('', h('h2', {}, '¿Quién toca?'), h('div', { class: 'personas' },
    ...usuarios.map(u => h('div', {}, h('button', { class: 'persona', 'aria-current': u === usuario ? 'true' : undefined, onclick: () => { if (u === usuario) { sessionStorage.setItem('elegido', '1'); hoja.close(); } else cambiarA(u); } }, cara(u), h('b', {}, u.nombre || 'Sin nombre'), h('small', {}, u === usuario ? tituloPuesto()?.nombre ?? '' : aspectoDeUsuario(u).titulo ?? '')),
      h('button', { class: 'editar', 'aria-label': `Editar ${u.nombre}`, onclick: () => editar(u) }, 'Editar'))),
    h('div', {}, h('button', { class: 'persona', onclick: nueva }, h('span', { class: 'cara mas-uno', 'aria-hidden': 'true' }, '+'), h('b', {}, 'Agregar')))));
}
$('quien').onclick = hojaUsuarios;

function estadoMidi() {
  const mic = ajustes.entrada === 'microfono';
  const listo = mic || midi.conectado;
  return h('button', { class: 'dato', id: 'estado-midi', onclick: () => (listo || !hayMidi ? ir('ajustes') : conectar()) },
    h('i', { class: listo ? 'punto si' : 'punto' }),
    mic ? (ajustes.perfil.length ? 'Micrófono entrenado' : 'Micrófono') : midi.conectado ? midi.texto : hayMidi ? 'Conectar piano' : 'Elegir entrada');
}

// ---------- Aprender ----------

const contar = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
const PLANTAS = MEDALLAS.filter(m => m.forma === 'planta');
/** La racha de días es una planta: crece con los días seguidos y se marchita sin práctica, pero no muere ni se achica. */
function fichaRacha() {
  const r = rachaDias();
  const grado = r.mejor ? PLANTAS.filter(m => r.mejor >= m.de).length - 1 : -2;
  const sigue = PLANTAS[Math.max(0, grado + 1)];
  const regada = diasSinTocar() === 0 && r.mejor > 0;
  const texto = !r.mejor ? 'Planta tu semilla' : r.dias ? contar(r.dias, 'día seguido', 'días seguidos') : ['', 'Tu planta tiene sed', 'Tu planta se marchita', 'Tu planta está seca'][r.sed];
  const estado = !r.mejor ? 'Toca 1 minuto hoy y brota tu semilla. Después riégala tocando un poco cada día.'
    : regada ? (r.sed ? `Hoy ya la regaste y se está recuperando. Con ${contar(r.sed, 'día más', 'días más')} de práctica queda como nueva.` : 'Hoy ya la regaste. Está feliz.')
    : r.sed > 1 ? `Toca 1 minuto hoy y empieza a recuperarse. En ${r.sed} días de práctica queda como nueva.`
    : r.sed ? 'Toca 1 minuto hoy y se recupera.' : 'Hoy le falta agua: toca 1 minuto para regarla.';
  const faltan = sigue && sigue.de - r.dias;
  return h('button', { class: 'dato', id: 'racha-dias', onclick: () => mostrarHoja('racha', h('div', { class: 'planta-grande' }, dibujoPlanta(grado, r.sed)), h('h2', {}, texto),
    h('p', { class: 'texto', id: 'planta-estado' }, estado),
    r.mejor > 0 && sigue && h('p', { class: 'texto' }, `${faltan === 1 ? 'Le falta 1 día seguido' : `Le faltan ${faltan} días seguidos`} para crecer.`),
    h('div', { class: 'planta-etapas' }, ...PLANTAS.map((m, i) => h('span', {}, dibujoPremio(m, i <= grado), h('small', {}, `${m.de} días`)))),
    r.usados > 0 && h('p', { class: 'texto' }, r.usados === 1 ? 'Un comodín la cuidó el día que no tocaste.' : `${r.usados} comodines la cuidaron los días que no tocaste.`),
    !r.dias && r.comodines > 0 && h('p', { class: 'texto' }, 'Faltaste más días de los que cubrían tus comodines, así que no se gastaron.'),
    h('p', { class: 'texto' }, `Tienes ${contar(r.comodines, 'comodín', 'comodines')}. Cada uno la cuida un día sin tocar, y puedes guardar ${COMODINES_MAX}.${r.comodines < COMODINES_MAX ? ` El próximo llega ${r.faltan === 1 ? 'con 1 día más' : `con ${r.faltan} días más`} de práctica.` : ''}`),
    r.mejor > r.dias && h('p', { class: 'texto' }, `Tu mejor racha: ${contar(r.mejor, 'día', 'días')}. Lo que ya creció no se pierde.`),
    h('div', { class: 'acciones' }, h('button', { class: 'principal', onclick: () => hoja.close() }, 'Entendido'))) },
  dibujoPlanta(grado, r.sed), texto, r.comodines > 0 && h('span', { class: 'comodines', role: 'img', 'aria-label': contar(r.comodines, 'comodín', 'comodines') }, ...Array.from({ length: r.comodines }, () => h('i', {}))));
}

function aprender() {
  const vuelve = bienvenida();
  const actual = siguienteLeccion();
  const minutos = minutosHoy();
  return [
    h('div', { class: 'cabecera' }, h('div', { class: 'saludo' }, usuario.nombre && companero() && retrato(companero()!), h('div', {}, h('h1', {}, usuario.nombre ? `Hola, ${usuario.nombre}` : 'Aprender'),
      usuario.nombre && tituloPuesto() && h('p', { class: 'titulo-puesto' }, tituloPuesto()!.nombre))), h('div', { class: 'fichas' },
      fichaEstrellas(), fichaRacha(),
      h('span', { class: 'dato' }, `Hoy ${minutos} de ${ajustes.meta} min`,
        h('span', { class: 'barra' }, h('i', { style: `width:${Math.min(100, (minutos / ajustes.meta) * 100)}%` }))),
      estadoMidi())),
    preguntaInicial(),
    ...(vuelve ? [vuelve] : []),
    ...(usuario.nombre && ajustes.nivel && hayNovedades() ? [tarjetaNovedades()] : []),
    ...(usuario.nombre && ajustes.nivel && pendiente() ? [regalo(() => {})] : []),
    retoDeHoy(),
    actual
      ? h('section', { class: 'continuar' },
        h('div', {}, h('p', { class: 'con-quien' }, retrato(guiaDe(actual)), `${unidadDe(actual).nombre}, con ${ELENCO[guiaDe(actual)].nombre}`), h('h2', {}, titulo(actual)),
          h('button', { class: 'principal', onclick: () => hojaLeccion(actual) }, LECCIONES[0] === actual ? 'Empezar' : 'Continuar')),
        tecladoDe(actual))
      : h('section', { class: 'continuar' }, h('div', {}, h('p', {}, 'Terminaste todas las lecciones'), h('h2', {}, 'Sigue con las canciones')),
        h('button', { class: 'principal', onclick: () => ir('canciones') }, 'Ver canciones')),
    ...(ajustes.nivel ? [h('button', { class: 'proxima', id: 'abrir-glosario', onclick: () => glosario(marcoLamina) }, retrato('clavelina'), h('span', {}, h('small', {}, '¿Qué era un pentagrama? ¿Cuál es el dedo 3?'), h('b', {}, 'Glosario con dibujos')))] : []),
    salaDeLectura(),
    salaDeJuegos(),
    ...(vuelve ? [] : [visitaDeHoy()]),
    ...(usuario.nombre && ajustes.nivel && porEvaluar() ? [h('button', { class: 'proxima', id: 'evaluar-nivel', onclick: evaluarNivel }, retrato('cola'), h('span', {}, h('small', {}, '¿Esto ya lo sabes?'), h('b', {}, 'Evalúa tu nivel y avanza')))] : []),
    ...ETAPAS.map((_, i) => bloqueEtapa(i + 1, actual)),
  ];
}

const NIVEL = [
  { valor: 'cero' as const, texto: 'Desde cero', detalle: 'Nunca he tocado' },
  { valor: 'algo' as const, texto: 'Algo sé', detalle: 'Toco un poco, leo lento' },
  { valor: 'lee' as const, texto: 'Leo partitura', detalle: 'Sin nombres ni dedos' },
];
// ---------- Evaluar el nivel ----------

/** La etapa que toca evaluar; nada si ya va en la última. */
function porEvaluar() {
  const l = siguienteLeccion(), n = Math.max(l && ajustes.nivel ? unidadDe(l).etapa : 1, etapaSabida() + 1);
  return l && n <= PRUEBAS.length ? n : undefined;
}
function evaluarNivel() {
  const n = porEvaluar();
  if (!n) return;
  mostrarHoja('', dialogo('cola', 'hola', 'Toca trozos cortos leyendo la partitura, sin nombres ni dedos. Parten fáciles y se van poniendo difíciles. Míralos con calma antes de empezar: el tiempo corre desde tu primera nota. Ve a la velocidad que quieras, pero con el pulso parejo.', 'Evaluar mi nivel', true),
    h('p', { class: 'nota' }, 'Cada trozo que te salga te adelanta una etapa y te da teclas blancas y negras. Si uno no sale, no pierdes nada.'),
    h('div', { class: 'acciones' }, h('button', { onclick: () => hoja.close() }, 'Ahora no'), h('button', { class: 'principal', onclick: async () => {
      hoja.close();
      if (!(await escuchar())) return;
      if (!ajustes.pianoElegido && !conPantalla) await mostrarMiPiano(marcoTeclado);
      void tocarPrueba(n);
    } }, 'Empezar')));
}
/** `logro`: la última etapa que pasó en esta vuelta. */
async function tocarPrueba(n: number, logro = 0, segunda = false) {
  const { archivo, tramo } = PRUEBAS[n - 1];
  anfitrion = 'cola';
  activarAudio();
  const motor = await abrirIncluida(archivo), c = motor.compases(), dura = c[tramo[1]] - c[tramo[0]];
  let partio = 0;
  await empezarSesion({
    titulo: `Evaluación: etapa ${n}`, motor, modo: ESPERA, manos: 3, velocidad: PASO, acompana: true, tramo,
    aspecto: { vista: 'partitura', nombres: false, nombresTeclas: false, dedos: false },
    alLeer: () => { if (motor.aciertos() === 1) partio = performance.now(); },
    alSalir: () => { if (logro) cerrarNivel(logro); else void ir('aprender'); },
    alTerminar: r => {
      const seguir = (texto: string, accion: () => unknown, principal = false) => h('button', { class: principal ? 'principal' : undefined, onclick: () => { hoja.close(); void accion(); } }, texto);
      const { nombre } = ETAPAS[n - 1];
      const falto = falta(r.puntaje, (performance.now() - partio) / 1000, dura, r.informe?.parejo);
      if (!falto) {
        convalidar(n);
        if (n === PRUEBAS.length) return cerrarNivel(n);
        return mostrarHoja('final', mascota('cola', 'feliz'), h('h2', {}, `Etapa ${n} superada`), h('p', { class: 'texto' }, `${nombre}: ya la sabes. ¿Probamos la que sigue?`),
          h('div', { class: 'acciones' }, seguir('Hasta aquí', () => cerrarNivel(n)), seguir('La siguiente', () => tocarPrueba(n + 1, n), true)));
      }
      if (segunda) return cerrarNivel(logro);
      mostrarHoja('final', mascota('cola', 'sigue'), h('h2', {}, 'Casi'), h('p', { class: 'texto' }, falto === 'lento' ? 'Las notas están. Falta que vayan más seguidas.' : falto === 'ritmo' ? 'Las notas están. Falta el ritmo: que cada una dure lo que dice su dibujo. Puedes ir más lento.' : 'Esta costó un poco más. Tienes otra oportunidad.'),
        h('div', { class: 'acciones' }, seguir('Hasta aquí', () => cerrarNivel(logro)), seguir('Otra vez', () => tocarPrueba(n, logro, true), true)));
    },
  });
}
/** Lo deja en la lección que le toca. El nivel elegido solo sube. */
function cerrarNivel(logro: number) {
  cerrarPractica();
  const orden = ['', 'cero', 'algo', 'lee'] as const, nuevo = orden[Math.min(3, logro + 1)] as 'cero' | 'algo' | 'lee';
  if (!ajustes.nivel) ponerNivel(nuevo);
  else if (logro && orden.indexOf(ajustes.nivel) < orden.indexOf(nuevo)) { ajustes.nivel = nuevo; guardarAjustes(); }
  void ir('aprender');
  const l = siguienteLeccion()!, [papel, ganado] = logro ? celebrar() ?? [] : [];
  mostrarHoja('final', papel, mascota('cola', 'feliz'), h('h2', {}, logro ? `Pasas a la etapa ${unidadDe(l).etapa}: ${ETAPAS[unidadDe(l).etapa - 1].nombre.toLowerCase()}` : 'Ya sé por dónde seguir'),
    h('p', { class: 'texto' }, `Te toca «${titulo(l)}». ${logro ? 'Las lecciones anteriores quedan abiertas, por si quieres sus estrellas.' : 'Puedes repetir la evaluación cuando quieras.'}`), ganado,
    h('div', { class: 'acciones' }, h('button', { onclick: () => { hoja.close(); void ir('aprender'); } }, 'Ver el camino'), h('button', { class: 'principal', onclick: () => { hoja.close(); void ir('aprender'); void hojaLeccion(l, true); } }, 'Ir a la lección')));
}

function ponerNivel(nivel: 'cero' | 'algo' | 'lee') {
  Object.assign(ajustes, { nivel, vista: nivel === 'cero' ? 'cascada' : 'partitura', nombres: nivel !== 'lee', dedos: nivel !== 'lee' });
  guardarAjustes();
}
function fijarNivel(nivel: 'cero' | 'algo' | 'lee') {
  ponerNivel(nivel);
  revisar();
}

const titulo = (l: Leccion) => l.cancion ? l.nombre : conCifra(l.nombre);
const iPhone = /iPhone/.test(navigator.userAgent);
const SILENCIO = 'Si no suena, tu iPhone está en silencio: mueve el interruptor del costado izquierdo, sobre los botones de volumen, hasta que no se vea naranja. En los que traen botón de acción, mantenlo apretado. Después sube el volumen.';
async function probarSonido() {
  activarAudio();
  for (const t of [60, 64, 67, 72]) {
    sonarTecla(t, 0.7);
    setTimeout(() => callarTecla(t), 500);
    await new Promise(r => setTimeout(r, 220));
  }
}

const enFecha = (f: string) => f.split('-').reverse().join('-');

/** Muestra qué trae la copia y recién ahí la junta con lo que hay. */
async function revisarCopia(f: File, titulo?: string) {
  const falla = (e: unknown) => mostrarHoja('', h('h2', {}, 'No se pudo restaurar'), h('p', { class: 'texto', role: 'alert' }, e instanceof Error ? e.message : String(e)), h('div', { class: 'acciones' }, h('button', { onclick: () => hoja.close() }, 'Cerrar')));
  try {
    const r = await leerRespaldo(f);
    const con = parejas(r);
    const n = r.canciones.length;
    const listo = h('button', {
      class: 'principal', onclick: async () => {
        listo.disabled = true;
        try {
          const malas = await restaurar(r);
          const seguir = () => { sessionStorage.removeItem('elegido'); location.reload(); };
          if (!malas.length) return seguir();
          hoja.addEventListener('close', seguir);
          mostrarHoja('', h('h2', {}, 'Avance restaurado'), h('p', { class: 'texto' }, `Estas canciones venían dañadas y no se pudieron traer: ${malas.join(', ')}.`), h('div', { class: 'acciones' }, h('button', { class: 'principal', onclick: seguir }, 'Seguir')));
        } catch (e) { falla(e); }
      },
    }, esMasNueva(r) ? 'Guardar igual' : titulo ? 'Guardar aquí' : 'Restaurar');
    mostrarHoja('', h('h2', {}, titulo ?? (r.fecha ? `Copia del ${enFecha(r.fecha)}` : 'Copia de respaldo')),
      h('ul', { class: 'trae' }, ...r.personas.map((p, i) => h('li', {}, h('b', {}, p.nombre || 'Sin nombre'), con[i]?.nombre ? ': se junta con su avance de aquí' : ': se agrega con todo su avance')),
        n > 0 && h('li', {}, n === 1 ? '1 canción propia' : `${n} canciones propias`)),
      esMasNueva(r) && h('p', { class: 'texto', role: 'alert' }, h('b', {}, 'Este aparato tiene una versión anterior de la app.'), ' Conéctalo a internet y ábrela de nuevo para actualizarla; así llega todo. Si guardas igual, puede faltar algo: después de actualizar, vuelve a pasarla.'),
      h('p', { class: 'texto' }, `Queda el mejor resultado de cada lado. No se borra nada de este aparato.${titulo ? ' Desde ahora cada aparato guarda lo suyo; puedes volver a pasarla cuando quieras.' : ''}`),
      h('div', { class: 'acciones' }, h('button', { onclick: () => hoja.close() }, 'Cancelar'), listo));
  } catch (e) { falla(e); }
}

function botonRestaurar() {
  const archivo = h('input', { type: 'file', class: 'respaldo', accept: '.txt,.json,text/plain,application/json', hidden: true });
  archivo.onchange = () => {
    const f = archivo.files?.[0];
    archivo.value = '';
    if (f) void revisarCopia(f);
  };
  return h('button', { onclick: () => archivo.click() }, 'Restaurar una copia', archivo);
}

const botonRecibir = () => puedeCuadros && h('button', { onclick: () => void recibir(marco, dialogo, f => { arpegio([72, 76, 79, 84]); void revisarCopia(f, '¡Llegó todo!'); }) }, 'Recibir de otro aparato');
function panelTraspaso() {
  return h('section', { class: 'panel' }, h('h2', {}, 'Pasar a otro aparato'),
    h('p', {}, 'Este aparato muestra un código y el otro lo lee con la cámara. No necesita internet. Tu cuenta queda en los dos y cada uno sigue por su lado; puedes repetirlo cuando quieras.'),
    h('div', { class: 'fila', style: 'margin-top:14px' }, h('button', { class: 'principal', onclick: () => enviar(marco, dialogo) }, 'Pasar a otro aparato'), botonRecibir()));
}

function panelRespaldo() {
  const estado = h('p', { class: 'nota', role: 'status' });
  const con = (f: (a: File) => unknown) => async () => {
    try { await f(await crearRespaldo()); } catch (e) { if ((e as Error).name !== 'AbortError') estado.textContent = 'No se pudo crear la copia. Prueba con la otra opción.'; }
  };
  const bajar = (a: File) => {
    const url = URL.createObjectURL(a);
    h('a', { href: url, download: a.name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    estado.textContent = `Guardada como ${a.name}. Búscala en Descargas.`;
  };
  const manda = !!navigator.canShare?.({ files: [new File(['x'], 'x.txt', { type: 'text/plain' })] });
  return h('section', { class: 'panel' }, h('h2', {}, 'Copia de respaldo'),
    h('p', {}, 'El avance vive solo en este aparato. Guarda una copia por si se pierde, o para seguir en otro. Lleva a todas las personas y las canciones que agregaron.'),
    h('div', { class: 'fila', style: 'margin-top:14px' }, h('button', { class: 'principal', onclick: con(bajar) }, 'Guardar copia'),
      manda && h('button', { onclick: con(a => navigator.share({ files: [a] })) }, 'Enviar copia'), botonRestaurar()), estado);
}

/** Una pregunta a la vez, solo hasta responderlas. */
function preguntaInicial() {
  const panel = (titulo: string, texto: string, ...x: Node[]) => h('section', { class: 'panel', id: 'pregunta' }, mascota('tempo', 'hola'), h('div', {}, h('h2', {}, titulo), h('p', {}, texto), ...x));
  if (!usuario.nombre) return panel('¿Cómo te llamas?', 'Tu avance queda guardado en este dispositivo.', h('div', { style: 'margin-top:14px' }, pedirNombre('Listo', '', n => { nombrar(usuario, n); pintarUsuario(); void ir('aprender'); })), h('p', { class: 'nota' }, '¿Ya usabas la app en otro aparato?'), h('div', { class: 'fila', style: 'margin-top:10px' }, botonRecibir(), botonRestaurar()));
  if (!ajustes.nivel) {
    return panel('¿Has tocado piano antes?', 'Así te muestro solo lo que necesitas.',
      h('div', { style: 'margin-top:14px' }, opciones('Tu nivel', NIVEL, undefined, v => { fijarNivel(v); void ir('aprender'); void hojaLeccion(siguienteLeccion()!, true); }, 'tarjetas')),
      h('p', { class: 'nota' }, '¿No sabes cuál elegir?'), h('button', { onclick: evaluarNivel }, 'Evaluar mi nivel'));
  }
  // Primero, tocar: lo demás se pregunta después de la primera lección.
  if (!etapaSabida() && !LECCIONES.some(l => mejorLeccion(l.id) >= 0)) return document.createDocumentFragment();
  if (!ajustes.pianoElegido) return panel('Muéstrame tu piano', 'Toca la primera tecla y la última, y acomodo las canciones a él. No tienes que contar nada.', h('div', { class: 'fila', style: 'margin-top:14px' },
    h('button', { class: 'principal', onclick: () => mostrarPiano(() => ir('aprender')) }, 'Mostrar mi piano'), h('button', { onclick: () => dibujosDePianos(() => ir('aprender')) }, 'Elegir por dibujo'),
    h('button', { onclick: () => { conPantalla = true; ajustes.avisoFuerza = false; fijarPiano(ajustes.grave, ajustes.agudo); void ir('aprender'); } }, 'Todavía no tengo')));
  if (iPhone && ajustes.avisoSilencio) {
    return panel('¿Escuchas el piano?', SILENCIO, h('div', { class: 'fila', style: 'margin-top:14px' },
      h('button', { onclick: probarSonido }, 'Probar sonido'),
      h('button', { class: 'principal', onclick: () => { ajustes.avisoSilencio = false; guardarAjustes(); void ir('aprender'); } }, 'Sí, se oye')));
  }
  if (ajustes.avisoFuerza && ajustes.nivel === 'cero') {
    return panel('¿Unas teclas te suenan más fuerte que otras?',
      'Muchos teclados suenan según la fuerza con que tocas. Para empezar puedes apagarlo: en tu teclado se llama «Touch», «Touch Response» o «Sensibilidad». Más adelante te aviso cuándo encenderlo.',
      h('button', { onclick: () => { ajustes.avisoFuerza = false; guardarAjustes(); void ir('aprender'); } }, 'Entendido'));
  }
  return document.createDocumentFragment();
}

/** Una etapa del camino. Se ve abierta la que está cursando; las demás, en una línea. */
const etapasAbiertas = new Set<number>();
function bloqueEtapa(n: number, actual?: Leccion): HTMLElement {
  const suyas = UNIDADES.filter(u => u.etapa === n);
  const lecciones = suyas.flatMap(u => u.lecciones);
  const listas = lecciones.filter(l => pasada(l)).length;
  const abiertaYa = lecciones.includes(actual!) || etapasAbiertas.has(n);
  const { nombre, detalle } = ETAPAS[n - 1];
  const caja = h('section', { class: abiertaYa ? 'etapa abierta' : 'etapa' });
  const cabeza = h('button', { class: 'etapa-cabeza', 'aria-expanded': String(abiertaYa) },
    h('span', { class: 'etapa-numero' }, listas === lecciones.length ? '✓' : String(n)),
    h('span', { class: 'que' }, h('b', {}, nombre), h('small', {}, detalle)),
    h('span', { class: 'reparto', 'aria-hidden': 'true' }, ...[...new Set(suyas.map(u => u.guia))].slice(0, 5).map(retrato)),
    h('span', { class: 'cuantas' }, `${listas} de ${lecciones.length}`));
  const dentro = () => suyas.map(u => (u.lecciones.includes(actual!) || desplegadas.has(u) ? bandaUnidad(u, actual) : filaUnidad(u)));
  cabeza.onclick = () => {
    const abre = !caja.classList.contains('abierta');
    caja.classList.toggle('abierta', abre);
    cabeza.setAttribute('aria-expanded', String(abre));
    if (abre) etapasAbiertas.add(n); else etapasAbiertas.delete(n);
    caja.replaceChildren(cabeza, ...(abre ? dentro() : []));
  };
  caja.append(cabeza, ...(abiertaYa ? dentro() : []));
  return caja;
}

/** Unidades que el alumno abrió para mirar; la que está cursando siempre se ve. */
const desplegadas = new Set<Unidad>();
function filaUnidad(u: Unidad) {
  const listas = u.lecciones.filter(l => pasada(l)).length;
  const parte = listas / u.lecciones.length;
  return h('button', { class: 'fila-unidad', style: `--c:${u.color}`, onclick: (e: Event) => { desplegadas.add(u); const banda = bandaUnidad(u, siguienteLeccion()); (e.currentTarget as HTMLElement).replaceWith(banda); animarCamino(banda); } },
    h('span', { class: 'anillo', style: `background:conic-gradient(var(--c) ${parte * 360}deg, var(--carril) 0)` }, h('i', {}, parte === 1 ? '✓' : String(UNIDADES.indexOf(u) + 1))),
    h('span', { class: 'que' }, h('b', {}, u.nombre), h('small', {}, u.detalle)), retrato(u.guia), h('span', { class: 'cuantas' }, `${listas} de ${u.lecciones.length}`));
}

/** Teclas y dedos que usa una lección. */
async function marcasDe(l: Leccion) {
  const m = await abrirIncluida(l.archivo ?? l.id);
  m.ajustar_piano(ajustes.grave, ajustes.agudo);
  const [notas, dedos, compases] = [m.notas(), m.dedos(), m.compases()];
  m.free();
  const marcas = new Map<number, Marca>();
  const [desde, hasta] = l.tramo ? [compases[l.tramo[0]] - 0.01, compases[l.tramo[1]] - 0.01] : [-1, Infinity];
  for (let i = 0; i < dedos.length; i++) if (notas[i * 4 + 1] >= desde && notas[i * 4 + 1] < hasta && notas[i * 4 + 3] & (l.manos ?? 3)) if (!marcas.has(notas[i * 4])) marcas.set(notas[i * 4], { color: COLOR[notas[i * 4 + 3]], dedo: dedos[i] });
  return marcas;
}

function tecladoDe(l: Leccion) {
  const lienzo = h('canvas', { 'aria-hidden': 'true' });
  const a = l.actividad;
  if (a) {
    lienzo.className = 'hoja-muestra';
    conSignos(() => { if (lienzo.clientWidth) dibujarMuestra(lienzo, a); });
    return h('div', { class: 'vitrina' }, lienzo);
  }
  void Promise.all([marcasDe(l), letras]).then(([marcas]) => {
    if (!lienzo.clientWidth) return;
    const tonos = [...marcas.keys()];
    const lo = Math.floor(Math.min(...tonos) / 12) * 12;
    const hi = Math.max(lo + 11, Math.min(Math.max(...tonos), lo + 23));
    dibujarTeclado(ajustarLienzo(lienzo), medirTeclas(lo, hi, lienzo.clientWidth).teclas, 0, lienzo.clientHeight, marcas, new Set(), true);
  });
  return h('div', { class: 'vitrina' }, lienzo);
}

const DIBUJOS = {
  palmas: '<path d="M8 13 5.6 8.8a1.4 1.4 0 0 1 2.4-1.4l2.6 4.4M10.6 11.800 7.700 6.700a1.400 1.400 0 0 1 2.400-1.400l3 5.100M13.100 10.400l-2.100-3.700a1.400 1.400 0 0 1 2.400-1.400l3.600 6.200c1.800 3.200.8 6.500-1.800 8s-5.700.8-7.200-1.800L5.500 14.200a1.400 1.400 0 0 1 2.500-1.200M17.500 3.500l-.6 1.900M21 6.200l-1.800.9"/>',
  tempo: '<path d="M9 3h6l4 18H5zM12 15l5-9M7 15h10"/>',
  voz: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3"/>',
  leer: '<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="3"/>',
  dictado: '<path d="M6.500 9.500a5.500 5.500 0 0 1 11 0c0 4-3.500 4.500-3.500 8a3 3 0 0 1-5.500 1.500M9.500 10a2.500 2.500 0 0 1 5 0c0 1.800-2 2-2 3.800"/>',
  distancia: '<path d="M4 19V5m0 0L1.500 8M4 5l2.500 3M10 17h11M10 12h11M10 7h11"/>',
  acorde: '<circle cx="12" cy="18" r="3"/><circle cx="12" cy="12" r="3"/><circle cx="12" cy="6" r="3"/>',
  escribir: '<path d="M4 20l1-4.500L16.500 4a2 2 0 0 1 3 0l.5.500a2 2 0 0 1 0 3L8.500 19zM14.500 6l3.500 3.500"/>',
  signos: '<path d="M3 9c5-6 13-6 18 0M8 16h.01M16 16h.01"/>',
  primera: '<path d="M6 3h9l4 4v14H6zM9.500 17.500V11l5-1v6"/><circle cx="8.500" cy="17.500" r="1.300"/><circle cx="13.500" cy="16" r="1.300"/>',
  dedos: '<path d="M8 13V5.500a1.500 1.500 0 0 1 3 0V11M11 11V4a1.500 1.500 0 0 1 3 0v7M14 11V5.500a1.500 1.500 0 0 1 3 0V14c0 4-2.500 7-6 7-3 0-4.500-1.500-6-4l-2-3.500a1.500 1.500 0 0 1 2.500-1.500L8 14"/>',
};
function icono(tipo: keyof typeof DIBUJOS) {
  const e = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  e.setAttribute('viewBox', '0 0 24 24');
  e.innerHTML = DIBUJOS[tipo];
  return e;
}

function bandaUnidad(u: Unidad, actual?: Leccion) {
  const n = u.lecciones.length;
  // Con muchos pasos, el camino da la vuelta y sigue abajo.
  const filas = n > 8 ? 3 : n > 5 ? 2 : 1;
  const porFila = Math.ceil(n / filas);
  const punto = (i: number) => {
    const [f, k] = [Math.floor(i / porFila), i % porFila];
    return [(((f % 2 ? porFila - 1 - k : k) + 0.5) / porFila) * 100, (f * 100 + (k % 2 ? 52 : 26)) / filas];
  };
  let d = '';
  for (let i = 0; i < n; i++) {
    const [x, y] = punto(i);
    if (!i) { d = `M${x} ${y}`; continue; }
    const [px, py] = punto(i - 1);
    const m = (px + x) / 2;
    d += ` C${m} ${py} ${m} ${y} ${x} ${y}`;
  }
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.innerHTML = `<path d="${d}"/>`;
  return h('section', { class: 'unidad', style: `background:${u.color};--c:${u.color}` },
    h('div', {}, h('h2', {}, u.nombre), h('p', {}, u.detalle), h('p', { class: 'hechas' }, `${u.lecciones.filter(l => pasada(l)).length} de ${n}`),
      h('button', { class: 'presenta', 'aria-label': `Qué dice ${ELENCO[u.guia].nombre} de esta unidad`, onclick: () => verEscena(u, () => hoja.close()) }, mascota(u.guia, 'hola'), ELENCO[u.guia].nombre)),
    h('div', { class: ['sendero', 'sendero doble', 'sendero triple'][filas - 1] }, svg, ...u.lecciones.map((l, i) => {
      const [x, y] = punto(i);
      return h('button', { class: `paso ${pasada(l) ? 'hecho' : l === actual ? 'actual' : ''}`, style: `left:${x}%;top:${y}%`, onclick: () => hojaLeccion(l) },
        h('span', {}, hecha(l) ? '★'.repeat(estrellas(mejorLeccion(l.id))) : pasada(l) ? '✓' : l.cancion ? '♫' : l.actividad ? icono(l.actividad.tipo) : String(i + 1)), titulo(l));
    })));
}

/** `directo`: sin la conversación de la unidad, para llegar antes a tocar. */
async function hojaLeccion(l: Leccion, directo = false): Promise<void> {
  const u = unidadDe(l);
  // Al terminar o saltar un dibujo se vuelve aquí, y ya no queda por ver.
  const nuevas = ajustes.nivel === 'lee' || pasada(l) ? [] : porVer(l.id, conPedal(l) && ajustes.pedal === 'si');
  if (!directo && u.lecciones[0] === l && !hecha(l) && !vistas.has(u.nombre)) {
    return verEscena(u, () => { vistas.add(u.nombre); guardar('escenas', [...vistas]); void hojaLeccion(l); });
  }
  if (conPedal(l) && !ajustes.pedal) {
    const elegir = (v: 'si' | 'no') => () => { ajustes.pedal = v; guardarAjustes(); void hojaLeccion(l); };
    return mostrarHoja('', dialogo('legato', 'hola', 'Es la palanca que se pisa con el pie derecho. Si no tienes, no te falta nada: te enseño a lograrlo con los dedos y vale lo mismo.', '¿Tu piano tiene pedal?'),
      h('div', { class: 'acciones' }, h('button', { onclick: elegir('no') }, 'No tiene'), h('button', { class: 'principal', onclick: elegir('si') }, 'Sí, tiene')));
  }
  if (nuevas.length) return verLaminas(marcoLamina, nuevas, () => hojaLeccion(l, directo), 'A la lección');
  const repasa = aMano(l.id, u.nombre), todoDeNuevo = repasa.length > 0 && h('button', { class: 'a-mano-junto', onclick: () => verLaminas(marcoLamina, repasa.map(x => x.id), () => hojaLeccion(l, true), 'Volver a la lección') }, 'Volver a ver'), deNuevo = repasa.length > 0 && h('div', { class: 'a-mano' }, h('span', {}, 'Volver a ver:'),
    ...repasa.map(x => h('button', { onclick: () => verLaminas(marcoLamina, [x.id], () => hojaLeccion(l, true), 'Volver a la lección') }, x.nombre)));
  const explica = dialogo(guiaDe(l), 'hola', conCifra(ajustes.pedal === 'no' && l.sinPedal || l.texto), titulo(l), true);
  if (l.actividad) {
    const lienzo = h('canvas', { class: 'mini mini-leccion', 'aria-hidden': 'true' });
    mostrarHoja('', explica, lienzo, deNuevo,
      h('div', { class: 'acciones' }, todoDeNuevo, h('button', { class: 'principal', onclick: () => { hoja.close(); tocarActividad(l); } }, 'Empezar')));
    const a = l.actividad;
    return conSignos(() => { if (lienzo.clientWidth) dibujarMuestra(lienzo, a); });
  }
  // Posición de las manos: cada tecla que usa la lección, con su dedo.
  const marcas = await marcasDe(l);
  const tonos = [...marcas.keys()], media = mediaDe(l);
  const manos = [1, 2].flatMap(m => { const x = manoQuieta(marcas, m as 1 | 2); return x ? [{ lado: m as 1 | 2, teclas: x }] : []; });
  const lienzo = h('canvas', { class: `mini mini-leccion${manos.length ? ' con-mano' : ''}`, role: 'img', 'aria-label': 'Teclas y dedos de esta lección' });
  mostrarHoja('', explica, lienzo, deNuevo,
    h('div', { class: 'acciones' }, todoDeNuevo,
      h('button', { onclick: () => { hoja.close(); void tocarLeccion(l, ESCUCHA); } }, 'Escuchar'),
      media !== undefined && h('button', { onclick: () => { hoja.close(); void tocarLeccion(l, ESPERA); } }, 'Desde el principio'),
      h('button', { class: 'principal', onclick: () => { hoja.close(); void tocarLeccion(l, ESPERA, { desde: media }); } }, media === undefined ? 'Empezar' : `Seguir en el compás ${media + 1}`)));
  const c = ajustarLienzo(lienzo);
  // Siempre con una octava antes del Do central, para ubicarlo.
  const lo = Math.min(48, Math.floor(Math.min(...tonos) / 12) * 12);
  const hi = Math.max(lo + (manos.length ? 23 : 35), Math.floor(Math.max(...tonos) / 12) * 12 + 11);
  const { teclas } = medirTeclas(lo, hi, lienzo.clientWidth), alto = lienzo.clientHeight, altoTeclas = manos.length ? alto * 0.72 : alto, arriba = manos.length ? 24 : 0;
  if (manos.length) for (const m of marcas.values()) m.dedo = undefined;
  dibujarTeclado(c, teclas, arriba, altoTeclas - arriba, marcas, new Set(), !manos.length);
  if (!manos.length) return;
  // Con la mano encima los nombres no se verían en la tecla: van arriba.
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  c.fillStyle = TINTA;
  c.font = `750 14px ${LETRA}`;
  const centro = (t: number) => teclas.get(t)!.x + teclas.get(t)!.ancho / 2;
  for (const t of tonos) c.fillText(nombre(t), centro(t), 17);
  for (const m of manos) dibujarMano(c, teclas, arriba, altoTeclas - arriba, alto, m.lado, m.teclas.map(centro), m.teclas.map(esNegra), m.teclas.map(t => marcas.has(t)));
}
/** Las teclas bajo cada dedo, del pulgar al meñique, si la mano no se mueve en toda la lección. */
function manoQuieta(marcas: Map<number, Marca>, mano: 1 | 2) {
  const suyas = [...marcas].filter(([, m]) => m.color === COLOR[mano] && m.dedo), por = new Map(suyas.map(([t, m]) => [m.dedo!, t]));
  if (!suyas.length || por.size !== suyas.length) return;
  const sube = mano === 1 ? 1 : -1, blanca = (t: number, hacia: number) => { do t += hacia; while (esNegra(t)); return t; };
  const [d0, t0] = [...por][0], teclas = [0, 0, 0, 0, 0];
  for (let d = d0, t = t0; d <= 5; d++) teclas[d - 1] = t = por.get(d) ?? (d === d0 ? t : blanca(t, sube));
  for (let d = d0 - 1, t = t0; d >= 1; d--) teclas[d - 1] = t = por.get(d) ?? blanca(t, -sube);
  // Dedos en orden, sin cruces.
  if (teclas.every((t, i) => !i || (t - teclas[i - 1]) * sube > 0) && Math.abs(teclas[4] - teclas[0]) <= 12) return teclas;
}

/** Las ayudas se retiran de a poco para quien parte de cero. */
function aspectoDe(l: Leccion): Aspecto {
  const unidad = UNIDADES.find(u => u.lecciones.includes(l))!;
  const pide = l.ayuda ?? unidad.ayuda;
  const a = ajustes.nivel === 'lee' ? Ayuda.Ninguna : ajustes.nivel === 'algo' ? Math.max(pide, Ayuda.ConNombres) : pide;
  return { vista: a === Ayuda.Cascada ? 'cascada' : 'partitura', nombres: a <= Ayuda.ConNombres, nombresTeclas: a <= Ayuda.SoloTeclas, dedos: a !== Ayuda.Ninguna };
}

/** Intentos seguidos sin llegar a 50 %, por lección, desde que se abrió la app. */
const intentos = new Map<Leccion, number>();
/** `alivio`: más lento, o una mano mientras la app toca la otra. `desde`: el compás donde quedó. */
async function tocarLeccion(l: Leccion, modo: number, { desde, ...alivio }: { velocidad?: number; manos?: number; desde?: number } = {}) {
  activarAudio();
  anfitrion = guiaDe(l);
  const manos = alivio.manos ?? l.manos ?? 3;
  const motor = await abrirIncluida(l.archivo ?? l.id);
  let quedo = 0;
  const dosManos = manos === 3 && new Set(motor.notas().filter((_, i) => i % 4 === 3)).size > 1;
  void empezarSesion({
    titulo: titulo(l), motor, modo, manos: modo === ESCUCHA ? 3 : manos, velocidad: alivio.velocidad ?? (modo === RITMO ? 0.8 : 1), acompana: true, tramo: desde === undefined ? l.tramo : [desde, l.tramo?.[1] ?? motor.compases().length - 1], aspecto: aspectoDe(l), resuena: ajustes.pedal === 'no' && conPedal(l), pedal: conPedal(l),
    alMedir: medirPara(l.archivo ?? l.id, CATALOGO.find(p => p.id === l.archivo)?.nombre ?? titulo(l), manos),
    alDejar: alivio.manos ? undefined : compas => { guardarMedia(l, compas); quedo = compas; },
    alSalir: () => {
      if (quedo) avisar(`Llegaste al compás ${quedo + 1}. Te guardé el lugar para seguir desde ahí.`);
      void ir('aprender');
    },
    alTerminar: r => {
      if (modo === ESCUCHA) { cerrarPractica(); void ir('aprender'); return void hojaLeccion(l); }
      if (!alivio.manos) guardarMedia(l);
      const otra = { texto: 'Otra vez', accion: () => tocarLeccion(l, modo, alivio) };
      const pie = resumenPedal(r.pedal);
      const ayuda: Ayudas = {
        volver: () => tocarLeccion(l, modo, alivio), nombre: titulo(l),
        compas: (a, b) => repetirParte(l, a, b, manos),
        mano: m => tocarLeccion(l, modo, { velocidad: alivio.velocidad, manos: m }),
      };
      if (alivio.manos) return final(titulo(l), r, 'Esa mano ya conoce el camino. Ahora las dos, muy lento.', undefined, [otra, { texto: 'Las dos', accion: () => tocarLeccion(l, RITMO, { velocidad: 0.5 }) }], ayuda);
      if (modo === ESPERA) {
        // En las dos primeras etapas, llegar al final ya da la primera estrella: el pulso trae las otras.
        const estrena = unidadDe(l).etapa <= 2 && !hecha(l);
        if (estrena) {
          apuntar('leccion', l.id, l.nombre, mejorLeccion(l.id), 50);
          anotarLeccion(l.id, 50);
          const siguiente = LECCIONES[LECCIONES.indexOf(l) + 1];
          return final(titulo(l), r, `Tocaste todas las notas: primera estrella. Las otras se ganan con el pulso.${pie}`, dibujoEstrellas(50), [
            { texto: 'Siguiente', accion: () => { cerrarPractica(); void ir('aprender'); void hojaLeccion(siguiente); } }, { texto: 'A tiempo', accion: () => tocarLeccion(l, RITMO) }], ayuda);
        }
        return final(titulo(l), r, r.puntaje >= 50 ? ('Ya la tienes en los dedos. Ahora con el pulso, un poco más lenta.' + pie) : 'Llegaste hasta el final. Otra vuelta sin apuro y se suelta sola.', undefined, r.puntaje >= 50 ? [otra, { texto: 'A tiempo', accion: () => tocarLeccion(l, RITMO) }] : [{ texto: 'A tiempo', accion: () => tocarLeccion(l, RITMO) }, otra], ayuda);
      }
      if (r.puntaje >= 50) { intentos.delete(l); return cerrarLeccion(l, r.puntaje, detalle(r, modo) + pie, otra.accion, undefined, { r, ayuda }); }
      const van = (intentos.get(l) ?? 0) + 1;
      intentos.set(l, van);
      apuntar('leccion', l.id, l.nombre, mejorLeccion(l.id), r.puntaje);
      anotarLeccion(l.id, r.puntaje);
      // La primera vez, más lento; después, una sola mano si la lección usa las dos.
      final(titulo(l), r, van > 1 ? 'Esta cuesta, y está bien que cueste. Vamos por partes, o déjala para otro día.' : 'Va tomando forma. Más lento sale mejor.', undefined, [
        { texto: 'Dejarla para después', accion: () => { intentos.delete(l); dejarParaDespues(l); cerrarPractica(); void ir('aprender'); } },
        dosManos && van > 1 ? { texto: 'Solo la derecha', accion: () => tocarLeccion(l, RITMO, { velocidad: 0.6, manos: 1 }) } : { texto: 'Más lento', accion: () => tocarLeccion(l, RITMO, { velocidad: Math.max(0.4, (alivio.velocidad ?? 0.8) - 0.2) }) },
      ], ayuda);
    },
  });
}

/** Un trozo de la lección que costó, paso a paso y en redondo. */
async function repetirParte(l: Leccion, desde: number, hasta: number, manos: number) {
  const motor = await abrirIncluida(l.archivo ?? l.id);
  void empezarSesion({
    titulo: titulo(l), motor, modo: ESPERA, manos, velocidad: 0.8, acompana: true, tramo: [desde, hasta], bucle: true, aspecto: aspectoDe(l),
    alSalir: () => { void ir('aprender'); void hojaLeccion(l, true); }, alTerminar: () => {},
  });
}

function abrirSinPiano(titulo: string, act: Actividad, exige: 0 | 1 | 2, alTerminar: (puntaje: number, texto: string) => void) {
  abrirActividad({
    titulo, act, exige,
    mic: () => microfono.encender(oyente).then(() => true, () => false),
    alSalir: () => { dejarDeOir(); void ir('aprender'); },
    alTerminar: (puntaje, texto) => { dejarDeOir(); alTerminar(puntaje, texto); void ir('aprender'); },
  });
}
function tocarActividad(l: Leccion, facil?: Actividad) {
  anfitrion = guiaDe(l);
  const act = facil ?? l.actividad!;
  const alivio = facil ? undefined : masFacil(act), etapa = unidadDe(l).etapa;
  if (act.tipo === 'primera') return void primeraVista(titulo(l), act.nivel, act.tapa, (p, texto, repetir) => cerrarLeccion(l, facil ? Math.min(p, 79) : p, texto, repetir, alivio && (() => tocarActividad(l, alivio))));
  abrirSinPiano(titulo(l), act, facil || etapa === 1 ? 0 : etapa === 2 ? 1 : 2, (p, texto) =>
    // Con ayuda se aprueba, pero las tres estrellas quedan para la versión completa.
    cerrarLeccion(l, facil ? Math.min(p, 79) : p, texto, () => tocarActividad(l, facil), alivio && (() => tocarActividad(l, alivio))));
}

// ---------- Sala de lectura ----------

/** Melodía recién inventada. Volver a tocarla ya no es primera vista: «otra vez» trae una distinta. */
async function primeraVista(nombre: string, nivel: number, tapa: number | undefined, alTerminar: (puntaje: number, texto: string, repetir: () => unknown) => void) {
  activarAudio();
  const repetir = () => primeraVista(nombre, nivel, tapa, alTerminar);
  await empezarSesion({
    titulo: nombre, motor: Motor.desde_texto(inventarMelodia(nivel)), modo: ESPERA, manos: 3, velocidad: 0.8, acompana: true, tapar: tapa,
    aspecto: { vista: 'partitura', nombres: false, nombresTeclas: nivel <= 2, dedos: false },
    alLeer: anotarNota,
    alSalir: () => ir('aprender'),
    alTerminar: r => {
      const cambio = anotarLectura(r.puntaje, nivel, tapa !== undefined);
      alTerminar(r.puntaje, cambio === 'sube' ? (tapa !== undefined ? 'Tus ojos van adelante. La próxima hoja tapa un poco más.' : `Subiste al nivel ${nivelLectura()} de lectura: ${QUE_TRAE[nivelLectura()].toLowerCase()}.`)
        : cambio === 'baja' ? 'La próxima viene un poco más simple, para que fluya.'
          : r.puntaje >= 85 ? 'La leíste sin haberla oído nunca. Eso es leer música.' : 'Sigue el dibujo: sube, baja o salta. El nombre viene solo.', repetir);
    },
  });
}
const SALA: { nombre: string; que: () => string; icono: keyof typeof DIBUJOS; abre: () => unknown }[] = [
  { nombre: 'Primera vista', que: () => `Nivel ${nivelLectura()} de ${NIVELES_LECTURA}: ${QUE_TRAE[nivelLectura()].toLowerCase()}`, icono: 'primera', abre: () => leerNueva('Primera vista', nivelLectura) },
  { nombre: 'Ojos adelante', que: () => ['La hoja tapa la que tocas', 'La hoja va un pulso antes', 'La hoja va dos pulsos antes'][tapaLectura()], icono: 'leer', abre: () => leerNueva('Ojos adelante', () => Math.max(1, nivelLectura() - 1), tapaLectura) },
  { nombre: 'Sin parar', que: () => `Nivel ${nivelSinParar()}, a ${Math.round(pasoLectura() * 100)} %`, icono: 'tempo', abre: () => sinParar() },
  { nombre: 'Distancias', que: () => 'Cuánto sube o baja', icono: 'distancia', abre: () => salaDe('Distancias', 'distancia') },
  { nombre: 'Acordes', que: () => 'De un vistazo', icono: 'acorde', abre: () => salaDe('Acordes', 'acorde') },
  { nombre: 'Escribe', que: () => 'Pon tú la nota', icono: 'escribir', abre: () => salaDe('Escribe', 'escribir') },
  { nombre: 'Signos', que: () => 'Cómo se toca', icono: 'signos', abre: () => salaDe('Signos', 'signos') },
];
function finalDeSala(nombre: string, puntaje: number, texto: string, repetir: () => unknown, dice?: string) {
  pagarLectura();
  if (dice) quizasSorpresa();
  final(nombre, { puntaje, dice }, texto, undefined, [{ texto: 'Listo', accion: () => { cerrarPractica(); void ir('aprender'); } }, { texto: 'Otra nueva', accion: repetir }]);
}
function leerNueva(nombre: string, nivel: () => number, tapa?: () => number) {
  anfitrion = 'clavelina';
  void primeraVista(nombre, nivel(), tapa?.(), (p, texto) => finalDeSala(nombre, p, texto, () => leerNueva(nombre, nivel, tapa)));
}
/** Leer con el pulso andando. Lo que vale es seguir: se cuentan compases, no notas. */
async function sinParar() {
  anfitrion = 'tempo';
  activarAudio();
  const nivel = nivelSinParar();
  await empezarSesion({
    titulo: 'Sin parar', motor: Motor.desde_texto(inventarMelodia(nivel)), modo: RITMO, manos: 3, velocidad: pasoLectura(), acompana: true, sinParar: true,
    aspecto: { vista: 'partitura', nombres: false, nombresTeclas: nivel <= 2, dedos: false },
    alSalir: () => ir('aprender'),
    alTerminar: r => {
      const [bien, total] = r.compases!, parte = bien / total, cambio = anotarSinParar(parte);
      const texto = parte >= 0.85 ? `No te detuviste nunca. ${cambio === 'sube' ? 'La próxima va un poquito más rápida.' : 'Así se toca con otros.'}`
        : parte >= 0.5 ? 'Te perdiste y volviste a entrar: eso es lo que más cuesta aprender.'
          : `Toca solo la primera nota de cada compás y deja pasar el resto. ${cambio === 'baja' ? 'La próxima va más tranquila.' : ''}`;
      finalDeSala('Sin parar', Math.round(parte * 100), texto, () => void sinParar(), bien ? `${bien} de ${total} compases` : 'Llegaste al final');
    },
  });
}
function salaDe(nombre: string, que: Sala, act = aMedida(que)) {
  anfitrion = que === 'acorde' ? 'trebol' : 'clavelina';
  abrirSinPiano(nombre, act, 2, (p, texto) => finalDeSala(nombre, p, texto, () => salaDe(nombre, que)));
}
function leerDificiles() {
  const notas = lasQueCuestan();
  if (!notas.length) return;
  anfitrion = 'memo';
  abrirSinPiano('Las que me cuestan', { tipo: 'leer', notas, cuantas: 12 }, 2, (p, texto) => finalDeSala('Las que me cuestan', p, texto, () => (lasQueCuestan().length ? leerDificiles() : void ir('aprender'))));
}
function hojaMapa() {
  const lienzo = h('canvas', { class: 'mapa-notas', role: 'img', 'aria-label': `Mapa de notas: ${firmes()} firmes` });
  const cuestan = lasQueCuestan();
  mostrarHoja('', dialogo('memo', 'sigue', cuestan.length ? 'Yo me acuerdo de cada nota que se te escapa. Las rojas te las voy a mostrar más seguido.' : 'Aquí guardo cómo va cada nota que lees. Las que se te escapen te las voy a mostrar más seguido.', 'Tu mapa de notas'), lienzo,
    h('p', { class: 'leyenda-mapa' }, ...([['firme', 'Firme'], ['aprende', 'Va saliendo'], ['cuesta', 'Cuesta'], ['nueva', 'Sin leer']] as const).map(([e, t]) => h('span', { style: `--q:${COLOR_ESTADO[e]}` }, h('i', {}), t))),
    h('div', { class: 'acciones' }, h('button', { class: cuestan.length ? undefined : 'principal', onclick: () => hoja.close() }, 'Volver'), cuestan.length > 0 && h('button', { class: 'principal', onclick: () => { hoja.close(); leerDificiles(); } }, 'Practicar las que cuestan')));
  conSignos(() => { if (lienzo.clientWidth) dibujarMapa(lienzo); });
}
function salaDeLectura() {
  if (!yaPartio()) return document.createDocumentFragment();
  return h('section', { class: 'panel lectura' }, h('div', { class: 'lectura-cabeza' }, h('h2', {}, 'Sala de lectura'), h('button', { onclick: hojaMapa }, `Tu mapa: ${firmes()} ${firmes() === 1 ? 'nota firme' : 'notas firmes'}`)),
    !leyoHoy() && h('p', { class: 'nota' }, `La primera lectura del día da ${POR_JUEGO} teclas.`),
    h('div', { class: 'juegos-lista de-lectura' }, ...SALA.map(x => h('button', { style: '--q:#c23b7e', onclick: () => void x.abre() }, h('span', { class: 'lectura-icono' }, icono(x.icono)), h('b', {}, x.nombre), h('small', {}, x.que())))));
}

/** Quien nunca ha tocado ve primero sus lecciones; el reto, la lectura y los juegos llegan después de las primeras. */
const yaPartio = () => !!usuario.nombre && !!ajustes.nivel && (ajustes.nivel !== 'cero' || LECCIONES.filter(hecha).length >= 3 || retosCompletos() > 0 || vecesJugado() > 0 || minutosTotales() >= 15 || !!repasoDeHoy());

/** Tres actividades cortas que cambian cada día. */
function retoDeHoy() {
  if (!yaPartio()) return document.createDocumentFragment();
  const retos = retosDe(hoy());
  const repaso = repasoDeHoy();
  const total = repaso ? 4 : 3;
  const listos = [0, 1, 2, 3].filter(i => i < total && retoHecho(i)).length;
  return h('section', { class: 'reto' }, mascota('chispa', listos === total ? 'feliz' : 'hola'),
    h('div', {}, h('h2', {}, 'Reto de hoy'), h('p', {}, listos === total ? 'Completo. Mañana hay otro.' : repaso ? `Suelta las manos y repasa lo que más te cuesta. Los cuatro valen 1 ★` : 'Suelta las manos antes de tocar. Los tres valen 1 ★')),
    h('div', { class: 'reto-pasos' }, ...retos.map((r, i) => h('button', { class: retoHecho(i) ? 'hecho' : undefined, onclick: () => tocarReto(i, hoy()) },
      h('span', {}, retoHecho(i) ? '✓' : icono(r.act.tipo)), r.nombre)),
      repaso && h('button', { class: retoHecho(3) ? 'hecho' : undefined, onclick: () => tocarRepaso(repaso, hoy()) }, h('span', {}, retoHecho(3) ? '✓' : '♫'), 'Repaso')));
}
/** Botones del final de un reto: el que sigue, o terminar. */
function trasReto(i: number, fecha: string, repetir: () => unknown) {
  const repaso = repasoDeHoy();
  const nombres = [...retosDe(fecha).map(r => r.nombre.toLowerCase()), 'repaso'];
  const sigue = [0, 1, 2, 3].find(k => (k < 3 || repaso) && !retoHecho(k));
  const salir = () => { cerrarPractica(); void ir('aprender'); };
  const otra = { texto: 'Otra vez', accion: repetir };
  if (sigue === undefined) return [otra, { texto: 'Listo por hoy', accion: salir }];
  if (sigue === i) return [{ texto: 'Volver', accion: salir }, otra];
  return [otra, { texto: `Sigue: ${nombres[sigue]}`, accion: () => { salir(); if (sigue < 3) tocarReto(sigue, fecha); else void tocarRepaso(repaso!, fecha); } }];
}

/** Dos compases que costaron, paso a paso y con las mismas manos. */
async function tocarRepaso(r: Repaso, fecha: string) {
  anfitrion = 'memo';
  activarAudio();
  const [id, version] = partes(r.id);
  const propia = (await importadas().catch(() => [])).find(c => c.id === id);
  const motor = enVersion(propia ? abrirPropia(propia) : await abrirIncluida(id), version);
  void empezarSesion({
    titulo: `Repaso: ${r.nombre}`, motor, modo: ESPERA, manos: r.manos, velocidad: 0.8, acompana: true, tramo: [r.desde, r.hasta],
    alMedir: medirPara(r.id, r.nombre, r.manos),
    alSalir: () => ir('aprender'),
    alTerminar(res) {
      anotarReto(3, res.puntaje, fecha);
      final(`Repaso: ${r.nombre}`, res, res.puntaje >= 80 ? 'Eso era lo que más te costaba. Bien ahí.' : res.puntaje >= 50 ? 'Va saliendo. Mañana lo vemos de nuevo.' : 'Una mano primero, muy lento. Con 50 % queda listo.', undefined,
        trasReto(3, fecha, () => tocarRepaso(r, fecha)));
    },
  });
}
const medirPara = (id: string, nombre: string, manos: number) => (e: number[], desde: number, hasta: number) => anotarErrores(id, nombre, manos, e, desde, hasta);

function tocarReto(i: number, fecha: string) {
  const retos = retosDe(fecha);
  anfitrion = 'chispa';
  abrirSinPiano(`Reto: ${retos[i].nombre.toLowerCase()}`, retos[i].act, ajustes.nivel === 'lee' ? 2 : ajustes.nivel === 'algo' ? 1 : 0, (puntaje, texto) => {
    anotarReto(i, puntaje, fecha);
    final(`Reto: ${retos[i].nombre.toLowerCase()}`, { puntaje }, puntaje < 50 ? `${texto} Con 50 % queda listo.` : texto, undefined,
      trasReto(i, fecha, () => tocarReto(i, fecha)));
  });
}
/** Quien toca por USB solo usa el micrófono dentro de la actividad. */
const dejarDeOir = () => { if (ajustes.entrada !== 'microfono') microfono.apagar(); };

/** Anota el puntaje y ofrece lo que sigue. */
function cerrarLeccion(l: Leccion, puntaje: number, texto: string, repetir: () => unknown, facil?: () => unknown, tocada?: { r: Resultado; ayuda: Ayudas }) {
  const u = unidadDe(l);
  const faltaba = !u.lecciones.every(hecha);
  apuntar('leccion', l.id, l.nombre, mejorLeccion(l.id), puntaje);
  anotarLeccion(l.id, puntaje);
  if (faltaba && u.lecciones.every(hecha)) {
    anfitrion = u.guia;
    const quedan = UNIDADES.filter(x => x.etapa === u.etapa && !x.lecciones.every(y => pasada(y))).length;
    texto = quedan ? `Terminaste «${u.nombre}». Quedan ${quedan} ${quedan === 1 ? 'unidad' : 'unidades'} en esta etapa.` : `Terminaste «${u.nombre}», y con ella toda la etapa ${ETAPAS[u.etapa - 1].nombre.toLowerCase()}.`;
  }
  const siguiente = LECCIONES[LECCIONES.indexOf(l) + 1];
  const otra = { texto: 'Otra vez', accion: repetir };
  const volver = () => { cerrarPractica(); void ir('aprender'); };
  const fin = { texto: 'Volver al camino', accion: volver };
  final(titulo(l), { puntaje, informe: tocada?.r.informe }, texto, dibujoEstrellas(puntaje),
    puntaje >= 50 ? [otra, siguiente ? { texto: 'Siguiente', accion: () => { volver(); void hojaLeccion(siguiente); } } : fin] : [{ texto: 'Dejarla para después', accion: () => { dejarParaDespues(l); volver(); } }, ...(facil ? [otra, { texto: 'Más fácil', accion: facil }] : [otra])], tocada?.ayuda);
}

const detalle = (r: Resultado, modo: number) => (modo === RITMO
  ? `${r.aciertos} aciertos, ${r.precisas} justo a tiempo. Sin tocar: ${r.perdidas}. Equivocadas: ${r.errores}.`
  : `${r.aciertos} notas. Equivocadas: ${r.errores}.`);

/** Cómo se practica lo que faltó, según lo que se estaba tocando. */
interface Ayudas { nombre: string; volver(): unknown; compas?(desde: number, hasta: number): unknown; mano?(m: 1 | 2): unknown }
function ejercitar(e: Ejercicio, a: Ayudas): (() => unknown) | undefined {
  if (e.tipo === 'compas') return a.compas && (() => a.compas!(e.desde, e.hasta));
  if (e.tipo === 'mano') return a.mano && (() => a.mano!(e.mano));
  const volver = { texto: `Volver a «${a.nombre}»`, accion: a.volver };
  if (e.tipo === 'lamina') return () => { cerrarPractica(); void ir('aprender'); verLaminas(marcoLamina, [e.id], () => { hoja.close(); void a.volver(); }, 'Volver a tocar'); };
  const nombre = e.tipo === 'palmas' ? 'El ritmo que costó' : 'Las notas que costaron';
  const abrir = () => { cerrarPractica(); abrirSinPiano(nombre, e.act, 0, (p, texto) => final(nombre, { puntaje: p }, texto, undefined, [{ texto: 'Otra vez', accion: abrir }, volver])); };
  return abrir;
}
/** Lo que salió bien y hasta dos cosas para mejorar, cada una con su ejercicio. */
function informe(i: Resultado['informe'], a?: Ayudas) {
  if (!a || !i || !(i.bien.length + i.mejora.length)) return false;
  return h('div', { class: 'informe' }, ...i.bien.map(t => h('p', { class: 'bien' }, t)), i.mejora.length > 0 && h('b', {}, 'Para que salga mejor'),
    ...i.mejora.map(m => { const hacer = ejercitar(m.ejercicio, a); return h('div', { class: 'mejora' }, h('p', {}, m.texto), hacer && h('button', { onclick: () => { hoja.close(); void hacer(); } }, BOTON[m.ejercicio.tipo])); }));
}

/** `dice`: lo logrado en un juego, en vez del porcentaje. */
function final(titulo: string, r: Pick<Resultado, 'puntaje'> & Partial<Resultado> & { dice?: string }, texto: string, premio: string | undefined, acciones: { texto: string; accion: () => unknown }[], ayuda?: Ayudas, grabacion?: Node) {
  if (!r.dice) quizasSorpresa();
  const [papel, ganado] = celebrar() ?? [];
  const seguir = acciones.at(-1)!.accion;
  const bien = r.puntaje >= 80;
  const quien = acompana();
  const dice = frase(quien, bien ? 'bien' : 'casi');
  if (ajustes.hablan) setTimeout(() => { if (hoja.open) hablar(quien, dice); }, 900);
  mostrarHoja('final', papel, mascota(quien, bien || papel ? 'feliz' : 'sigue'), h('p', { class: 'dicho', style: `--q:${ELENCO[quien].color}` }, h('b', {}, `${ELENCO[quien].nombre}: `), conCifra(dice)), h('h2', {}, titulo),
    premio !== undefined ? h('p', { class: 'premio', 'aria-hidden': 'true' }, ...[...premio].map(x => h('span', { class: x === '★' ? 'llena' : '' }, '★'))) : undefined,
    // Un número bajo no ayuda a nadie: se cuenta lo que sí salió.
    h('p', { class: 'puntaje' }, r.dice ?? (r.puntaje >= 50 ? `${r.puntaje}%` : r.aciertos ? `${r.aciertos} ${r.aciertos === 1 ? 'nota' : 'notas'} bien` : 'Casi')), h('p', { id: 'final-detalle' }, texto), grabacion, informe(r.informe, ayuda), ganado,
    pendiente() && regalo(seguir),
    h('div', { class: 'acciones' }, ...acciones.map((a, i) =>
      h('button', { class: i === acciones.length - 1 ? 'principal' : undefined, onclick: () => { hoja.close(); void a.accion(); } }, a.texto))));
  animarFinal(hoja, r.puntaje);
}
// ---------- Juegos ----------

const JUEGOS: Record<Juego, { nombre: string; quien: Quien; que: string; marca(n: number): string }> = {
  concierto: { nombre: 'Concierto', quien: 'cola', que: 'El rollo baja, el público espera', marca: n => `${n} ${n === 1 ? 'canción' : 'canciones'}` },
  atrapa: { nombre: 'Atrapa la nota', quien: 'clavelina', que: 'Dile su nombre antes de que escape', marca: n => `Mejor: ${n} notas` },
  eco: { nombre: 'Eco', quien: 'eco', que: 'Escucha y repite. Cada vez es más largo', marca: n => `Mejor: ${n} notas` },
  memorice: { nombre: 'Memorice', quien: 'trebol', que: 'Junta la nota escrita con su sonido', marca: n => `Mejor: ${-n} turnos` },
  cuerda: { nombre: 'Equilibrista', quien: 'memo', que: 'Inclina el teléfono al pulso', marca: n => `Mejor: ${n} pasos` },
};
function salaDeJuegos() {
  if (!yaPartio()) return document.createDocumentFragment();
  const conciertosDados = CATALOGO.filter(p => marca(`concierto:${p.id}`) !== undefined).length;
  return h('section', { class: 'panel juegos' }, h('h2', {}, 'Sala de juegos'), h('p', { class: 'nota' }, 'Uno o dos minutos cada uno. El primero del día de cada juego da teclas.'),
    h('div', { class: 'juegos-lista' }, ...LISTA.map(j => {
      const x = JUEGOS[j], m = j === 'concierto' ? conciertosDados || undefined : marca(j), paga = da(j);
      return h('button', { style: `--q:${ELENCO[x.quien].color}`, onclick: () => void abrirJuego(j) }, mascota(x.quien, 'sigue'), h('b', {}, x.nombre), h('small', {}, m === undefined ? x.que : x.marca(m)),
        paga > 0 && h('span', { class: 'paga' }, `+${paga}`, h('i', { 'aria-label': 'teclas blancas' })));
    })));
}

let conciertoAsi: OpcionesConcierto | undefined;
function abrirJuego(j: Juego) {
  if (j === 'concierto') return elegirConcierto();
  if (j !== 'memorice') return jugar(j, JUEGOS[j].nombre, j, (m, listo) => (j === 'atrapa' ? atrapa : j === 'eco' ? eco : cuerda)(m, listo));
  const va = (conNombre: boolean) => { hoja.close(); jugar(j, 'Memorice', j, (m, listo) => memorice(m, conNombre, listo)); };
  const cero = ajustes.nivel === 'cero';
  mostrarHoja('', dialogo('trebol', 'hola', 'Seis parejas escondidas: una carta tiene la nota escrita y la otra, la misma nota de otra forma.', 'Memorice'),
    h('div', { class: 'acciones' }, h('button', { class: cero ? undefined : 'principal', onclick: () => va(false) }, 'De oído'), h('button', { class: cero ? 'principal' : undefined, onclick: () => va(true) }, 'Con nombres')));
}

function elegirConcierto() {
  const o = conciertoAsi ??= { nivel: ajustes.nivel === 'lee' ? 1 : 0, piano: midi.conectado };
  mostrarHoja('elige-concierto', dialogo('cola', 'hola', 'Tú pones la melodía y yo el resto. Si te enredas, caen menos notas y el concierto sigue.', 'Concierto'),
    h('div', { class: 'concierto-como' },
      opciones('Con qué', [{ valor: false, texto: 'En la pantalla' }, { valor: true, texto: 'Con mi piano' }], o.piano, v => { o.piano = v; }),
      opciones('Dificultad', (['Fácil', 'Normal', 'Difícil'] as const).map((texto, i) => ({ valor: i as 0 | 1 | 2, texto })), o.nivel, v => { o.nivel = v; })),
    h('h3', {}, 'Elige la canción'),
    h('div', { class: 'concierto-temas' }, ...CATALOGO.filter(p => abierta(p.id)).map(p => {
      const m = marca(`concierto:${p.id}`);
      return h('button', { onclick: () => { hoja.close(); void darConcierto(p, { ...o }); } }, h('b', {}, p.nombre), h('small', {}, m === undefined ? p.autor : `${m.toLocaleString('es')} puntos`));
    })));
}
async function darConcierto(p: Pieza, o: OpcionesConcierto) {
  activarAudio();
  const motor = await abrirIncluida(p.id);
  if (o.piano) {
    motor.ajustar_piano(ajustes.grave, ajustes.agudo);
    if (!(await escuchar())) { motor.free(); return; }
    if (conPantalla && !midi.conectado) o.piano = false;
  }
  const tema = { notas: motor.notas(), pulsos: motor.pulsos(), compases: motor.compases() };
  motor.free();
  jugar('concierto', p.nombre, `concierto:${p.id}`, (m, listo) => concierto(m, tema, o, listo), { texto: 'Otra canción', accion: elegirConcierto });
}
/** Abre un juego y, al terminar, anota la marca y ofrece otra vuelta. */
function jugar(j: Juego, titulo: string, clave: string, juego: (m: MarcoJuego, listo: (r: Partida) => void) => void, extra?: { texto: string; accion: () => unknown }) {
  anfitrion = JUEGOS[j].quien;
  let r: Partida | undefined;
  abrirActividad({
    titulo, mic: () => microfono.encender(oyente).then(() => true, () => false),
    jugar: m => juego(m, x => { r = x; m.fin(x.puntaje, x.texto); }),
    alSalir: () => { dejarDeOir(); void ir('aprender'); },
    alTerminar: () => {
      dejarDeOir();
      const record = anotarJuego(j, clave, r!.marca);
      void ir('aprender');
      final(titulo, r!, `${record ? '¡Tu mejor marca! ' : ''}${r!.texto}`, undefined, [
        { texto: 'Listo', accion: () => {} }, ...(extra ? [extra] : []), { texto: 'Otra vez', accion: () => jugar(j, titulo, clave, juego, extra) }]);
    },
  });
}

/** Una caja sin abrir. Se puede dejar para después: no se va. */
function regalo(luego: () => unknown) {
  const p = pendiente()!;
  const caja = h('button', { class: 'sorpresa', style: `--q:${ELENCO[p.de].color}`, onclick: () => {
    const s = abrirSorpresa();
    if (!s) return;
    revisarTeclas();
    const seguir = { texto: 'Gracias', accion: () => { hoja.close(); void luego(); if (seccion === 'aprender' && $('practica').hidden && $('actividad').hidden) void ir('aprender'); } };
    arpegio([72, 76, 79]);
    if ('juego' in s) mostrarHoja('abre-sorpresa', dialogo(s.de, 'feliz', `¿Una partida de ${JUEGOS[s.juego].nombre}? Hoy conmigo da el doble de teclas.`, 'Una invitación'),
      h('div', { class: 'acciones' }, h('button', { onclick: seguir.accion }, 'Ahora no'), h('button', { class: 'principal', onclick: () => { hoja.close(); cerrarPractica(); void ir('aprender'); abrirJuego(s.juego); } }, 'Jugar')));
    else mostrarHoja('abre-sorpresa', confeti(), dialogo(s.de, 'feliz', s.regalo ? 'Un regalo de la casa, por estar aquí desde el comienzo.' : s.negras ? 'Encontré una tecla negra y pensé en ti.' : `Te junté ${s.blancas} teclas blancas. Por venir a tocar.`, s.negras ? '+1 tecla negra' : `+${s.blancas} teclas blancas`),
      h('div', { class: 'acciones' }, h('button', { class: 'principal', onclick: seguir.accion }, seguir.texto)));
  } });
  caja.innerHTML = '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="7" y="20" width="34" height="22" rx="4" fill="var(--q)"/><rect x="4" y="13" width="40" height="10" rx="3" fill="var(--q)"/><path d="M4 23h40v3H4z" fill="#2a1a3e33"/><path d="M20 13h8v29h-8z" fill="#fff"/><path d="M24 13c-4-9-14-8-12-3 1 3 7 3 12 3zm0 0c4-9 14-8 12-3-1 3-7 3-12 3z" fill="#fff" stroke="#2a1a3e" stroke-width="2"/></svg>';
  caja.append(h('span', {}, h('b', {}, `${ELENCO[p.de].nombre} te dejó una sorpresa`), h('small', {}, 'Toca para abrirla')));
  return caja;
}

hoja.addEventListener('cancel', e => { if (hoja.classList.contains('final')) e.preventDefault(); });

// ---------- Canciones ----------

interface Datos { notas: Float64Array; nivel: number; tocable: number }
const analizadas = new Map<string, Datos>();
async function analizar(id: string, abrir: Abrir): Promise<Datos> {
  let d = analizadas.get(id);
  if (!d) {
    const m = await abrir();
    d = { notas: m.notas(), nivel: m.dificultad(3), tocable: m.tocable() };
    m.free();
    analizadas.set(id, d);
  }
  return d;
}

const logro = (n: number) => h('span', { class: 'logro', 'aria-label': `${n} de 3 estrellas` }, h('b', {}, '★'.repeat(n)), '★'.repeat(3 - n));

/** Portada grande: solo para lo que está tocando. */
function tarjeta(pieza: Pieza, d: Datos) {
  const portada = h('canvas');
  dibujarPortada(portada, d.notas, pieza.tono);
  return h('div', { class: 'cancion' },
    h('button', { class: 'abrir', onclick: () => hojaCancion(pieza, () => abrirIncluida(pieza.id)) }, portada,
      h('span', { class: 'ficha' }, h('b', {}, pieza.nombre), h('small', {}, pieza.autor), logro(estrellasCancion(pieza.id)))));
}

/** Los discos se dibujan cuando están por verse. */
const alVer = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  alVer.unobserve(e.target);
  pintarDisco.get(e.target)?.();
}), { rootMargin: '300px' });
const pintarDisco = new WeakMap<Element, () => void>();

function fila(pieza: Pieza, abrir: Abrir, d: Datos) {
  const disco = h('canvas', { 'aria-hidden': 'true' });
  pintarDisco.set(disco, () => dibujarDisco(disco, d.notas, pieza.tono));
  alVer.observe(disco);
  const suya = abierta(pieza.id);
  const borrar = h('button', {
    class: 'quitar', onclick: async () => {
      if (borrar.textContent === 'Quitar') borrar.textContent = '¿Seguro?';
      else { await quitar(pieza.id); for (const v of [0, 1, 2] as const) { olvidar(claveDe(pieza.id, v)); quitarRepaso(claveDe(pieza.id, v)); } await ir('canciones'); }
    },
  }, 'Quitar');
  return h('div', { class: suya ? 'cancion fila-cancion' : 'cancion fila-cancion cerrada' },
    h('button', { class: 'abrir', onclick: () => (suya ? hojaCancion(pieza, abrir) : hojaCerrada(pieza)) },
      h('span', { class: 'disco' }, disco, !suya && candado()),
      h('span', { class: 'quien-es' }, h('b', {}, pieza.nombre), h('small', {}, d.tocable < 0.85 ? 'Parece escrita para varios instrumentos' : pieza.autor),
        desafioHecho(pieza.id) && h('small', { class: 'desafio' }, 'Desafío superado')),
      h('span', { class: 'como-va' }, suya ? logro(estrellasCancion(pieza.id)) : h('span', { class: 'falta' }, `★ ${costoDe(pieza.id)}`), h('small', { class: 'nivel' }, `Nivel ${Math.round(d.nivel)}`))),
    pieza.propia && borrar);
}

const tresEstrellas = (n: number) => '★'.repeat(n) + '☆'.repeat(3 - n);
const CANDADO = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
function candado() {
  const e = h('span', { class: 'candado' });
  e.innerHTML = CANDADO;
  return e;
}

/** Lo que ayuda a ganar estrellas ahora: la lección que sigue o una canción abierta sin terminar. */
function ganarEstrellas() {
  const l = siguienteLeccion();
  if (l) return { texto: `Lección: ${titulo(l)}`, accion: () => { void ir('aprender'); void hojaLeccion(l); } };
  const c = CATALOGO.find(p => abierta(p.id) && estrellasCancion(p.id) < 3);
  return c && { texto: `Tocar ${c.nombre}`, accion: () => hojaCancion(c, () => abrirIncluida(c.id)) };
}

/** Encabezado de hoja con la portada de la canción a todo el ancho. */
function portadon(pieza: Pieza, abrir: Abrir, ...extra: Node[]) {
  const lienzo = h('canvas', { 'aria-hidden': 'true' });
  void analizar(pieza.id, abrir).then(d => dibujarPortada(lienzo, d.notas, pieza.tono));
  return h('div', { class: 'portadon' }, lienzo, h('div', {}, h('h2', {}, pieza.nombre), h('p', {}, pieza.autor)), ...extra);
}

function hojaCerrada(pieza: Pieza) {
  const [total, costo] = [totalEstrellas(), costoDe(pieza.id)];
  const gana = ganarEstrellas();
  const falta = costo - total;
  const precio = precioCancion(pieza.id), tengo = saldo().blancas;
  mostrarHoja('', portadon(pieza, () => abrirIncluida(pieza.id)),
    h('p', { class: 'texto', style: 'margin-bottom:10px' }, `Se abre con ${costo} estrellas. ${falta === 1 ? 'Te falta 1' : `Te faltan ${falta}`}.`),
    h('div', { class: 'meta-larga' }, avance(total, costo), h('b', {}, `${total} de ${costo}`)),
    h('p', { class: 'texto' }, tengo >= precio ? `O ábrela ahora con teclas. Te quedarían ${tengo - precio}.` : `O por ${precio} teclas blancas: tienes ${tengo}.`),
    h('div', { class: 'acciones' },
      h('button', { onclick: () => { hoja.close(); void tocarCancion(pieza, () => abrirIncluida(pieza.id), { modo: ESCUCHA, manos: 3, velocidad: 1, acompana: true }); } }, 'Escucharla'),
      gana && h('button', { class: alcanza(precio) ? '' : 'principal', onclick: () => { hoja.close(); gana.accion(); } }, gana.texto),
      alcanza(precio) && h('button', { class: 'principal', onclick: () => {
        if (!comprarCancion(pieza.id)) return;
        arpegio([72, 76, 79, 84]);
        marco.repintar();
        void hojaCancion(pieza, () => abrirIncluida(pieza.id));
      } }, 'Comprar ', monedas(precio))));
}

function bandaProxima() {
  const p = proxima();
  if (!p) return document.createDocumentFragment();
  const [total, costo] = [totalEstrellas(), costoDe(p.id)];
  return h('button', { class: 'proxima', onclick: () => hojaCerrada(p) }, candado(),
    h('span', {}, h('small', {}, 'La próxima que se abre'), h('b', {}, p.nombre)), avance(total, costo), h('b', { class: 'cuanto' }, `★ ${total} de ${costo}`));
}

// ---------- Premios ----------

/** Los últimos siete días. Con varias personas en el aparato, se puede mirar el de cada una. */
function panelSemana() {
  const caja = h('div');
  const pinta = (u: Usuario) => {
    const r = resumenDe(u);
    const tope = Math.max(r.meta * 1.25, ...r.dias.map(d => d.minutos));
    const minutos = (m: number) => (m <= 0 ? '' : m < 1 ? '<1' : String(Math.round(m)));
    const lista = (t: string, x: string[], clase = '') => x.length > 0 && h('div', { class: clase }, h('h3', {}, t), h('ul', {}, ...x.map(l => h('li', {}, l))));
    const comparte = h('button', {
      onclick: async () => {
        const text = enTexto(u.nombre, r);
        try {
          if (navigator.share) await navigator.share({ text });
          else { await navigator.clipboard.writeText(text); comparte.textContent = 'Copiado, pégalo en un mensaje'; }
        } catch (e) { if ((e as Error).name !== 'AbortError') comparte.textContent = 'No se pudo compartir'; }
      },
    }, 'Compartir resumen');
    caja.replaceChildren(
      h('p', { class: 'titular' }, titular(r)), h('p', {}, comparar(r)),
      h('div', { class: 'barras', style: `--meta:${(r.meta / tope) * 100}%`, role: 'img', 'aria-label': r.dias.map(d => `${d.letra}: ${minutos(d.minutos) || 0} minutos`).join(', ') },
        ...r.dias.map(d => h('span', { class: d.meta ? 'meta' : '' }, h('span', {}, h('small', {}, minutos(d.minutos)), h('i', { style: `height:${(d.minutos / tope) * 100}%` })), d.letra))),
      h('p', { class: 'nota' }, `La línea es la meta de ${r.meta} minutos. Cada día que se cumple vale una ★`),
      h('div', { class: 'balance' }, ...[lista('Logros', r.logros, 'logros'), lista('Por repasar', r.cuesta)].filter((x): x is HTMLDivElement => !!x)),
      ...(r.sigue ? [h('p', { class: 'nota' }, `Lo que sigue: ${r.sigue}`)] : []), comparte);
  };
  pinta(usuario);
  return h('section', { class: 'panel semana' }, h('h2', {}, 'Resumen de la semana'),
    usuarios.length > 1 && opciones('De quién', usuarios.map(u => ({ valor: u, texto: u.nombre || 'Sin nombre' })), usuario, pinta), caja);
}

/** El reparto completo, con cuánto se conocen. */
function panelElenco() {
  return h('section', { class: 'panel' }, h('h2', {}, 'El elenco'), h('p', {}, 'Cada lección con ellos los acerca un poco más.'),
    h('div', { class: 'elenco' }, ...QUIENES.map(q => {
      const a = amistad(q);
      return h('button', { class: a.van ? 'personaje' : 'personaje sin-conocer', style: `--q:${ELENCO[q].color}`, onclick: () => hojaPersonaje(q) },
        mascota(q, a.nivel ? 'feliz' : 'sigue'), h('b', {}, ELENCO[q].nombre), h('small', {}, ELENCO[q].tema),
        h('span', { class: 'corazones', 'aria-label': `${a.nombre}, ${a.nivel} de 3` }, h('b', {}, '♥'.repeat(a.nivel)), '♥'.repeat(3 - a.nivel)));
    })));
}
function hojaPersonaje(q: Quien) {
  const p = ELENCO[q], a = amistad(q);
  const caja = h('div');
  let i = -1;
  const pinta = (texto: string, animo: Animo) => caja.replaceChildren(dialogo(q, animo, conCifra(texto), `${p.nombre}, ${p.que}`, true));
  pinta(frase(q, 'saluda'), 'hola');
  const sigue = LECCIONES.find(l => guiaDe(l) === q && !hecha(l) && unidadDe(l).etapa <= (siguienteLeccion() ? unidadDe(siguienteLeccion()!).etapa : 6));
  const que = q === 'chispa' ? 'retos' : q === 'memo' ? 'días de práctica' : 'lecciones juntos';
  mostrarHoja('', caja, h('p', { class: 'texto' }, `Sabe de: ${p.tema.toLowerCase()}. ${a.nombre}.`),
    a.siguiente !== undefined && h('div', { class: 'meta-larga' }, avance(a.van, a.siguiente), h('span', {}, `${a.van} de ${a.siguiente} ${que}`)),
    !puedeAcompanar(q) && h('p', { class: 'nota' }, 'Cuando sean amigos, podrá acompañarte en todo lo que toques.'),
    h('div', { class: 'acciones' }, h('button', { onclick: () => { i = (i + 1) % p.dato.length; pinta(p.dato[i], 'feliz'); } }, 'Cuéntame algo'),
      puedeAcompanar(q) && h('button', { onclick: () => { poner('companero', companero() === q ? undefined : q); void ir(seccion); hojaPersonaje(q); } }, companero() === q ? 'Dejar de acompañarme' : 'Que me acompañe'),
      sigue ? h('button', { class: 'principal', onclick: () => { hoja.close(); void ir('aprender'); void hojaLeccion(sigue); } }, `Lección: ${titulo(sigue)}`) : h('button', { class: 'principal', onclick: () => hoja.close() }, 'Hasta luego')));
}

/** Por grupos: lo ganado y lo que viene; el resto se despliega. */
function panelMedallas() {
  const ver = (m: Medalla) => h('div', { class: ganada(m.id) ? 'medalla ganada' : 'medalla' }, dibujoPremio(m, ganada(m.id)), h('b', {}, m.nombre),
    h('small', {}, m.como), !ganada(m.id) && m.de > 1 && h('small', {}, `${Math.min(m.van(), m.de)} de ${m.de}`));
  const grupos = [...new Set(MEDALLAS.map(m => m.grupo))];
  return h('section', { class: 'panel' }, h('h2', {}, `Tu colección: ${MEDALLAS.filter(m => ganada(m.id)).length} de ${MEDALLAS.length}`), ...grupos.map(g => {
    const suyas = MEDALLAS.filter(m => m.grupo === g);
    const tiene = suyas.filter(m => ganada(m.id));
    // Las que están más cerca de caer.
    const cerca = suyas.filter(m => !ganada(m.id)).sort((a, b) => b.van() / b.de - a.van() / a.de || a.de - b.de);
    const caja = h('div', { class: 'medallas' }, ...tiene.map(ver), ...cerca.slice(0, 3).map(ver));
    const mas = cerca.length > 3 && h('button', { onclick: (e: Event) => { caja.append(...cerca.slice(3).map(ver)); (e.currentTarget as HTMLElement).remove(); } }, `Ver ${cerca.length - 3} más`);
    return h('div', { class: 'grupo-medallas' }, h('h3', {}, g, h('small', {}, `${tiene.length} de ${suyas.length}`)), caja, mas);
  }));
}

let enPremios: 'logros' | 'colecciones' | 'gramola' | 'tienda' = 'logros';
function premios() {
  const total = totalEstrellas();
  const r = rango(total);
  const abiertas = CATALOGO.filter(p => abierta(p.id)).length;
  return [
    h('div', { class: 'cabecera' }, h('h1', {}, 'Premios'), h('div', { class: 'fichas' }, fichaSaldo(), h('span', { class: 'dato' }, `${abiertas} de ${CATALOGO.length} canciones abiertas`))),
    h('section', { class: 'rango' }, h('span', { class: 'total' }, h('i', {}, '★'), String(total)),
      h('div', {}, h('p', {}, `${usuario.nombre ? `${usuario.nombre}, rango` : 'Rango'} ${r.numero} de ${CUANTOS_RANGOS}`), h('h2', {}, r.nombre),
        r.siguiente ? h('div', { class: 'meta-larga' }, avance(total - r.desde, r.siguiente[1] - r.desde), h('span', {}, `${r.siguiente[1] - total} ★ para «${r.siguiente[0]}»`)) : h('p', {}, 'El más alto de todos')),
      h('button', { onclick: () => elegirTitulo(marco, () => hoja.close()) }, 'Elegir título')),
    opciones('Qué ver', [{ valor: 'logros', texto: 'Logros' }, { valor: 'colecciones', texto: 'Colecciones' }, { valor: 'gramola', texto: 'Gramola' }, { valor: 'tienda', texto: 'Tienda' }] as const satisfies { valor: string; texto: string }[], enPremios, v => { enPremios = v; void ir('premios'); }, 'segmentos pestanas'),
    ...(enPremios === 'colecciones' ? panelColecciones(marco) : enPremios === 'gramola' ? panelGramola(marco) : enPremios === 'tienda' ? [panelTienda(marco)] : [bandaProxima(), panelSemana(), panelElenco(), panelMedallas()]),
  ];
}

const arpegio = (notas: number[]) => { activarAudio(); notas.forEach((t, i) => setTimeout(() => { sonarTecla(t, 0.45); setTimeout(() => callarTecla(t), 350); }, 150 + i * 110)); };
function confeti() {
  const signos = signosConfeti();
  return h('div', { class: 'confeti', 'aria-hidden': 'true' }, ...Array.from({ length: 28 }, (_, i) => {
    const color = COLORES_CONFETI[i % 4];
    return h('i', { class: signos && 'signo', style: `left:${(i * 37) % 100}%;${signos ? 'color' : 'background'}:${color};animation-delay:${(i % 7) * 70}ms;--giro:${(i % 2 ? 1 : -1) * (200 + i * 20)}deg` }, signos?.[i % signos.length]);
  }));
}

/** Lo ganado en esta vuelta, para el final de la práctica. */
function celebrar() {
  const g = revisar();
  const t = revisarTeclas();
  const fiesta = g.sumadas > 0 || g.canciones.length > 0 || g.medallas.length > 0 || t.piezas.length > 0 || t.negras > 0;
  if (!fiesta && t.blancas <= 0) return;
  const p = proxima();
  const caja = h('div', { class: 'ganado' },
    g.sumadas > 0 && h('p', { class: 'mas' }, `+${g.sumadas} ★`),
    ...filasGanadas(t, conCifra),
    g.subio && h('p', { class: 'sube' }, `Nuevo rango: ${rango(g.total).nombre}`),
    ...g.medallas.slice(0, 3).map(m => h('div', { class: 'gana-fila' }, h('span', { class: 'medalla ganada' }, dibujoPremio(m)), h('span', {}, h('small', {}, FORMAS[m.forma]), h('b', {}, m.nombre)))),
    g.medallas.length > 3 && h('p', {}, `Y ${g.medallas.length - 3} premios más`),
    ...g.canciones.slice(0, 3).map(c => {
      const lienzo = h('canvas');
      void analizar(c.id, () => abrirIncluida(c.id)).then(d => dibujarPortada(lienzo, d.notas, c.tono));
      return h('div', { class: 'gana-fila' }, h('span', { class: 'se-abre' }, lienzo, candado()), h('span', {}, h('small', {}, 'Canción nueva'), h('b', {}, c.nombre)));
    }),
    g.canciones.length > 3 && h('p', {}, `Y ${g.canciones.length - 3} canciones más`),
    fiesta && !g.canciones.length && p && h('p', {}, `Te faltan ${costoDe(p.id) - g.total} ★ para abrir ${p.nombre}`));
  if (fiesta) arpegio([72, 76, 79, 84]);
  return [fiesta ? confeti() : undefined, caja];
}

function abrirPropia(c: Importada) {
  const m = Motor.desde_midi(c.bytes, 0);
  for (const n of manosCorregidas(c.id)) m.cambiar_mano(n);
  return m;
}

/** Qué nivel mira en la lista; -1: el de lo que está tocando. */
let nivelVisto = -1;

async function canciones(error = '') {
  const mias = (await importadas().catch(() => [])).map((c, i) => ({
    p: { id: c.id, nombre: c.nombre, autor: 'En este dispositivo', tono: (i * 67 + 200) % 360, propia: true },
    abrir: () => abrirPropia(c),
  }));
  const propias = (await Promise.all(mias.map(async x => ({ ...x, d: await analizar(x.p.id, x.abrir) }))))
    .sort((a, b) => a.d.nivel - b.d.nivel).map(x => fila(x.p, x.abrir, x.d));
  const piezas = (await Promise.all(CATALOGO.map(async p => ({ p, d: await analizar(p.id, () => abrirIncluida(p.id)) }))))
    .sort((a, b) => a.d.nivel - b.d.nivel);
  const archivo = h('input', { type: 'file', id: 'archivo', accept: '.mid,.midi,audio/midi', multiple: true, hidden: true });
  archivo.onchange = async () => {
    const malos: string[] = [];
    for (const f of archivo.files ?? []) {
      try {
        const bytes = new Uint8Array(await f.arrayBuffer());
        Motor.desde_midi(bytes, 0).free();
        await importar({ id: crypto.randomUUID(), nombre: f.name.replace(/\.midi?$/i, ''), bytes });
      } catch (e) { malos.push(`${f.name}: ${e}`); }
    }
    ponerSeccion(await canciones(malos.length ? `No se pudo abrir ${malos.join('; ')}` : ''));
  };
  const grupo = (titulo: string, cartas: Node[]) => h('section', { class: 'seccion-canciones' }, h('h2', {}, titulo), h('div', { class: 'filas' }, ...cartas));

  // Lo último que tocó y no termina; si falta, lo más fácil sin empezar.
  const pendiente = (id: string) => abierta(id) && estrellasCancion(id) < 3;
  const recientes = [...leer<Apunte[]>('diario', [])].reverse().filter(a => a.tipo === 'cancion').map(a => partes(a.id)[0]);
  const sigue = [...new Set([...recientes, ...piezas.map(x => x.p.id)])].filter(pendiente).slice(0, 4).flatMap(id => piezas.filter(x => x.p.id === id));

  const grupos = NIVELES.map(([titulo, hasta], i) => ({ titulo, suyas: piezas.filter(x => x.d.nivel < hasta && x.d.nivel >= (NIVELES[i - 1]?.[1] ?? 0)) }));
  if (nivelVisto < 0) nivelVisto = Math.max(0, grupos.findIndex(g => g.suyas.some(x => x.p.id === sigue[0]?.p.id)));
  const lugar = h('div');
  const sinTildes = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const filaDe = (x: typeof piezas[number]) => fila(x.p, () => abrirIncluida(x.p.id), x.d);
  const busca = h('input', { type: 'search', class: 'buscar', placeholder: `Buscar en ${CATALOGO.length} canciones`, 'aria-label': 'Buscar canción', oninput: () => pintar() });
  const niveles = opciones('Nivel', grupos.map((g, i) => ({ valor: i, texto: g.titulo, detalle: `${g.suyas.filter(x => abierta(x.p.id)).length} de ${g.suyas.length}` })), nivelVisto, i => { nivelVisto = i; pintar(); }, 'segmentos niveles');
  function pintar() {
    const q = sinTildes(busca.value.trim());
    niveles.hidden = !!q;
    if (q) {
      const hay = piezas.filter(x => sinTildes(`${x.p.nombre} ${x.p.autor}`).includes(q));
      return lugar.replaceChildren(hay.length ? h('div', { class: 'filas' }, ...hay.map(filaDe)) : h('p', { class: 'texto' }, 'No está. Si tienes el MIDI, puedes agregarlo arriba.'));
    }
    const { suyas } = grupos[nivelVisto];
    const [abiertas, cerradas] = [suyas.filter(x => abierta(x.p.id)), suyas.filter(x => !abierta(x.p.id))];
    const resto = cerradas.slice(3);
    const caja = h('div', { class: 'filas' }, ...[...abiertas, ...(resto.length > 1 ? cerradas.slice(0, 3) : cerradas)].map(filaDe));
    const mas = resto.length > 1 && h('button', { class: 'ver-cerradas', onclick: () => { caja.append(...resto.map(filaDe)); (mas as HTMLElement).remove(); } }, candado(), `Ver ${resto.length} más por abrir`);
    lugar.replaceChildren(caja, ...(mas ? [mas] : []));
  }
  pintar();
  return [
    h('div', { class: 'cabecera' }, h('h1', {}, 'Canciones'), h('div', { class: 'fichas' }, fichaEstrellas(), estadoMidi(), h('label', { class: 'boton' }, 'Agregar MIDI', archivo))),
    bandaProxima(),
    ...(error ? [h('p', { class: 'error', role: 'alert' }, error)] : []),
    ...(propias.length ? [grupo('Tu música', propias)] : []),
    ...(sigue.length ? [h('section', { class: 'seccion-canciones' }, h('h2', {}, recientes.length ? 'Sigue tocando' : 'Para empezar'), h('div', { class: 'destacadas' }, ...sigue.map(x => tarjeta(x.p, x.d))))] : []),
    h('section', { class: 'seccion-canciones' }, h('div', { class: 'estanteria' }, h('h2', {}, 'Todas'), busca), niveles, lugar),
    h('p', { class: 'nota' }, 'Clásicos de Mutopia Project y de MuseScore (conjunto PDMX), en dominio público. «Light Thought», «Danse Morialta» (abreviada), «Monkeys Spinning Monkeys», «Fluffing a Duck», «Barroom Ballet», «Heartbreaking», «Waltz of Treachery», «The Bandit» y «Music Box Theme», de Kevin MacLeod, las siete últimas en transcripción de Kaesi Green, pasadas a MIDI sin repeticiones ni adornos (', enlace('https://incompetech.com', 'incompetech.com'), '), con licencia ', enlace('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0'), '. Los demás son melodías populares y clásicas libres, con arreglos propios. Sonido: Salamander Grand Piano, de Alexander Holm (CC BY 3.0).'),
  ];
}

interface Plan {
  modo: number; manos: number; velocidad: number; acompana: boolean; tramo?: [number, number]; bucle?: boolean;
  /** Paso de la ruta al que corresponde, si viene de ahí. */
  paso?: string;
  version?: Version;
}
interface Paso { clave: string; texto: string; plan: Plan }

/** Hasta aquí la izquierda es sencilla: se aprende junto con la derecha. */
const FACIL = 4.2;
/** Trozo por trozo: la melodía, la otra mano y luego ambas; al final la canción completa. */
function rutaDe(m: Motor, usadas: number, version: Version) {
  const t = [...m.trozos()], manosDe = version === 1 || m.dificultad(3) < FACIL ? [1, 3] : [1, 2, 3];
  const dos = usadas === 3;
  const base = { velocidad: 1, acompana: true };
  const trozos = t.slice(0, -1).map((a, i) => ({
    a, b: t[i + 1],
    pasos: (dos ? manosDe : [usadas]).map((manos): Paso => ({
      clave: `${a}-${t[i + 1]}:${manos}`,
      texto: `trozo ${i + 1}, ${dos ? ['', 'mano derecha', 'mano izquierda', 'las dos manos'][manos] : 'paso a paso'}`,
      plan: { ...base, modo: ESPERA, manos, tramo: [a, t[i + 1]] },
    })),
  }));
  const todo: Paso[] = [
    { clave: 'todo:espera', texto: 'completa, paso a paso', plan: { ...base, modo: ESPERA, manos: usadas } },
    { clave: 'todo:lento', texto: 'completa al 70%', plan: { ...base, modo: RITMO, manos: usadas, velocidad: 0.7 } },
    { clave: 'todo:ritmo', texto: 'completa a tiempo', plan: { ...base, modo: RITMO, manos: usadas } },
  ];
  return { trozos, todo, pasos: [...trozos.flatMap(x => x.pasos), ...todo] };
}
/** Quien ya la toca completa no vuelve a los trozos. */
const siguientePaso = (id: string, pasos: Paso[]) => pasos.find(p => pasoRuta(id, p.clave) < 80 && !(p.plan.tramo && pasoRuta(id, 'todo:espera') >= 80));

// ---------- Grabarse tocando una canción ----------

/** Se queda puesto de una canción a otra, hasta cerrar la app. */
let grabarme = false;
function botonGrabarme() {
  const b = h('button', { class: 'grabarme', type: 'button', 'aria-pressed': String(grabarme), onclick: () => {
    grabarme = !grabarme;
    for (const x of hoja.querySelectorAll('.grabarme')) x.setAttribute('aria-pressed', String(grabarme));
  } }, 'Grabarme');
  return puedeGrabarse && b;
}
const cuandoFue = (t: Toma) => new Date(t.fecha).toLocaleString('es', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
async function misGrabaciones(cancion?: string, volver?: () => unknown) {
  const lista = await tomas(cancion), otra = () => void misGrabaciones(cancion, volver);
  mostrarHoja('', h('h2', {}, cancion && lista[0] ? lista[0].nombre : 'Mis grabaciones'), h('p', { class: 'nota' }, lista.length ? 'Quedan en este aparato las últimas 30. Guarda o envía las que quieras conservar.' : 'No queda ninguna. Para hacer otra, elige una canción y toca «Grabarme».'),
    ...lista.map(t => filaToma(t, avisar, cancion ? cuandoFue(t) : `${t.nombre} · ${cuandoFue(t)}`, otra)),
    h('div', { class: 'acciones' }, h('button', { class: 'principal', onclick: () => { hoja.close(); void volver?.(); } }, volver ? 'Volver' : 'Listo')));
}
/** El botón aparece solo si ya hay grabaciones. */
function verGrabaciones(cancion?: string, volver?: () => unknown) {
  const b = h('button', { class: 'ver-grabaciones', type: 'button', hidden: true, onclick: () => void misGrabaciones(cancion, volver) });
  void tomas(cancion).then(l => { b.hidden = !l.length; b.textContent = `Mis grabaciones: ${l.length}`; }, console.warn);
  return b;
}

async function hojaCancion(pieza: Pieza, abrir: Abrir, previo?: Plan, libre = false) {
  if (!abierta(pieza.id)) return hojaCerrada(pieza);
  const original = await abrir();
  const niveles = nivelesDe(original);
  // Sigue en la versión que estaba tocando: si solo partió la fácil, esa.
  const partio = (v: Version) => Object.keys(leer<object>(`ruta:${claveDe(pieza.id, v)}`, {})).length > 0;
  const pedida = previo ? previo.version ?? 0 : !partio(0) && partio(1) ? 1 : 0;
  const version = niveles.has(pedida) ? pedida : 0, clave = claveDe(pieza.id, version);
  const m = enVersion(original, version);
  const usadas = m.notas().reduce((a, v, i) => (i % 4 === 3 ? a | v : a), 0);
  const n = m.compases().length - 1;
  const fuera = m.ajustar_piano(ajustes.grave, ajustes.agudo);
  const total = m.negras().length;
  const ruta = rutaDe(m, usadas, version);
  m.free();
  // Propone la primera mano que aún no domina: derecha, izquierda, ambas.
  const propuesta = usadas !== 3 ? usadas : [1, 2, 3].find(x => mejor(clave, x) < 80) ?? 3;
  const plan: Plan = previo && { ...previo, paso: undefined, bucle: undefined } || { modo: ESPERA, manos: propuesta, velocidad: 1, acompana: true };
  plan.version = version;
  const marca = (x: number) => (mejor(clave, x) >= 0 ? ` · ${mejor(clave, x)}%` : '');
  const compas = (v: number) => {
    const e = h('select', {}, ...Array.from({ length: n }, (_, i) => h('option', { value: i + 1 }, String(i + 1))));
    e.value = String(v);
    return e;
  };
  const [desde, hasta] = [compas((plan.tramo?.[0] ?? 0) + 1), compas(plan.tramo?.[1] ?? n)];
  desde.setAttribute('aria-label', 'Desde el compás');
  hasta.setAttribute('aria-label', 'Hasta el compás');
  desde.onchange = () => { if (+hasta.value < +desde.value) hasta.value = desde.value; };
  hasta.onchange = () => { if (+desde.value > +hasta.value) desde.value = hasta.value; };
  const acompana = h('input', { type: 'checkbox', checked: plan.acompana });
  const tocar = (x: Plan) => { hoja.close(); void tocarCancion(pieza, abrir, { ...x, version }); };
  const sigue = siguientePaso(clave, ruta.pasos);
  const boton = (p: Paso, texto: string) => {
    const punto = pasoRuta(clave, p.clave);
    return h('button', {
      class: punto >= 80 ? 'hecho' : p === sigue ? 'sigue' : '', 'aria-label': `${p.texto}${punto >= 0 ? `, ${punto}%` : ''}`,
      onclick: () => tocar({ ...p.plan, paso: p.clave }),
    }, punto >= 0 ? `${texto} ${punto}%` : texto);
  };
  const nombres = ['', 'Der.', 'Izq.', usadas === 3 ? 'Ambas' : 'Tocar'];
  const panelRuta = h('div', { hidden: libre },
    h('div', { class: 'ruta lista-ruta' },
      ...ruta.trozos.map((t, i) => h('div', { class: 'trozo' }, h('span', {}, h('b', {}, `Trozo ${i + 1}`), h('small', {}, `Compases ${t.a + 1} a ${t.b}`)),
        ...t.pasos.map(p => { const b = boton(p, usadas === 3 ? nombres[p.plan.manos] : 'Tocar'); if (usadas !== 3) b.classList.add('ancho'); else if (t.pasos.length === 2 && p.plan.manos === 3) b.classList.add('doble'); return b; }))),
      h('div', { class: 'trozo' }, h('span', {}, h('b', {}, 'Completa')), ...ruta.todo.map((p, i) => boton(p, ['Paso', 'Lenta', 'A tiempo'][i])))),
    h('div', { class: 'acciones' }, h('button', { onclick: () => hoja.close() }, 'Cancelar'), botonGrabarme(),
      h('button', { class: 'principal', onclick: () => { const p = sigue ?? ruta.todo[2]; tocar({ ...p.plan, paso: p.clave }); } },
        sigue ? `Seguir: ${sigue.texto}` : 'Tocarla completa')));
  const panelLibre = h('div', { hidden: !libre },
    h('h3', {}, 'Tú tocas'),
    opciones('Tú tocas', [
      { valor: 2, texto: 'Izquierda', detalle: `La app toca la derecha${marca(2)}`, clase: 'izq', inactiva: !(usadas & 2) },
      { valor: 1, texto: 'Derecha', detalle: `La app toca la izquierda${marca(1)}`, clase: 'der', inactiva: !(usadas & 1) },
      { valor: 3, texto: 'Las dos', detalle: `La canción completa${marca(3)}`, inactiva: usadas !== 3 },
    ], plan.manos, v => { plan.manos = v; }, 'tarjetas'),
    h('h3', {}, 'Cómo'),
    opciones('Cómo', [
      { valor: ESPERA, texto: 'Paso a paso', detalle: 'Espera a que toques bien' },
      { valor: RITMO, texto: 'A tiempo', detalle: 'La música no se detiene' },
      { valor: ESCUCHA, texto: 'Escuchar', detalle: 'La app toca todo' },
    ], plan.modo, v => { plan.modo = v; }, 'tarjetas'),
    h('div', { class: 'fila', style: 'margin-top:18px' }, h('b', {}, 'Compases'), desde, 'a', hasta,
      h('label', { class: 'interruptor', style: 'border:0;margin-left:auto' }, 'Acompañamiento', acompana)),
    h('div', { class: 'acciones' }, h('button', { onclick: () => hoja.close() }, 'Cancelar'), botonGrabarme(),
      h('button', {
        class: 'principal', onclick: () => {
          plan.tramo = +desde.value === 1 && +hasta.value === n ? undefined : [+desde.value - 1, +hasta.value];
          plan.acompana = acompana.checked;
          tocar(plan);
        },
      }, 'Empezar')));
  const versiones = niveles.size > 1 && opciones('Versión', [...niveles].map(([v, nivel]) => ({ valor: v, texto: NOMBRE_VERSION[v], detalle: `Nivel ${Math.round(nivel)}` })), version,
    v => { if (v !== version) void hojaCancion(pieza, abrir, { modo: ESPERA, manos: usadas, velocidad: 1, acompana: true, version: v }, !panelLibre.hidden); }, 'tarjetas versiones');
  mostrarHoja('', portadon(pieza, abrir,
    opciones('Forma de practicar', [{ valor: false, texto: 'Ruta' }, { valor: true, texto: 'Libre' }], libre, v => { panelRuta.hidden = v; panelLibre.hidden = !v; })),
    fuera ? h('p', { class: 'nota' }, `${fuera} de ${total} notas no caben en tu piano. Esas las toca la app.`) : undefined,
    versiones, version === 1 && h('p', { class: 'nota' }, 'La melodía y un bajo por compás o dos. Las estrellas valen igual.'), version === 2 && h('p', { class: 'nota' }, 'Con octavas. Tocarla a tiempo da una tecla negra.'),
    panelRuta, panelLibre, verGrabaciones(pieza.id, () => hojaCancion(pieza, abrir, previo, !panelLibre.hidden)));
  panelRuta.querySelector('.sigue')?.scrollIntoView({ block: 'center' });
}

async function tocarCancion(pieza: Pieza, abrir: Abrir, plan: Plan) {
  anfitrion = 'cola';
  activarAudio();
  const version = plan.version ?? 0, clave = claveDe(pieza.id, version);
  const original = await abrir();
  const hayFacil = !version && nivelesDe(original).has(1);
  const motor = enVersion(original, version);
  const nombre = version ? `${pieza.nombre}, ${NOMBRE_VERSION[version].toLowerCase()}` : pieza.nombre;
  const usadas = motor.notas().reduce((a, v, i) => (i % 4 === 3 ? a | v : a), 0);
  const ruta = rutaDe(motor, usadas, version);
  const paso = ruta.pasos.find(p => p.clave === plan.paso);
  const volver = () => { cerrarPractica(); void ir('canciones'); };
  const grabacion = h('div', { class: 'mi-toma', role: 'status' });
  void empezarSesion({
    ...plan,
    alGrabar: grabarme ? async (sonido, entera) => {
      if (entera) grabacion.textContent = 'Preparando tu grabación…';
      const x = await sonido;
      // Unos segundos sueltos no son una grabación.
      if (!x || (!entera && x.segundos < 10)) return grabacion.replaceChildren();
      try {
        const t = await guardarToma(pieza.id, nombre, x);
        if (entera) grabacion.replaceChildren(filaToma(t, avisar, 'Tu grabación')); else avisar('Guardé lo que alcanzaste a grabar. Está en Mis grabaciones.');
      } catch (e) { console.warn(e); grabacion.replaceChildren(); avisar('No pude guardar la grabación. Puede que falte espacio en el aparato.'); }
    } : undefined,
    titulo: paso ? `${nombre}: ${paso.texto}` : nombre, motor,
    alCorregir: pieza.propia && !version ? i => { corregirMano(pieza.id, i); analizadas.delete(pieza.id); } : undefined,
    alMedir: medirPara(clave, nombre, plan.manos & usadas),
    alSalir: () => { void ir('canciones').then(() => hojaCancion(pieza, abrir, plan, !paso)); },
    alTerminar(r) {
      if (plan.modo === ESCUCHA) { volver(); return void hojaCancion(pieza, abrir, { ...plan, modo: ESPERA }, true); }
      const estrellasAntes = estrellasCancion(pieza.id);
      if (!plan.tramo) anotar(clave, plan.manos, r.puntaje);
      // Completa y con todas las manos: cuenta para las estrellas según la velocidad real, y las etapas más fáciles quedan hechas.
      const etapa = plan.tramo || plan.manos !== usadas ? -1 : plan.modo === ESPERA ? 0 : this.velocidad >= 0.99 ? 2 : this.velocidad >= 0.69 ? 1 : -1;
      if (etapa >= 0) for (let i = r.puntaje >= 80 ? 0 : etapa; i <= etapa; i++) anotarPaso(clave, PASOS_COMPLETA[i], r.puntaje);
      else if (paso?.plan.tramo) anotarPaso(clave, paso.clave, r.puntaje);
      apuntar('cancion', pieza.id, pieza.nombre, estrellasAntes, estrellasCancion(pieza.id));
      const logradas = etapa >= 0 ? tresEstrellas(estrellasCancion(pieza.id)) : undefined;
      const otra = (texto: string, cambio: Partial<Plan>) => ({ texto, accion: () => tocarCancion(pieza, abrir, { ...plan, velocidad: this.velocidad, ...cambio }) });
      const parte = (a: number, b: number) => otra('', { tramo: [a, b], bucle: true, paso: undefined, modo: ESPERA }).accion();
      const ayuda: Ayudas = { nombre: pieza.nombre, volver: () => tocarCancion(pieza, abrir, plan), compas: parte, mano: m => tocarCancion(pieza, abrir, { ...plan, manos: m, paso: undefined }) };
      const acciones: { texto: string; accion: () => unknown }[] = [{ texto: 'Otras canciones', accion: volver }];
      if (hayFacil && r.puntaje < 50) acciones.push(otra('Probar la fácil', { version: 1, paso: undefined, tramo: undefined, bucle: undefined }));
      if (paso) {
        const sigue = siguientePaso(clave, ruta.pasos);
        acciones.push(otra('Otra vez', {}));
        if (r.puntaje >= 80 && sigue && sigue.clave !== paso.clave) acciones.push({ texto: 'Siguiente', accion: () => tocarCancion(pieza, abrir, { ...sigue.plan, paso: sigue.clave, version }) });
        const texto = r.puntaje < 80 ? 'Con 80 % avanzas al siguiente paso.' : sigue?.clave === paso.clave ? 'Bien. Para avanzar, sube la velocidad.' : sigue ? `Sigue: ${sigue.texto}.` : 'Terminaste la ruta. Esta canción ya es tuya.';
        return final(nombre, r, texto, logradas, acciones, ayuda, grabacion);
      }
      if (r.compasDificil && !plan.tramo) {
        const a = Math.max(1, r.compasDificil - 1);
        acciones.push(otra(a === r.compasDificil ? `Repasar compás ${a}` : `Repasar compases ${a} y ${r.compasDificil}`, { tramo: [a - 1, r.compasDificil], bucle: true }));
      }
      // El siguiente escalón: a tiempo, a velocidad real, la otra mano, las dos.
      const v = Math.round((this.velocidad + 0.1) * 10) / 10;
      if (r.puntaje < 80) acciones.push(otra('Otra vez', {}));
      else if (plan.modo === ESPERA) acciones.push(otra('Otra vez', {}), otra('Ahora a tiempo', { modo: RITMO, velocidad: Math.min(this.velocidad, 0.8) }));
      else if (this.velocidad < 1) acciones.push(otra('Otra vez', {}), otra(`Subir a ${Math.round(v * 100)}%`, { velocidad: v }));
      else if (usadas === 3 && plan.manos !== 3) {
        const sig = plan.manos === 1 && mejor(clave, 2) < 80 ? 2 : 3;
        acciones.push(otra('Otra vez', {}), otra(sig === 2 ? 'Ahora la izquierda' : 'Ahora las dos', { manos: sig, modo: ESPERA }));
      } else acciones.push(otra('Otra vez', {}));
      final(nombre, r, detalle(r, plan.modo), logradas, acciones, ayuda, grabacion);
    },
  });
}

// ---------- Mi piano ----------

const marcoTeclado: MarcoTeclado = {
  hoja, mostrar: mostrarHoja, escuchar, porCable: () => midi.conectado, alTocar: f => { alTocarTecla = f; },
  soltar: () => { if ($('practica').hidden) microfono.apagar(); },
};
const marcoLamina: MarcoLamina = { hoja, mostrar: mostrarHoja, alTocar: f => { alTocarTecla = f; } };
const mostrarPiano = (luego: () => unknown) => void mostrarMiPiano(marcoTeclado).then(si => { if (si) luego(); });
const dibujosDePianos = (luego: () => unknown) => void elegirPorDibujo(marcoTeclado).then(si => { if (si) luego(); });

/** Toca bien, pero en otra octava que la pedida: el piano está mal puesto, o se corrió de lugar. */
let yaPregunto = false;
const octava = vigilaOctava(async () => {
  if (yaPregunto || !pausarSiToca()) return;
  yaPregunto = true;
  const antes = `${ajustes.grave}-${ajustes.agudo}`;
  const si = await preguntar([h('h2', {}, 'Creo que no conozco bien tu piano'), h('p', { class: 'texto' }, 'Tocas la nota correcta, pero suena en otro lugar del teclado que el que espero. Muéstramelo: son dos teclas.')], [
    { valor: true, texto: 'Mostrar mi piano' }, { valor: false, texto: 'Seguir así' }]);
  if (!si || !(await mostrarMiPiano(marcoTeclado))) return;
  if (antes === `${ajustes.grave}-${ajustes.agudo}`) avisar('Tu piano ya estaba bien puesto. Fíjate en cuál de las teclas te pido, contando desde la izquierda.');
  desdeElPrincipio();
});
microfono.siSuenaSuelta({ pedida: unaPedida, suena: octava });

function miPiano() {
  const mini = h('canvas', { class: 'mini', role: 'img', 'aria-label': 'Tu teclado' });
  repintarMini = () => {
    if (!mini.isConnected) return;
    const marcas = new Map<number, Marca>([...apretadas].map(t => [t, { color: COLOR[1] }]));
    dibujarTeclado(ajustarLienzo(mini), medirTeclas(ajustes.grave, ajustes.agudo, mini.clientWidth).teclas, 0, mini.clientHeight, marcas, apretadas, false);
  };
  type Bandera = 'hablan' | 'parejo' | 'pianoCompleto' | 'eco' | 'nombres' | 'dedos' | 'metronomo';
  const interruptor = (clave: Bandera, texto: string, ayuda: string) => {
    const i = h('input', { type: 'checkbox', checked: ajustes[clave] });
    i.onchange = () => { ajustes[clave] = i.checked; guardarAjustes(); };
    return h('label', { class: 'interruptor' }, h('span', {}, texto, h('small', {}, ayuda)), i);
  };
  const mic = ajustes.entrada === 'microfono', esAvanzado = ajustes.oido === 'avanzado';
  const instalada = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
  const iOS = /iPad|iPhone/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const volumen = h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: ajustes.volumen });
  volumen.oninput = () => { ajustes.volumen = Number(volumen.value); guardarAjustes(); ponerVolumen(); };
  return [
    h('div', { class: 'cabecera' }, h('h1', {}, 'Mi piano'), estadoMidi()),
    h('section', { class: 'panel' }, h('h2', {}, 'Cómo te escucho'),
      opciones('Entrada', [{ valor: 'midi' as const, texto: 'Cable USB MIDI', inactiva: !hayMidi }, { valor: 'microfono' as const, texto: 'Micrófono' }], ajustes.entrada,
        v => { ajustes.entrada = v; guardarAjustes(); void ir('ajustes'); }),
      h('p', { class: 'nota' }, mic
        ? 'Pon la tablet cerca del piano. Con audífonos para el acompañamiento escucho mejor.'
        : 'Es lo más preciso: conecta el piano a la tablet con un adaptador USB.'),
      mic && h('h3', { class: 'sub' }, 'Mi Oído'),
      mic && opciones('Mi Oído', [
        { valor: 'clasico' as const, texto: 'Oído clásico', detalle: 'Liviano. Aprende cómo suena tu piano' },
        { valor: 'avanzado' as const, texto: 'Oído avanzado', detalle: `En prueba. Se entrenó con horas de piano. Descarga de ${avanzado.MEGAS} MB` },
      ], ajustes.oido, v => void elegirOido(v), 'tarjetas'),
      mic && h('div', { class: 'acciones oido' },
        h('button', { class: 'principal', onclick: probarOido }, 'Probar mi Oído'),
        !esAvanzado && h('button', { onclick: entrenar }, ajustes.perfil.length ? 'Entrenar otra vez' : 'Entrenar con mi piano'),
        esAvanzado && h('button', { onclick: quitarAvanzado }, 'Borrar la descarga')),
      h('p', { class: 'nota' }, '¿No reconoce bien tus teclas? En un minuto mido qué pasa y te doy un archivo con los datos.'),
      h('div', { class: 'fila', style: 'margin-top:10px' }, h('button', { onclick: evaluarPiano }, 'Evaluar cómo te oigo')),
      mic && !esAvanzado && ajustes.perfil.length > 0 && h('p', { class: 'nota' }, afinacionEnPalabras(ajustes.perfil[0]))),
    ...(instalada ? [] : [h('section', { class: 'panel' }, h('h2', {}, 'Instalar en este dispositivo'),
      h('p', {}, iOS ? 'En Safari, toca Compartir y luego «Agregar a inicio».'
        : instalador ? 'Queda como una app más, a pantalla completa y sin internet.'
          : 'En Chrome, abre el menú ⋮ y toca «Agregar a pantalla principal» o «Instalar app».'),
      instalador && h('button', { class: 'principal', onclick: () => instalador?.prompt() }, 'Instalar'))]),
    h('section', { class: 'panel' }, h('h2', {}, 'Teclado'),
      h('p', { id: 'rango' }, enPalabras(ajustes.grave, ajustes.agudo)), mini,
      h('p', { class: 'nota' }, '¿No es así? Toca la primera tecla y la última, y lo ajusto.'),
      h('div', { class: 'fila', style: 'margin-top:10px' }, h('button', { class: 'principal', onclick: () => mostrarPiano(() => ir('ajustes')) }, 'Mostrar mi piano'), h('button', { onclick: () => dibujosDePianos(() => ir('ajustes')) }, 'Elegir por dibujo')),
      h('h3', { class: 'sub' }, 'Pedal'),
      opciones('Pedal', [{ valor: 'si' as const, texto: 'Tiene pedal' }, { valor: 'no' as const, texto: 'No tiene' }], ajustes.pedal || undefined, v => { ajustes.pedal = v; guardarAjustes(); }),
      h('p', { class: 'nota' }, 'Ninguna lección lo exige. Sin pedal, te enseño a ligar con los dedos.')),
    h('section', { class: 'panel' }, h('h2', {}, 'Tu nivel'), h('p', {}, 'Decide cuánta ayuda ves. Desde cero, las lecciones parten sin partitura y la suman de a poco.'),
      h('div', { style: 'margin-top:14px' }, opciones('Tu nivel', NIVEL, ajustes.nivel || undefined, v => { fijarNivel(v); void ir('ajustes'); }, 'tarjetas')),
      !!porEvaluar() && h('div', { class: 'fila', style: 'margin-top:14px' }, h('button', { onclick: evaluarNivel }, 'Evaluar mi nivel'))),
    h('section', { class: 'panel' }, h('h2', {}, 'Pantalla en las canciones'),
      interruptor('nombres', 'Nombres de las notas', 'Escritos junto a cada nota, en español o en cifrado americano'),
      opciones('Cómo se llaman las notas', [{ valor: 0, texto: 'Do Re Mi' }, { valor: 1, texto: 'C D E' }],
        ajustes.cifrado ? 1 : 0, v => { ajustes.cifrado = v === 1; guardarAjustes(); void ir('ajustes'); }),
      interruptor('dedos', 'Dedos', 'Con qué dedo tocar cada nota. Si la canción no lo trae, te lo sugiero'),
      interruptor('pianoCompleto', 'Mostrar todas mis teclas', 'Si no, solo las octavas que usa la canción')),
    h('section', { class: 'panel' }, h('h2', {}, 'Sonido'),
      iPhone && h('p', {}, SILENCIO), h('button', { onclick: probarSonido }, 'Probar sonido'),
      h('label', { class: 'interruptor' }, h('span', {}, 'Volumen de la app'), volumen),
      puedeHablar && interruptor('hablan', 'Los personajes hablan', 'Leen en voz alta lo que dicen. Si no, toca el parlante de su globo'),
      interruptor('eco', 'La app suena cuando toco', 'Para teclados MIDI sin sonido propio'),
      interruptor('parejo', 'Volumen parejo', 'Todas las teclas suenan igual en la app, sin importar la fuerza'),
      interruptor('metronomo', 'Metrónomo', 'Marca el pulso mientras practicas')),
    h('section', { class: 'panel' }, h('h2', {}, 'Grabar'), h('p', {}, 'Toca y vuelve a escucharte.'), h('button', { id: 'abrir-grabar', class: 'principal', onclick: () => void abrirGrabar() }, 'Grabar'), verGrabaciones(undefined, () => ir('ajustes'))),
    h('section', { class: 'panel' }, h('h2', {}, 'Meta diaria'),
      opciones('Meta diaria', [5, 10, 15, 20, 30].map(v => ({ valor: v, texto: `${v} min` })), ajustes.meta, v => { ajustes.meta = v; guardarAjustes(); })),
    panelRecordatorio(),
    ...(puedeCuadros ? [panelTraspaso()] : []),
    panelRespaldo(),
  ];
}

function panelRecordatorio() {
  const hora = h('input', { type: 'time', class: 'hora', value: '19:00', 'aria-label': 'Hora del recordatorio' });
  const dice = h('p', { class: 'nota', role: 'status' }, puedeAvisar()
    ? 'El aviso llega después de esa hora, cuando el aparato lo permita, y solo si ese día no has tocado. El calendario es más puntual.'
    : 'Este navegador no deja avisar con la app cerrada, pero tu calendario sí puede hacerlo todos los días.');
  const avisos = puedeAvisar() && h('button', { onclick: async () => {
    if (avisos && avisos.dataset.si) { await apagarAviso(); pinta(''); dice.textContent = 'Listo, no te aviso más.'; return; }
    const falta = await encenderAviso(hora.value || '19:00');
    if (!falta) pinta(hora.value || '19:00');
    dice.textContent = falta === 'permiso' ? 'Falta el permiso. Toca el candado junto a la dirección y permite las notificaciones.'
      : falta ? 'Para avisarte con la app cerrada, primero instálala en este aparato. Mientras tanto, sirve el calendario.' : `Listo. Te aviso después de las ${hora.value}, si ese día no has tocado.`;
  } });
  function pinta(puesta: string) {
    if (puesta) hora.value = puesta;
    if (!avisos) return;
    avisos.textContent = puesta ? 'No avisarme más' : 'Avisarme';
    if (puesta) avisos.dataset.si = '1'; else delete avisos.dataset.si;
  }
  pinta('');
  void horaRecordatorio().then(pinta, () => {});
  hora.onchange = () => { if (avisos && avisos.dataset.si && hora.value) void encenderAviso(hora.value); };
  return h('section', { class: 'panel' }, h('h2', {}, 'Recordatorio'), h('p', {}, 'Todos los días, a la hora que te acomode.'),
    h('div', { class: 'acciones recordatorio' }, hora, avisos, h('button', { onclick: () => {
      const url = URL.createObjectURL(new Blob([calendario(hora.value || '19:00', location.href.split(/[?#]/)[0])], { type: 'text/calendar' }));
      h('a', { href: url, download: 'practicar-piano.ics' }).click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      dice.textContent = 'Abre el archivo que se descargó y tu calendario te recordará. Para quitarlo, borra ese evento.';
    } }, 'Agregar a mi calendario')), dice);
}

/** Lo que cambió, contado una vez. */
function tarjetaNovedades() {
  const t = h('section', { class: 'panel novedades' }, h('h2', {}, 'Novedades'), h('ul', {}, ...NOVEDADES.map(n => h('li', {}, n))),
    h('button', { onclick: () => { novedadesVistas(); t.remove(); } }, 'Entendido'));
  return t;
}


const afinacionEnPalabras = (c: number) => (Math.abs(c) < 6 ? 'Tu piano está afinado.' : `Tu piano está ${Math.abs(Math.round(c))} centésimas de semitono ${c < 0 ? 'bajo' : 'alto'}. Ya lo tengo en cuenta.`);

// ---------- El Oído ----------

async function quitarAvanzado() {
  ajustes.oido = 'clasico';
  guardarAjustes();
  microfono.soltarAvanzado();
  await avanzado.borrar();
  void ir('ajustes');
}

/** Cambia de Oído. El avanzado se descarga la primera vez y se mide en este aparato antes de dejarlo puesto. */
async function elegirOido(v: 'clasico' | 'avanzado') {
  if (v === ajustes.oido) return;
  const poner = () => { ajustes.oido = v; guardarAjustes(); };
  if (v === 'clasico') { poner(); microfono.soltarAvanzado(); return void ir('ajustes'); }
  const corte = new AbortController();
  const barra = h('i'), estado = h('p', { class: 'texto', role: 'status' }, 'Descargando…');
  mostrarHoja('final', h('h2', {}, 'Oído avanzado'), estado,
    h('div', { class: 'nivel-mic', 'aria-hidden': 'true' }, barra),
    h('div', { class: 'acciones' }, h('button', { onclick: () => hoja.close() }, 'Cancelar')));
  hoja.addEventListener('close', () => corte.abort(), { once: true });
  const cerrarCon = (titulo: string, texto: string, ...botones: HTMLElement[]) => mostrarHoja('final', h('h2', {}, titulo),
    h('p', { class: 'texto' }, texto), h('div', { class: 'acciones' }, ...botones));
  const entendido = () => h('button', { class: 'principal', onclick: () => hoja.close() }, 'Entendido');
  try {
    if (!(await avanzado.descargado())) {
      await avanzado.descargar(p => {
        barra.style.transform = `scaleX(${p})`;
        estado.textContent = `Descargando… ${Math.round(p * 100)} % de ${avanzado.MEGAS} MB`;
      }, corte.signal);
    }
    barra.style.transform = 'scaleX(1)';
    estado.textContent = 'Viendo si este aparato puede con él…';
    const { uso } = await microfono.cargarAvanzado();
    if (corte.signal.aborted) return void ir('ajustes');
    if (uso > avanzado.USO_MAXIMO) {
      microfono.soltarAvanzado();
      cerrarCon('Muy pesado para este aparato', 'El Oído avanzado llegaría tarde a las notas. Sigue el clásico.', entendido());
    } else {
      poner();
      cerrarCon('Oído avanzado listo', `Usa el ${Math.max(1, Math.round(uso * 100))} % de lo que puede este aparato. Queda guardado y funciona sin internet.`,
        h('button', { onclick: () => hoja.close() }, 'Después'), h('button', { class: 'principal', onclick: probarOido }, 'Probar mi Oído'));
    }
  } catch (e) {
    if (!corte.signal.aborted) {
      console.warn(e);
      cerrarCon('No pude activarlo', 'Revisa la conexión y prueba otra vez. Mientras, sigue el Oído clásico.', entendido());
    }
  }
  void ir('ajustes');
}

/** Con el cable si está puesto y es lo elegido; si no, con el micrófono. */
async function evaluarPiano() {
  if (ajustes.entrada !== 'microfono' && !midi.conectado) {
    await conectar();
    if (!midi.conectado) return avisar('No encuentro el piano por cable. Conéctalo, o elige «Micrófono» arriba.');
  }
  await evaluar({
    hoja, mostrar: mostrarHoja, version: `${VERSION.commit} ${VERSION.fecha}`, cable: ajustes.entrada === 'microfono' ? undefined : midi.texto, alTocar: f => { alTocarTecla = f; }, mostrarPiano: () => mostrarPiano(() => ir('ajustes')),
  });
}

async function abrirGrabar() {
  if (ajustes.entrada === 'midi' && !midi.conectado) await conectar();
  grabar({
    version: `${VERSION.commit} ${VERSION.fecha}`, porCable: f => { grabadora = f; }, avisar, alSalir: () => ir('ajustes'),
    preguntar: (titulo, texto, botones) => preguntar([h('h2', {}, titulo), h('p', { class: 'texto' }, texto)], botones),
  });
}

/** Muestra el volumen que llega y la nota que oye. */
async function probarOido() {
  const pide = h('p', { class: 'pide', role: 'status' }, 'Un momento…');
  const ayuda = h('p', { class: 'nota', style: 'margin:0 0 12px' }, 'Si la barra no se mueve al tocar, el micrófono no está oyendo.');
  const lienzo = h('canvas', { class: 'mini', style: 'height:130px' }), nivel = h('i');
  mostrarHoja('final', mascota('eco', 'hola'), h('h2', {}, 'Probar mi Oído'), pide, lienzo, h('div', { class: 'nivel-mic', 'aria-hidden': 'true' }, nivel), ayuda,
    h('div', { class: 'acciones' }, h('button', { class: 'principal', onclick: () => hoja.close() }, 'Listo')));
  let sigue = true;
  hoja.addEventListener('close', () => { sigue = false; microfono.apagar(); }, { once: true });
  const pintar = (t?: number) => dibujarTeclado(ajustarLienzo(lienzo), medirTeclas(ajustes.grave, ajustes.agudo, lienzo.clientWidth).teclas, 0, lienzo.clientHeight,
    new Map<number, Marca>(t === undefined ? [] : [[t, { color: COLOR[1] }]]), new Set(), false);
  pintar();
  microfono.apagar();
  try {
    // El clásico solo reconoce la nota que le piden.
    await microfono.encender({
      esperadas: () => (microfono.usaAvanzado() ? new Uint8Array() : new Uint8Array([60])),
      nota: t => { if (sigue) { pide.textContent = `Oí ${nombre(t)}`; pintar(t); } },
    });
  } catch (e) {
    console.warn(e);
    pide.textContent = 'No pude usar el micrófono';
    ayuda.textContent = 'Toca el candado junto a la dirección y permite el micrófono.';
    return;
  }
  if (!sigue) return microfono.apagar();
  pide.textContent = microfono.usaAvanzado() ? 'Toca cualquier tecla' : `Toca el ${cualEs(60)}`;
  if (!microfono.usaAvanzado()) { pintar(60); ayuda.textContent = `Es la tecla pintada. ${dondeEsta([60], true)}.`; }
  const medidor = () => { if (!sigue) return; nivel.style.transform = `scaleX(${microfono.nivel()})`; requestAnimationFrame(medidor); };
  medidor();
}

/** Pide unas teclas repartidas por el teclado y aprende cómo suenan. */
async function entrenar() {
  if (!(await escuchar(true))) return;
  const teclas = microfono.teclasDeEntrenamiento();
  let sigue = true;
  const cerrar = () => { sigue = false; hoja.close(); microfono.cancelarEntrenamiento(); microfono.apagar(); void ir('ajustes'); };
  const pide = h('p', { class: 'pide', role: 'status' });
  const ayuda = h('p', { class: 'nota', style: 'margin:0 0 12px' });
  const lienzo = h('canvas', { class: 'mini', style: 'height:130px' });
  const nivel = h('i');
  mostrarHoja('final', h('h2', {}, 'Entrenar mi Oído'), pide, ayuda, lienzo, h('div', { class: 'nivel-mic', 'aria-hidden': 'true' }, nivel),
    h('div', { class: 'acciones' }, h('button', { onclick: cerrar }, 'Cancelar')));
  const medidor = () => { if (!sigue) return; nivel.style.transform = `scaleX(${microfono.nivel()})`; requestAnimationFrame(medidor); };
  medidor();
  microfono.empezarEntrenamiento();
  for (const [i, t] of teclas.entries()) {
    pide.textContent = `Toca el ${cualEs(t)}`;
    ayuda.textContent = `${i + 1} de ${teclas.length}. ${dondeEsta([t], true)}. Una sola vez, con fuerza normal.`;
    const marcas = new Map<number, Marca>([[t, { color: COLOR[1] }]]);
    dibujarTeclado(ajustarLienzo(lienzo), medirTeclas(ajustes.grave, ajustes.agudo, lienzo.clientWidth).teclas, 0, lienzo.clientHeight, marcas, new Set(), false);
    await microfono.pedirTecla(t, () => { ayuda.textContent = 'Esa sonó distinta. Busca la tecla marcada.'; });
    if (!sigue) return;
  }
  microfono.guardarEntrenamiento();
  sigue = false;
  microfono.apagar();
  mostrarHoja('final', h('h2', {}, 'Listo, ya conozco tu piano'), h('p', { class: 'texto', style: 'margin-inline:auto' }, afinacionEnPalabras(ajustes.perfil[0])),
    h('div', { class: 'acciones' }, h('button', { class: 'principal', onclick: () => { hoja.close(); void ir('aprender'); } }, 'A tocar')));
}

// ---------- Entradas: MIDI, pantalla y teclado del PC ----------

function presionar(tono: number, fuerza: number, suena: boolean) {
  apretadas.add(tono);
  // Si el piano suena solo, la app calla, pero la grabación la necesita.
  sonarTecla(tono, fuerza, !suena);
  notaTocada(tono);
  (repintarMini as (() => void) | undefined)?.();
  alTocarTecla?.(tono);
  teclaEnActividad(tono);
}
function soltar(tono: number) {
  apretadas.delete(tono);
  notaSoltada(tono);
  callarTecla(tono);
  (repintarMini as (() => void) | undefined)?.();
}

const conectar = () => conectarMidi({
  // Al grabar, la app calla: el micrófono la oiría.
  presionar: (t, f) => { if (grabadora) return grabadora.tecla(t, f); octava(unaPedida(), t); presionar(t, ajustes.parejo ? 0.7 : f, ajustes.eco); },
  soltar: t => { grabadora?.tecla(t, 0); soltar(t); },
  pedal: bajo => {
    grabadora?.pedal(bajo);
    // Lo está pisando: ya no hace falta preguntarle.
    if (bajo && ajustes.pedal !== 'si') { ajustes.pedal = 'si'; guardarAjustes(); }
    sostener(bajo);
    pedalMovido(bajo);
  },
  estado: (texto, conectado) => {
    const estaba = midi.conectado;
    midi = { texto, conectado };
    cable.conectado = conectado;
    if (!conectado) { apretadas.clear(); soltarTodo(); sostener(false); pedalMovido(false); }
    const e = document.getElementById('estado-midi');
    const nuevo = estadoMidi();
    if (!conectado) nuevo.lastChild!.textContent = texto;
    e?.replaceWith(nuevo);
    if (estaba !== conectado) cambioCable(conectado);
  },
});
/** Se soltó el cable mientras tocaba: se detiene y lo dice, en vez de esperar notas que no llegarán. */
let sinCable = false;
function cambioCable(conectado: boolean) {
  if (conectado) {
    if (sinCable) avisar($('practica').hidden ? 'Piano conectado de nuevo.' : 'Piano conectado de nuevo. Toca «Seguir».');
    sinCable = false;
    return;
  }
  const tocaba = pausarSiToca();
  if (!tocaba && !enActividad()) return;
  sinCable = true;
  avisar('Se desconectó el piano. Revisa el cable: al enchufarlo te aviso.');
  // Quien había elegido el micrófono sigue con él.
  if (ajustes.entrada === 'microfono') { cortado = true; void recuperarOido(); }
}

const dedosEnPantalla = new Map<number, number>();
const lienzo = $('lienzo');
let arrastre: { x: number; total: number } | undefined;
lienzo.onpointermove = e => {
  if (!arrastre) return;
  const d = e.clientX - arrastre.x;
  arrastre = { x: e.clientX, total: arrastre.total + Math.abs(d) };
  moverPartitura(d);
};
lienzo.onpointerdown = e => {
  if (corrigiendo()) { arrastre = { x: e.clientX, total: 0 }; lienzo.setPointerCapture(e.pointerId); return; }
  const t = teclaEn(e.clientX, e.clientY);
  if (t === undefined) return;
  lienzo.setPointerCapture(e.pointerId);
  dedosEnPantalla.set(e.pointerId, t);
  presionar(t, 0.7, true);
};
lienzo.onpointerup = lienzo.onpointercancel = e => {
  if (arrastre) {
    if (arrastre.total < 8 && e.type === 'pointerup') corregirEn(e.clientX, e.clientY);
    arrastre = undefined;
    return;
  }
  const t = dedosEnPantalla.get(e.pointerId);
  if (t !== undefined) soltar(t);
  dedosEnPantalla.delete(e.pointerId);
};
const TECLAS_PC = 'KeyA KeyW KeyS KeyE KeyD KeyF KeyT KeyG KeyY KeyH KeyU KeyJ KeyK'.split(' ');
addEventListener('keydown', e => {
  const i = TECLAS_PC.indexOf(e.code);
  if (i >= 0 && !e.repeat && !e.ctrlKey && !e.metaKey && !$('practica').hidden && !hoja.open) presionar(60 + i, 0.7, true);
});
addEventListener('keyup', e => {
  const i = TECLAS_PC.indexOf(e.code);
  if (i >= 0) soltar(60 + i);
});
addEventListener('resize', () => repintarMini?.());
// Al girar, el iPhone avisa antes de acomodar la pantalla y lo dibujado queda estirado: se avisa otra vez cuando ya está.
new ResizeObserver(() => dispatchEvent(new Event('resize'))).observe(document.body);

sesionDeAudio(false);
await iniciarWasm();
dejarRegalo();
// Quien recién llega no necesita saber qué cambió.
if (!usuario.nombre && usuarios.length === 1) novedadesVistas();
revisar();
void anotarPractica().catch(() => {});
document.addEventListener('visibilitychange', () => { if (document.hidden) void anotarPractica().catch(() => {}); });
revisarTeclas();
pintarTeclas();
pintarUsuario();
// Canciones propias que ya no están. Si no se pudieron leer, no se olvida nada.
await Promise.race([new Promise(r => setTimeout(r, 1000)), importadas().then(mias => limpiarRepasos(clave => { const [id] = partes(clave); return incluida(id) || mias.some(c => c.id === id); }), () => {})]);
await fuentesListas();
await ir((trasActualizar() as Seccion | null) ?? 'aprender');
if (usuarios.length > 1 && !sessionStorage.getItem('elegido')) hojaUsuarios();
// Si el permiso ya está dado, conecta solo.
navigator.permissions?.query({ name: 'midi' as PermissionName }).then(p => { if (p.state === 'granted') void conectar(); }, () => {});
void navigator.storage?.persist?.();
requestAnimationFrame(cuadro);
// Lo deja cargado antes de la primera canción, desde el primer toque: antes, el audio nacería bloqueado.
if (ajustes.entrada === 'microfono' && ajustes.oido === 'avanzado') addEventListener('click', () => setTimeout(() => microfono.cargarAvanzado().catch(() => {}), 500), { once: true });
void vigilarVersion(() => !$('practica').hidden || enActividad() || enGrabar() || hoja.open, () => seccion);
