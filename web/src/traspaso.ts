// Pasar el avance a otro aparato: uno muestra una tira de QR en el atril y el otro la lee con la cámara.
// Sin internet ni servidor. Qué se lleva y cómo se junta está en respaldo.ts.
import qrcode from 'qrcode-generator';
import { pielDe } from './apariencia';
import { activarAudio, sonar } from './audio';
import { Junta, repartir } from './cuadros';
import { h } from './dom';
import type { Animo, Quien } from './elenco';
import { usuarios, type Usuario } from './guardado';
import { crearRespaldo } from './respaldo';
import { cara, type Marco } from './tienda-vista';

type Dialogo = (q: Quien, animo: Animo, texto: string, titulo?: string) => HTMLElement;
const RITMO = 200, LENTO = 500;
/** Sobre esto (12 s por vuelta) las canciones propias se quedan. */
const CUADROS_COMODOS = 60;

// ---------- El piano ----------

const BLANCAS = 14, NEGRAS = [0, 1, 3, 4, 5, 7, 8, 10, 11, 12];
const TONOS = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81, 83];
/** Dos octavas con la piel de quien toca. */
function pintarTeclas(l: HTMLCanvasElement, encendida: (i: number) => boolean) {
  const r = devicePixelRatio || 1, w = l.clientWidth, al = l.clientHeight, c = l.getContext('2d')!, p = pielDe(), a = w / BLANCAS;
  l.width = w * r; l.height = al * r;
  c.scale(r, r);
  c.fillStyle = p.hueco; c.fillRect(0, 0, w, al);
  const tecla = (x: number, y: number, ancho: number, alto: number, negra: boolean, n: number, color: string, deco: boolean) => {
    c.save();
    c.beginPath(); c.roundRect(x, y - 8, ancho, alto + 8, negra ? 4 : 6); c.clip();
    c.fillStyle = color; c.fillRect(x, y, ancho, alto);
    if (deco) p.deco?.(c, x, y, ancho, alto, negra, n);
    c.restore();
  };
  const viva = getComputedStyle(l).getPropertyValue('--derecha');
  for (let i = 0; i < BLANCAS; i++) { const si = encendida(i); tecla(i * a + 1, 0, a - 2, al - 3, false, TONOS[i], si ? viva : p.blanca, !si); }
  for (const i of NEGRAS) tecla((i + 1) * a - a * 0.29, 0, a * 0.58, al * 0.6, true, TONOS[i] + 1, p.negra, true);
  c.fillStyle = p.fieltro; c.fillRect(0, 0, w, 4);
}
const teclado = () => h('canvas', { class: 'atril-teclas', 'aria-hidden': 'true' });
/** La hoja sigue abierta y mostrando esto. */
const sigue = (e: HTMLElement) => !!e.closest('dialog[open]');
const pausa = (ms: number) => new Promise(r => setTimeout(r, ms));

// ---------- Mostrar ----------

type Tipo = Parameters<typeof qrcode>[0];
function armarQr(datos: Uint8Array, tipo: Tipo) {
  const q = qrcode(tipo, 'L');
  q.addData(String.fromCharCode(...datos), 'Byte');
  q.make();
  return q;
}
function pintarQr(l: HTMLCanvasElement, q: ReturnType<typeof armarQr>) {
  const n = q.getModuleCount(), borde = 4, punto = Math.max(2, Math.floor((l.clientWidth * (devicePixelRatio || 1)) / (n + 2 * borde)));
  l.width = l.height = (n + 2 * borde) * punto;
  const c = l.getContext('2d')!;
  c.fillStyle = '#fff'; c.fillRect(0, 0, l.width, l.height);
  c.fillStyle = '#000';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) c.fillRect((x + borde) * punto, (y + borde) * punto, punto, punto);
}

export function enviar(marco: Marco, dialogo: Dialogo) {
  if (usuarios.length < 2) return void mostrar(marco, dialogo, usuarios);
  const persona = (quienes: Usuario[], dibujo: HTMLElement, nombre: string) => h('div', {}, h('button', { class: 'persona', onclick: () => void mostrar(marco, dialogo, quienes) }, dibujo, h('b', {}, nombre)));
  marco.mostrarHoja('', h('h2', {}, '¿Quién se pasa?'), h('div', { class: 'personas' },
    ...usuarios.map(u => persona([u], cara(u), u.nombre || 'Sin nombre')),
    persona(usuarios, h('span', { class: 'cara mas-uno', 'aria-hidden': 'true' }, String(usuarios.length)), 'Todos')));
}

