import type { Motor } from './wasm/motor.js';
import { activarAudio, clic, sonar, resonar } from './audio';
import { $, opciones } from './dom';
import { ajustes, guardarAjustes, sumarPractica } from './guardado';
import * as microfono from './microfono';
import { informar, type Informe } from './mejorar';
import { AVISO, JuezPedal, cambiosDeArmonia, type Cambio, type Cuenta } from './pedal';
import { botarToma, empezarToma, pausarToma, seguirToma, terminarToma, type Sonido } from './toma';
import { DORMIDO, QUIETO, despierta } from './vigilia';
import { Vista, type Aspecto } from './vista';

export const ESPERA = 0, RITMO = 1, ESCUCHA = 2;
/** Segundos para acomodar las manos antes de que la música parta, o siga tras una pausa. */
const ACOMODAR = 5;

export interface Resultado { puntaje: number; aciertos: number; precisas: number; perdidas: number; errores: number; compasDificil: number; pedal?: Cuenta; compases?: [seguidos: number, total: number]; informe?: Informe }
export interface Sesion {
  titulo: string; motor: Motor; modo: number; manos: number; velocidad: number;
  tramo?: [number, number];
  /** Repite el tramo sin fin. */
  bucle?: boolean;
  /** Qué se ve en una lección; en las canciones manda lo que elija el alumno. */
  aspecto?: Aspecto;
  /** Lectura: sin cascada ni teclas marcadas, y avisa si cada nota salió a la primera. */
  alLeer?(tono: number, bien: boolean): void;
  /** La app deja resonar lo que suena en ella, como con el pedal. */
  resuena?: boolean;
  /** Muestra el pedal del piano y si se cambia con cada compás. */
  pedal?: boolean;
  /** Leer sin detenerse: cuenta un compás, marca el pulso siempre y mira compases, no notas. */
  sinParar?: boolean;
  /** Pulsos por delante de la mano que se tapan, desde el primer acierto. */
  tapar?: number;
  /** La app toca lo que no practicas. */
  acompana: boolean;
  /** Si existe, se puede corregir qué mano toca cada nota. */
  alCorregir?(i: number): void;
  /** Errores de cada compás, al terminar o al salir a medias. */
  alMedir?(errores: number[], desde: number, hasta: number): void;
  /** Compás donde va, si sale paso a paso antes del final. */
  alDejar?(compas: number): void;
  /** Graba el audio y lo entrega al terminar, o al salir antes. */
  alGrabar?(sonido: Promise<Sonido | undefined>, entera: boolean): void;
  alTerminar(r: Resultado): void;
  alSalir(): void;
}

const vista = new Vista($<HTMLCanvasElement>('lienzo'));
const barra = document.querySelector<HTMLElement>('#avance i')!;
let s: Sesion | undefined;
let andando = false;
/** Segundos que la música sigue quieta mientras se acomodan las manos. */
let quieta = 0;
/** Se está mostrando la cuenta atrás. */
let acomodando = false;
let racha = 0;
let perdidasAntes = 0;
let posAntes = 0;
let sinGuardar = 0;
let pulsos = new Float64Array() as Float64Array;
let compases = new Float64Array() as Float64Array;
/** Cuándo tocó algo por última vez, en segundos. */
let ultimoToque = 0;

function elegirVista() {
  $('vista').replaceChildren(opciones('Vista', [{ valor: 'partitura' as const, texto: 'Partitura' }, { valor: 'cascada' as const, texto: 'Cascada' }], vista.aspecto.vista, v => {
    vista.aspecto = { ...vista.aspecto, vista: v };
    if (!s?.aspecto) {
      ajustes.vista = v;
      guardarAjustes();
    }
    vista.medir();
  }));
}

/** El Oído cambió a mitad de camino. */
export const ajustarRetraso = () => s?.motor.poner_retraso(microfono.activo() ? microfono.retraso() : 0);

