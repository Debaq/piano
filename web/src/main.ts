import '@fontsource-variable/bricolage-grotesque';
import './style.css';
import iniciarWasm, { Motor } from './wasm/motor.js';
import { activarAudio, presionar as sonarTecla, soltar as callarTecla, sonar } from './audio';
import { conectarMidi, hayMidi } from './midi';
import { anotar, importadas, importar, mejor, quitar } from './guardado';
import { CATALOGO, type Pieza } from './catalogo';
import { Vista, dibujarPortada } from './vista';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const textos = import.meta.glob<string>('./canciones/*.txt', { query: '?raw', import: 'default', eager: true });
const midis = import.meta.glob<string>('./canciones/*.mid', { query: '?url', import: 'default', eager: true });

const ESPERA = 0, RITMO = 1, ESCUCHA = 2;
const vista = new Vista($<HTMLCanvasElement>('lienzo'));
let motor: Motor | undefined;
let actual = { id: '', nombre: '' };
let modo = ESPERA;
let manos = 3;
let velocidad = 1;
let andando = false;
let racha = 0;
let perdidasAntes = 0;
let vigilia: WakeLockSentinel | undefined;

// ---------- Inicio ----------

async function abrirIncluida(id: string): Promise<Motor> {
  const texto = textos[`./canciones/${id}.txt`];
  if (texto) return Motor.desde_texto(texto);
  const r = await fetch(midis[`./canciones/${id}.mid`]);
  return Motor.desde_midi(new Uint8Array(await r.arrayBuffer()), id === 'elisa' ? 0.5 : 0);
}

const estrellas = (p: number) => (p >= 95 ? 3 : p >= 80 ? 2 : p >= 50 ? 1 : 0);
const dibujoEstrellas = (p: number) => '★'.repeat(estrellas(p)) + '☆'.repeat(3 - estrellas(p));
const portadas = new Map<string, Float64Array>();

async function ponerPortada(lienzo: HTMLCanvasElement, pieza: Pieza, abrir: () => Motor | Promise<Motor>) {
  let notas = portadas.get(pieza.id);
  if (!notas) {
    const m = await abrir();
    notas = m.notas();
    m.free();
    portadas.set(pieza.id, notas);
  }
  dibujarPortada(lienzo, notas, pieza.tono);
}

function tarjeta(pieza: Pieza, abrir: () => Motor | Promise<Motor>, borrable = false) {
  const div = document.createElement('div');
  div.className = 'cancion';
  const b = document.createElement('button');
  b.className = 'abrir';
  const portada = document.createElement('canvas');
  const ficha = document.createElement('span');
  ficha.className = 'ficha';
  const [n, a] = [document.createElement('b'), document.createElement('small')];
  n.textContent = pieza.nombre;
  a.textContent = pieza.autor;
  ficha.append(n, a);
  b.append(portada, ficha);
  b.onclick = async () => entrar(pieza.id, pieza.nombre, await abrir());
  div.append(b);
  ponerPortada(portada, pieza, abrir).catch(e => console.warn(pieza.id, e));
  const puntaje = mejor(pieza.id);
  if (puntaje >= 0) {
    const e = document.createElement('span');
    e.className = 'estrellas';
    e.textContent = `${dibujoEstrellas(puntaje)} ${puntaje}%`;
    div.append(e);
  }
  if (borrable) {
    const q = document.createElement('button');
    q.className = 'quitar';
    q.textContent = 'Quitar';
    q.onclick = async () => {
      if (q.textContent === 'Quitar') q.textContent = '¿Seguro?';
      else { await quitar(pieza.id); await listar(); }
    };
    div.append(q);
  }
  return div;
}

async function listar() {
  const mias = await importadas().catch(() => []);
  const grupos: [string, HTMLElement[]][] = CATALOGO.map(([t, piezas]) => [t, piezas.map(p => tarjeta(p, () => abrirIncluida(p.id)))]);
  grupos.push(['Tus archivos', mias.map((c, i) =>
    tarjeta({ id: c.id, nombre: c.nombre, autor: 'Archivo MIDI', tono: (i * 67 + 200) % 360 }, () => Motor.desde_midi(c.bytes, 0), true))]);
  $('listas').replaceChildren(...grupos.filter(g => g[1].length).map(([titulo, filas]) => {
    const s = document.createElement('section');
    const h = document.createElement('h2');
    const l = document.createElement('div');
    h.textContent = titulo;
    l.className = 'lista';
    l.append(...filas);
    s.append(h, l);
    return s;
  }));
}