async function mostrar(marco: Marco, dialogo: Dialogo, quienes: Usuario[]) {
  const cerrar = h('button', { class: 'principal', onclick: () => marco.cerrar() }, 'Listo');
  let cuadros: Uint8Array[], sinCanciones = false;
  try {
    cuadros = await repartir(await (await crearRespaldo(quienes)).text());
    if (cuadros.length > CUADROS_COMODOS) {
      const solo = await repartir(await (await crearRespaldo(quienes, false)).text());
      if (solo.length < cuadros.length) { cuadros = solo; sinCanciones = true; }
    }
  } catch (e) {
    return marco.mostrarHoja('', h('h2', {}, 'No se pudo preparar'), h('p', { class: 'texto', role: 'alert' }, (e as Error).message), h('div', { class: 'acciones' }, cerrar));
  }
  const qr = h('canvas', { class: 'atril-hoja', role: 'img', 'aria-label': 'Código para leer con la cámara del otro aparato' }), teclas = teclado();
  // Todos del tamaño del primero, que es el más largo.
  const tipo = (armarQr(cuadros[0], 0).getModuleCount() - 17) / 4 as Tipo, codigos = cuadros.map(c => armarQr(c, tipo));
  let ritmo = RITMO;
  const lento = h('button', { 'aria-pressed': 'false', onclick: () => { ritmo = ritmo === RITMO ? LENTO : RITMO; lento.setAttribute('aria-pressed', String(ritmo === LENTO)); lento.textContent = ritmo === LENTO ? 'Más rápido' : 'Más lento'; } }, 'Más lento');
  marco.mostrarHoja('pasar', h('div', { class: 'atril' }, qr, teclas),
    h('div', { class: 'pasar-dice' }, dialogo('eco', 'sigue', 'En el otro, toca «Recibir de otro aparato» y apunta la cámara aquí.', 'Pasar a otro aparato'),
      h('p', { class: 'nota' }, sinCanciones ? 'Las canciones que agregaste pesan mucho: pásalas con «Guardar copia».' : 'Tu cuenta también sigue aquí. Si usas los dos, vuelve a pasarla de vez en cuando.'),
      h('div', { class: 'acciones' }, cuadros.length > 1 && lento, cerrar)));
  const luz = await navigator.wakeLock?.request('screen').catch(() => undefined);
  // Cada vuelta en otro orden: si la cámara va al mismo paso, no se pierde siempre el mismo.
  const orden = cuadros.map((_, i) => i);
  while (sigue(qr)) {
    for (const i of orden) {
      if (!sigue(qr)) break;
      pintarQr(qr, codigos[i]);
      pintarTeclas(teclas, k => k === (cuadros.length > 1 ? Math.floor((i * BLANCAS) / cuadros.length) : -1));
      await pausa(ritmo);
    }
    for (let i = orden.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [orden[i], orden[j]] = [orden[j], orden[i]]; }
  }
  void luz?.release();
}

// ---------- Leer ----------

/** Se alternan: según lo grande que se vea el código, alguna lo lee mejor. Achicada quita ruido. */
const LADOS = [480, 640, 400, 560, 320];
const porQueNo = (e: unknown) => {
  const n = (e as Error)?.name;
  if (n === 'NotAllowedError') return 'La app no tiene permiso para usar la cámara. Actívalo en los ajustes del navegador, o usa una copia en archivo.';
  if (n === 'NotFoundError' || n === 'OverconstrainedError' || n === 'TypeError') return 'No encontré una cámara en este aparato. Usa una copia en archivo.';
  return 'La cámara no abrió. Cierra otras apps que la usen y prueba otra vez.';
};