export function practicar(nueva: Sesion) {
  if (s && s.motor !== nueva.motor) s.motor.free();
  s = nueva;
  // Con micrófono no: la resonancia de la app se confundiría con el piano.
  resonar(!!s.resuena && (s.modo === ESCUCHA || !microfono.activo()));
  medida = false;
  $('pie').hidden = true;
  const m = s.motor;
  m.ajustar_piano(ajustes.grave, ajustes.agudo);
  m.quitar_repeticion();
  m.configurar(s.modo, s.manos);
  m.poner_velocidad(s.velocidad);
  m.poner_retraso(microfono.activo() ? microfono.retraso() : 0);
  if (s.sinParar) m.sin_parar();
  if (s.tramo) s.bucle ? m.repetir(...s.tramo) : m.tramo(...s.tramo);
  else m.reiniciar();
  pulsos = m.pulsos();
  compases = m.compases();
  armonias = s.pedal && s.modo !== ESCUCHA ? cambiosDeArmonia(m.notas(), compases) : undefined;
  estrenarJuez();
  const usadas = m.notas().reduce((a, v, i) => (i % 4 === 3 ? a | v : a), 0);
  const mano = ['', 'derecha', 'izquierda'];
  const partes = [
    s.sinParar ? 'Sin parar' : s.modo === ESCUCHA ? 'Escucha y mira' : s.modo === ESPERA ? 'Paso a paso' : 'A tiempo',
    s.modo !== ESCUCHA && usadas === 3 && s.manos !== 3 && (s.acompana ? `tú la ${mano[s.manos]}, la app la ${mano[3 - s.manos]}` : `solo la ${mano[s.manos]}`),
    m.octava() !== 0 && `${Math.abs(m.octava())} octava${Math.abs(m.octava()) > 1 ? 's' : ''} más ${m.octava() > 0 ? 'arriba' : 'abajo'}`,
    s.tramo && `compases ${s.tramo[0] + 1} a ${s.tramo[1]}`,
  ];
  $('titulo').textContent = s.titulo;
  $('subtitulo').textContent = partes.filter(Boolean).join(' · ');
  corregir(false);
  $('corregir').hidden = !s.alCorregir;
  $('app').hidden = true;
  $('practica').hidden = false;
  racha = perdidasAntes = enredo = calladas = 0;
  $('conteo').textContent = '';
  posAntes = m.posicion();
  $('racha').textContent = $('cuenta').textContent = '';
  vista.aspecto = s.aspecto ?? { vista: ajustes.vista, nombres: ajustes.nombres, nombresTeclas: ajustes.nombres, dedos: ajustes.dedos };
  elegirVista();
  $('vista').hidden = !!s.alLeer || !!s.sinParar;
  tropiezos = 0;
  falladas.clear();
  vista.cargar(m);
  mostrarVelocidad();
  botarToma();
  empezar();
  partirToma();
}

function partirToma() {
  const si = !!s!.alGrabar && s!.modo !== ESCUCHA;
  if (si) empezarToma();
  // El silencio de la cuenta atrás no se graba.
  if (quieta) pausarToma();
  $('grabando').textContent = si ? 'Grabando' : '';
}
function entregarToma(entera: boolean) {
  if (s?.alGrabar && s.modo !== ESCUCHA) s.alGrabar(terminarToma(entera), entera);
}

function mostrarVelocidad() {
  s!.motor.poner_velocidad(s!.velocidad);
  $('velocidad').textContent = `${Math.round(s!.velocidad * 100)}%`;
  $('metronomo').setAttribute('aria-pressed', String(ajustes.metronomo));
}

export function pausar() {
  andando = acomodando = false;
  quieta = 0;
  $('conteo').textContent = '';
  pausarToma();
  callarTecla();
  $('practica').classList.remove('tocando');
  $('tocar').textContent = 'Seguir';
  despierta(false);
  if (sinGuardar) sumarPractica(sinGuardar);
  sinGuardar = 0;
}

/** Se perdió el piano: se detiene lo que estaba tocando. */
export function pausarSiToca() {
  if (!s || !andando || s.modo === ESCUCHA) return false;
  pausar();
  return true;
}