$<HTMLInputElement>('archivo').onchange = async e => {
  const campo = e.target as HTMLInputElement;
  const f = campo.files?.[0];
  campo.value = '';
  if (!f) return;
  try {
    const bytes = new Uint8Array(await f.arrayBuffer());
    Motor.desde_midi(bytes, 0).free();
    await importar({ id: crypto.randomUUID(), nombre: f.name.replace(/\.midi?$/i, ''), bytes });
    $('aviso').textContent = '';
    await listar();
  } catch (err) {
    $('aviso').textContent = `No se pudo abrir ${f.name}. ${err}`;
  }
};

const eco = $<HTMLInputElement>('eco');
eco.checked = localStorage.getItem('eco') === '1';
eco.onchange = () => localStorage.setItem('eco', eco.checked ? '1' : '0');

// ---------- Práctica ----------

function entrar(id: string, nombre: string, m: Motor) {
  activarAudio();
  motor?.free();
  motor = m;
  actual = { id, nombre };
  velocidad = 1;
  const notas = m.notas();
  const usadas = notas.reduce((a, v, i) => (i % 4 === 3 ? a | v : a), 0);
  manos = usadas;
  for (const b of $('manos').querySelectorAll('button')) b.disabled = (Number(b.dataset.v) & usadas) !== Number(b.dataset.v);
  const n = m.compases().length - 1;
  for (const s of ['desde', 'hasta']) {
    $(s).replaceChildren(...Array.from({ length: n }, (_, i) => new Option(String(i + 1), String(i + 1))));
  }
  $<HTMLSelectElement>('hasta').value = String(n);
  $('titulo').textContent = nombre;
  $('inicio').hidden = true;
  $('practica').hidden = false;
  vista.cargar(m);
  configurar();
}

function configurar() {
  racha = 0;
  $('racha').textContent = $('cuenta').textContent = '';
  motor!.configurar(modo, manos);
  pausar();
  refrescar();
}

function refrescar() {
  for (const [id, v] of [['modo', modo], ['manos', manos]] as const) {
    for (const b of $(id).querySelectorAll('button')) b.setAttribute('aria-pressed', String(Number(b.dataset.v) === v));
  }
  motor!.poner_velocidad(velocidad);
  $('velocidad').textContent = `${Math.round(velocidad * 100)}%`;
}

function pausar() {
  andando = false;
  $('tocar').textContent = 'Empezar';
  void vigilia?.release();
  vigilia = undefined;
}

async function empezar() {
  activarAudio();
  andando = true;
  $('tocar').textContent = 'Pausa';
  vigilia = await navigator.wakeLock?.request('screen').catch(() => undefined);
}

function salir() {
  pausar();
  $('practica').hidden = true;
  $('inicio').hidden = false;
  void listar();
}

function ponerTramo(desde: number, hasta: number) {
  const total = motor!.compases().length - 1;
  $<HTMLSelectElement>('desde').value = String(desde);
  $<HTMLSelectElement>('hasta').value = String(hasta);
  if (desde === 1 && hasta === total) motor!.quitar_repeticion();
  else motor!.repetir(desde - 1, hasta);
}

for (const b of $('modo').querySelectorAll('button')) b.onclick = () => { modo = Number(b.dataset.v); configurar(); };
for (const b of $('manos').querySelectorAll('button')) b.onclick = () => { manos = Number(b.dataset.v); configurar(); };
$('lento').onclick = () => { velocidad = Math.max(0.3, velocidad - 0.1); refrescar(); };
$('rapido').onclick = () => { velocidad = Math.min(1.5, velocidad + 0.1); refrescar(); };
for (const s of ['desde', 'hasta'] as const) {
  $(s).onchange = () => {
    let [a, b] = ['desde', 'hasta'].map(x => Number($<HTMLSelectElement>(x).value));
    if (a > b) s === 'desde' ? (b = a) : (a = b);
    ponerTramo(a, b);
  };
}
$('volver').onclick = salir;
$('reiniciar').onclick = () => motor!.reiniciar();
$('tocar').onclick = () => (andando ? pausar() : void empezar());