/** Entrega el archivo de respaldo cuando llegaron todos los cuadros. */
export async function recibir(marco: Marco, dialogo: Dialogo, alLlegar: (f: File) => void) {
  activarAudio();
  const video = h('video', { class: 'atril-hoja', playsinline: true, muted: true, 'aria-label': 'Lo que ve la cámara' }), teclas = teclado();
  video.muted = true;
  const estado = h('p', { class: 'nota pasar-estado', role: 'status' }, 'Abriendo la cámara…');
  const otra = h('button', { hidden: true, onclick: () => { deFrente = !deFrente; void abrir().catch(falla); } }, 'Cambiar cámara');
  let deFrente = false, flujo: MediaStream | undefined, pedido = 0;
  const apagar = () => { flujo?.getTracks().forEach(t => t.stop()); flujo = undefined; };
  const falla = (e: unknown) => { apagar(); if (sigue(video)) marco.mostrarHoja('', h('h2', {}, 'No se pudo leer'), h('p', { class: 'texto', role: 'alert' }, e instanceof DOMException || e instanceof TypeError ? porQueNo(e) : (e as Error).message), h('div', { class: 'acciones' }, h('button', { onclick: () => marco.cerrar() }, 'Cerrar'))); };
  async function abrir() {
    apagar();
    const este = ++pedido;
    const f = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: deFrente ? 'user' : 'environment', width: { ideal: 1280 }, height: { ideal: 960 } } });
    // Cerró la hoja o cambió de cámara mientras se encendía.
    if (este !== pedido || !sigue(video)) return f.getTracks().forEach(t => t.stop());
    flujo = f;
    video.srcObject = f;
    video.classList.toggle('espejo', f.getVideoTracks()[0]?.getSettings().facingMode === 'user');
    await video.play().catch(() => undefined);
    otra.hidden = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput').length < 2;
  }

  marco.mostrarHoja('pasar', h('div', { class: 'atril' }, video, teclas),
    h('div', { class: 'pasar-dice' }, dialogo('eco', 'hola', 'En el otro, entra a «Mi piano» y toca «Pasar a otro aparato». Después apunta la cámara a su código.', 'Recibir de otro aparato'),
      estado, h('div', { class: 'acciones' }, otra, h('button', { onclick: () => marco.cerrar() }, 'Cancelar'))));
  pintarTeclas(teclas, () => false);
  try {
    const [{ default: leer }] = await Promise.all([import('jsqr'), abrir()]);
    if (!sigue(video)) return apagar();
    estado.textContent = 'Busco el código…';
    const l = h('canvas', { width: Math.max(...LADOS), height: Math.max(...LADOS) }), c = l.getContext('2d', { willReadFrequently: true })!, junta = new Junta();
    c.imageSmoothingQuality = 'high';
    let vuelta = 0, encendidas = 0, ultimo = performance.now();
    while (sigue(video)) {
      await new Promise(r => requestAnimationFrame(r));
      const lado = Math.min(video.videoWidth, video.videoHeight);
      if (performance.now() - ultimo > 8000) estado.textContent = junta.van ? `Van ${junta.van} de ${junta.total}. Vuelve a apuntar; si cuesta, toca «Más lento» en el otro aparato.` : 'Todavía no lo veo. Acerca o aleja un poco, y sube el brillo del otro aparato.';
      if (!lado || video.readyState < 2) continue;
      const L = LADOS[vuelta++ % LADOS.length];
      c.drawImage(video, (video.videoWidth - lado) / 2, (video.videoHeight - lado) / 2, lado, lado, 0, 0, L, L);
      const q = leer(c.getImageData(0, 0, L, L).data, L, L, { inversionAttempts: 'dontInvert' });
      if (!q?.binaryData.length) continue;
      const que = junta.ver(Uint8Array.from(q.binaryData));
      if (que === 'ajeno') { estado.textContent = 'Ese código no es de esta app.'; continue; }
      if (que === 'repetido') continue;
      ultimo = performance.now();
      estado.textContent = `Van ${junta.van} de ${junta.total}`;
      const antes = encendidas;
      encendidas = Math.floor((junta.van * BLANCAS) / junta.total);
      pintarTeclas(teclas, i => i < encendidas);
      if (encendidas > antes) sonar(TONOS[encendidas - 1], 0.35, 0.5);
      if (!junta.completo) continue;
      const texto = await junta.texto();
      if (texto === undefined) { encendidas = 0; pintarTeclas(teclas, () => false); continue; }
      apagar();
      await pausa(450);
      if (sigue(video)) alLlegar(new File([texto], 'traspaso.txt', { type: 'text/plain' }));
      return;
    }
    apagar();
  } catch (e) { falla(e); }
}