function corregir(si: boolean) {
  vista.corrigiendo = si ? 0 : undefined;
  $('corregir').setAttribute('aria-pressed', String(si));
  $('ayuda-corregir').hidden = !si;
}
$('corregir').onclick = () => {
  const si = vista.corrigiendo === undefined;
  if (si) pausar();
  corregir(si);
};
export const corrigiendo = () => vista.corrigiendo !== undefined;
export const moverPartitura = (px: number) => vista.mover(px);
export function corregirEn(x: number, y: number) {
  const i = vista.notaEn(x, y);
  if (i < 0 || !s) return;
  s.motor.cambiar_mano(i);
  s.alCorregir?.(i);
  vista.cargar(s.motor);
}

function empezar() {
  corregir(false);
  activarAudio();
  andando = true;
  // Leyendo sin parar ya hay un compás de cuenta, y paso a paso la música espera.
  acomodando = s!.modo === RITMO && !s!.sinParar;
  quieta = acomodando ? Math.max(0, ACOMODAR - porPartir()) : 0;
  if (!quieta) seguirToma();
  $('practica').classList.add('tocando');
  $('tocar').textContent = 'Pausa';
  ultimoToque = esperaDesde = ahoraMismo();
  despierta(true);
}

/** Segundos hasta el primer compás; cero si ya pasó. */
const porPartir = () => Math.max(0, ((s!.tramo ? compases[s!.tramo[0]] : 0) - s!.motor.posicion()) / s!.velocidad);
/** La cuenta atrás, en grande: 5, 4, 3, 2, 1. Los últimos segundos ya corren con el pulso. Devuelve lo que avanza la música. */
function acomodar(dt: number) {
  const corre = Math.max(0, dt - quieta), estaba = quieta;
  quieta = Math.max(0, quieta - dt);
  if (estaba && !quieta) seguirToma();
  const faltan = Math.ceil(quieta + Math.max(0, porPartir() - corre) - 0.001), texto = faltan > 0 ? String(faltan) : '';
  if ($('conteo').textContent !== texto) $('conteo').textContent = texto;
  acomodando = faltan > 0;
  return corre;
}

let medida = false;
/** Entrega una sola vez los errores de lo tocado. Repitiendo en bucle no se distingue lo que ya mejoró. */
function medir() {
  if (!s?.alMedir || medida || s.bucle || s.modo === ESCUCHA) return;
  medida = true;
  const m = s.motor;
  if (!m.aciertos()) return;
  const [desde, fin] = s.tramo ?? [0, compases.length - 1];
  const llego = m.terminado() ? fin : Math.min(fin, compases.findLastIndex(c => c <= m.posicion()));
  if (llego > desde) s.alMedir([...m.errores_por_compas()], desde, llego);
}

function dejar() {
  if (!s?.alDejar || s.modo !== ESPERA || !s.motor.aciertos() || s.motor.terminado()) return;
  // Desde la primera nota sin tocar: la posición puede ir un segundo atrás de quien se adelanta.
  const notas = s.motor.notas(), estados = s.motor.estados(), [desde] = s.tramo ?? [0];
  const i = estados.findIndex((e, k) => e === 0 && (notas[k * 4 + 3] & s!.manos) > 0 && notas[k * 4 + 1] >= compases[desde] - 0.01);
  if (i < 0) return;
  const va = compases.findLastIndex(c => c <= notas[i * 4 + 1] + 0.01);
  if (va > desde) s.alDejar(va);
}

/** Muestra de nuevo las secciones y libera la canción. */
export function cerrarPractica() {
  pausar();
  botarToma();
  s?.motor.free();
  s = undefined;
  resonar(false);
  $('practica').hidden = true;
  $('app').hidden = false;
}