function terminar() {
  pausar();
  const m = motor!;
  if (modo === ESCUCHA) return m.reiniciar();
  const puntaje = Math.round(m.puntaje());
  const errores = [...m.errores_por_compas()];
  if (manos === 3 || $('manos').querySelector('button:disabled')) anotar(actual.id, puntaje);
  $('final-titulo').textContent = actual.nombre;
  $('final-estrellas').textContent = dibujoEstrellas(puntaje);
  $('final-puntaje').textContent = `${puntaje}%`;
  $('final-detalle').textContent = modo === RITMO
    ? `${m.aciertos()} aciertos (${m.precisas()} justo a tiempo), ${m.perdidas()} sin tocar, equivocadas: ${m.errores()}`
    : `${m.aciertos()} notas, equivocadas: ${m.errores()}`;
  // Ofrece repetir el compás más difícil junto con el anterior.
  const peor = errores.indexOf(Math.max(...errores)) + 1;
  const tramo = $('final-tramo');
  tramo.hidden = !errores.some(Boolean);
  const desde = Math.max(1, peor - 1);
  tramo.textContent = desde === peor ? `Practicar compás ${peor}` : `Practicar compases ${desde} y ${peor}`;
  tramo.onclick = () => { $<HTMLDialogElement>('final').close(); ponerTramo(desde, peor); void empezar(); };
  $<HTMLDialogElement>('final').showModal();
}
$('final-otra').onclick = () => { $<HTMLDialogElement>('final').close(); motor!.reiniciar(); void empezar(); };
$('final-volver').onclick = () => { $<HTMLDialogElement>('final').close(); salir(); };
$('final').addEventListener('cancel', () => motor!.reiniciar());

// ---------- Teclas: MIDI, pantalla y teclado del PC ----------

function presionar(tono: number, fuerza: number, suena: boolean) {
  vista.presionadas.add(tono);
  if (suena) sonarTecla(tono, fuerza);
  if (!motor || !andando || $('practica').hidden) return;
  const r = motor.tocar(tono);
  if (r === 3) return;
  racha = r ? racha + 1 : 0;
  vista.destello(tono, r > 0);
}

function soltar(tono: number) {
  vista.presionadas.delete(tono);
  callarTecla(tono);
}

const conectar = () => conectarMidi({
  presionar: (t, f) => presionar(t, f, eco.checked),
  soltar,
  estado: (texto, conectado) => {
    $('estado-midi').textContent = texto;
    $('estado-midi').classList.toggle('listo', conectado);
    $('conectar').hidden = conectado || !hayMidi;
    if (!conectado) vista.presionadas.clear();
  },
});
$('conectar').onclick = conectar;

const dedos = new Map<number, number>();
const lienzo = $('lienzo');
lienzo.onpointerdown = e => {
  const t = vista.teclaEn(e.clientX, e.clientY);
  if (t === undefined) return;
  lienzo.setPointerCapture(e.pointerId);
  dedos.set(e.pointerId, t);
  presionar(t, 0.7, true);
};
lienzo.onpointerup = lienzo.onpointercancel = e => {
  const t = dedos.get(e.pointerId);
  if (t !== undefined) soltar(t);
  dedos.delete(e.pointerId);
};

const TECLAS_PC = 'KeyA KeyW KeyS KeyE KeyD KeyF KeyT KeyG KeyY KeyH KeyU KeyJ KeyK'.split(' ');
addEventListener('keydown', e => {
  const i = TECLAS_PC.indexOf(e.code);
  if (i >= 0 && !e.repeat && !e.ctrlKey && !e.metaKey && !$('practica').hidden) presionar(60 + i, 0.7, true);
});
addEventListener('keyup', e => {
  const i = TECLAS_PC.indexOf(e.code);
  if (i >= 0) soltar(60 + i);
});
document.addEventListener('visibilitychange', () => { if (document.hidden && motor) pausar(); });

// ---------- Ciclo ----------

let antes = 0;
const barra = document.querySelector<HTMLElement>('#avance i')!;
function cuadro(ahora: number) {
  const dt = Math.min((ahora - antes) / 1000, 0.1);
  antes = ahora;
  if (motor && !$('practica').hidden) {
    if (andando) {
      motor.avanzar(dt);
      const auto = motor.sacar_automaticas();
      for (let i = 0; i < auto.length; i += 2) sonar(auto[i], auto[i + 1], 0.55);
      if (motor.perdidas() > perdidasAntes) racha = 0;
      perdidasAntes = motor.perdidas();
      $('racha').textContent = racha >= 5 ? `${racha} seguidas` : '';
      $('cuenta').textContent = modo === ESCUCHA ? '' : `${motor.aciertos()} bien, ${motor.errores() + motor.perdidas()} mal`;
      if (motor.terminado()) terminar();
    }
    vista.dibujar(motor, modo === ESPERA, dt);
    barra.style.transform = `scaleX(${vista.avance(motor.posicion())})`;
  }
  requestAnimationFrame(cuadro);
}

await iniciarWasm();
await Promise.all([listar(), document.fonts.load('600 16px "Bricolage Grotesque Variable"')]);
$('estado-midi').textContent = hayMidi ? '' : 'Este navegador no recibe MIDI. Usa Chrome en Android o PC.';
$('conectar').hidden = !hayMidi;
// Si el permiso ya está dado, conecta solo.
navigator.permissions?.query({ name: 'midi' as PermissionName }).then(p => { if (p.state === 'granted') void conectar(); }, () => {});
requestAnimationFrame(cuadro);