const cambiarVelocidad = (d: number) => { s!.velocidad = Math.min(1.5, Math.max(0.3, Math.round((s!.velocidad + d) * 10) / 10)); mostrarVelocidad(); };
$('lento').onclick = () => cambiarVelocidad(-0.1);
$('rapido').onclick = () => cambiarVelocidad(0.1);
$('metronomo').onclick = () => { ajustes.metronomo = !ajustes.metronomo; guardarAjustes(); mostrarVelocidad(); };
$('volver').onclick = () => { medir(); dejar(); entregarToma(false); const salir = s!.alSalir; cerrarPractica(); salir(); };
$('reiniciar').onclick = () => { callarTecla(); medir(); medida = false; s!.motor.reiniciar(); falladas.clear(); estrenarJuez(); racha = 0; posAntes = s!.motor.posicion(); empezar(); partirToma(); };
$('pausa-flotante').onclick = pausar;
$('tocar').onclick = () => (andando ? pausar() : empezar());
document.addEventListener('visibilitychange', () => { if (document.hidden && s) { dejar(); pausar(); } });

/** Avisa cuando va muy bien (cada diez seguidas), cuando algo se enredó (cuatro errores seguidos) o cuando no halla la tecla. */
let reaccion: ((que: 'racha' | 'enredo' | 'perdido' | 'tecla' | 'nada', n: number, tonos?: number[]) => void) | undefined;
/** Segundos esperando una nota antes de decir dónde está. */
const PEGADO = 9;
/** Desde cuándo espera la nota de ahora, y si ya se dijo cuál es. */
let esperaDesde = 0, dicha = false;
function decirTecla() {
  const tonos = [...s!.motor.esperadas()];
  if (!tonos.length) return;
  dicha = true;
  reaccion?.('tecla', tonos.length, tonos);
}
function callarTecla() {
  if (dicha) reaccion?.('nada', 0);
  dicha = false;
}
/** La nota que espera paso a paso, si es una sola. */
export const unaPedida = () => { const e = s && andando && s.modo === ESPERA ? s.motor.esperadas() : []; return e.length === 1 ? e[0] : undefined; };
/** Parte de nuevo, por si cambió el piano. */
export const desdeElPrincipio = () => { if (s) practicar(s); };
export const masLento = () => { if (s) cambiarVelocidad(-0.1); };
export const siReacciona = (f: typeof reaccion) => { reaccion = f; };
let enredo = 0;
/** Notas seguidas que pasaron sin tocar. */
let calladas = 0;

/** Notas que se tocaron mal al menos una vez, para decir al final qué practicar. */
const falladas = new Set<number>();
function anotarFalla(tono: number) {
  const m = s!.motor, piden = [...m.esperadas()];
  if (s!.modo !== ESPERA || !piden.length) return;
  const cual = piden.reduce((a, t) => (Math.abs(t - tono) < Math.abs(a - tono) ? t : a)), notas = m.notas();
  const i = m.estados().findIndex((e, k) => e === 0 && notas[k * 4] === cual && (notas[k * 4 + 3] & s!.manos) > 0 && (!s!.tramo || notas[k * 4 + 1] >= compases[s!.tramo[0]] - 0.01));
  if (i >= 0) falladas.add(i);
}
/** Errores en la nota que toca ahora. Leyendo, al segundo se destapa y se marca la tecla. */
let tropiezos = 0;
/** Nota tocada por el alumno, desde cualquier entrada. */
export function notaTocada(tono: number) {
  ultimoToque = ahoraMismo();
  vista.presionadas.add(tono);
  // Acomodando las manos, una tecla pisada no es un error.
  if (!s || !andando || quieta) return;
  const r = s.motor.tocar(tono);
  if (r === 3) return;
  if (r) { s.alLeer?.(tono, !tropiezos); mirarPie(tono); } else anotarFalla(tono);
  tropiezos = r ? 0 : tropiezos + 1;
  racha = r ? racha + 1 : 0;
  enredo = r ? 0 : enredo + 1;
  if (r) { calladas = 0; callarTecla(); }
  // Paso a paso la música espera: ir más lento no ayuda, saber cuál es la tecla sí.
  if (enredo === 4) { enredo = 0; s.modo === ESPERA ? decirTecla() : reaccion?.(s.sinParar ? 'perdido' : 'enredo', 4); }
  if (racha && racha % 10 === 0) {
    reaccion?.('racha', racha);
    const e = $('racha');
    e.classList.remove('salta');
    void e.offsetWidth; // reinicia la animación
    e.classList.add('salta');
  }
  vista.destello(tono, r > 0, racha);
}
/** Notas que el oído debe buscar ahora. */
export const porOir = () => (s && andando && s.modo !== ESCUCHA ? s.motor.cercanas() : new Uint8Array());
export const yaAcertadas = () => (s && andando && s.modo !== ESCUCHA ? s.motor.acertadas_cerca() : new Uint8Array());
export const notaSoltada = (tono: number) => void vista.presionadas.delete(tono);
export const soltarTodo = () => vista.presionadas.clear();
export const teclaEn = (x: number, y: number) => vista.teclaEn(x, y);

function marcarPulsos(pos: number) {
  if (pos < posAntes) posAntes = pos; // volvió al inicio del tramo
  const inicio = s!.tramo ? compases[s!.tramo[0]] : 0;
  // En modo a tiempo la cuenta previa suena siempre.
  if (ajustes.metronomo || s!.sinParar || (s!.modo === RITMO && pos < inicio)) {
    const paso = pulsos.length > 1 ? pulsos[1] - pulsos[0] : 0.6;
    for (let k = -8; k < 0; k++) if (k * paso > posAntes && k * paso <= pos) clic(!!s!.sinParar && -k === porCompas());
    for (const p of pulsos) {
      if (p > pos) break;
      if (p > posAntes) clic(compases.some(c => Math.abs(c - p) < 0.01));
    }
  }
  posAntes = pos;
}

let juez = new JuezPedal();
let pieAbajo = false;
let ultimoCompas = -1;
/** Por compás, si cambia la armonía. Solo en las lecciones de pedal. */
let armonias: boolean[] | undefined;
function estrenarJuez() {
  juez = new JuezPedal();
  juez.pisar(pieAbajo, ahoraMismo());
  ultimoCompas = -1;
  avisarPie();
}
const ahoraMismo = () => performance.now() / 1000;
function avisarPie(c?: Cambio) {
  $('pie').dataset.cambio = c ?? '';
  $('pie-dice').textContent = c ? AVISO[c] : 'Pedal';
}
/** El pie pisó o soltó. Se muestra desde la primera vez que el piano lo manda. */
export function pedalMovido(bajo: boolean) {
  pieAbajo = bajo;
  $('pie').classList.toggle('abajo', bajo);
  if (!armonias) return;
  if (bajo) $('pie').hidden = false;
  const c = juez.pisar(bajo, ahoraMismo());
  if (c && andando) avisarPie(c);
}
/** Al acertar la primera nota de un compás, mira qué hizo el pie. */
function mirarPie(tono: number) {
  if (!armonias) return;
  const notas = s!.motor.notas(), estados = s!.motor.estados();
  let inicio = -1;
  for (let i = 0; i < estados.length; i++) if (estados[i] === 1 && notas[i * 4] === tono) inicio = Math.max(inicio, notas[i * 4 + 1]);
  const k = compases.findLastIndex(c => c <= inicio + 0.01);
  if (k < 0 || k === ultimoCompas) return;
  // Un compás que empieza en silencio o con una nota que viene de antes no dice cuándo cambiar.
  const alInicio = inicio - compases[k] < ((compases[k + 1] ?? Infinity) - compases[k]) * 0.25;
  const c = juez.compas(ahoraMismo(), alInicio && k === ultimoCompas + 1 && armonias[k], vista.presionadas.size > 1);
  ultimoCompas = k;
  if (c) avisarPie(c);
}

/** Pulsos de un compás. */
const porCompas = () => pulsos.filter(p => p < compases[1] - 0.01).length;
/** La cuenta previa, en grande: 1, 2, 3, 4. */
function contar(pos: number) {
  const paso = pulsos.length > 1 ? pulsos[1] - pulsos[0] : 0.6, n = porCompas(), va = Math.floor(pos / paso + 0.001) + n + 1;
  const texto = pos < 0 && va >= 1 ? String(va) : '';
  if ($('conteo').textContent !== texto) $('conteo').textContent = texto;
}
/** Un compás se siguió si salió al menos la mitad. Solo cuenta los que ya pasaron. */
function seguidos(m: Motor, hasta = Infinity): [number, number] {
  const c = m.compases_seguidos();
  let [bien, total] = [0, 0];
  for (let i = 0; i < c.length; i += 3) if ((compases[c[i] + 1] ?? 0) <= hasta) { total++; if (c[i + 2] * 2 >= c[i + 1]) bien++; }
  return [bien, total];
}

let antes = 0;
export function cuadro(ahora: number) {
  const dt = Math.min((ahora - antes) / 1000, 0.1);
  antes = ahora;
  requestAnimationFrame(cuadro);
  if (!s) return;
  const m = s.motor;
  if (andando) {
    m.avanzar(acomodando ? acomodar(dt) : dt);
    const tarde = juez.revisar(ahoraMismo());
    if (tarde) avisarPie(tarde);
    if (s.modo !== ESCUCHA) {
      const quieto = ahoraMismo() - ultimoToque;
      if (quieto < QUIETO) sinGuardar += dt;
      else if (quieto > DORMIDO) pausar(); // se fue: que la pantalla se pueda apagar
    }
    if (!m.esperando()) esperaDesde = ahoraMismo();
    // Leyendo no: encontrarla es el ejercicio.
    else if (s.modo === ESPERA && !s.alLeer && !dicha && ahoraMismo() - Math.max(esperaDesde, ultimoToque) > PEGADO) decirTecla();
    const auto = m.sacar_automaticas();
    if (s.acompana || s.modo === ESCUCHA) for (let i = 0; i < auto.length; i += 3) sonar(auto[i], auto[i + 1], (s.modo === ESCUCHA ? 0.7 : 0.5) * auto[i + 2]);
    marcarPulsos(m.posicion());
    if (m.perdidas() > perdidasAntes) {
      racha = 0;
      calladas += m.perdidas() - perdidasAntes;
      if (s.sinParar && calladas >= 4) { calladas = 0; reaccion?.('perdido', 4); }
    }
    if (s.sinParar) contar(m.posicion());
    perdidasAntes = m.perdidas();
    $('racha').textContent = racha >= 5 ? `${racha} seguidas` : '';
    $('cuenta').textContent = s.modo === ESCUCHA ? '' : s.sinParar ? (([b, t]) => (t ? `${b} de ${t} compases` : ''))(seguidos(m, m.posicion())) : `${m.aciertos()} bien, ${m.errores() + m.perdidas()} mal`;
    if (m.terminado()) {
      entregarToma(true);
      pausar();
      medir();
      const errores = [...m.errores_por_compas()], puntaje = Math.round(m.puntaje());
      if (s.modo === RITMO) m.estados().forEach((e, i) => { if (e === 2) falladas.add(i); });
      s.alTerminar({
        puntaje, aciertos: m.aciertos(), precisas: m.precisas(), perdidas: m.perdidas(), errores: m.errores(),
        compasDificil: errores.some(Boolean) ? errores.indexOf(Math.max(...errores)) + 1 : 0,
        pedal: armonias && juez.cuenta,
        compases: s.sinParar ? seguidos(m) : undefined,
        informe: s.modo === ESCUCHA ? undefined : informar(m, { modo: s.modo, manos: s.manos, velocidad: s.velocidad, falladas, leyendo: vista.aspecto.vista === 'partitura', puntaje }),
      });
      if (!s) return;
    }
  }
  vista.dibujar(m, { guiar: s.modo === ESPERA, manos: s.manos, modo: s.modo, dt, sinSoplar: !!s.sinParar || (!!s.alLeer && tropiezos < 2), desfases: s.modo === RITMO && !s.sinParar, acomoda: acomodando ? Math.max(m.posicion(), s.tramo ? compases[s.tramo[0]] : 0) : undefined, tapar: tropiezos < 2 && s.motor.aciertos() ? s.tapar : undefined });
  const [a, b] = s.tramo ? [compases[s.tramo[0]], compases[s.tramo[1]]] : [0, compases[compases.length - 1]];
  barra.style.transform = `scaleX(${Math.min(1, Math.max(0, (m.posicion() - a) / (b - a)))})`;
}
