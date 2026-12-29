// Grabar: lo que oye el micrófono y las teclas que se tocan, en la pantalla o por cable. Las notas suben desde el teclado y al final se vuelven a ver y oír.
import { buscaTonos } from './altura';
import { calma } from './animar';
import { fondoDe, pielDe, pintarFondo } from './apariencia';
import { contexto } from './audio';
import { $ } from './dom';
import { aparato, armarWav, entregar } from './evaluacion';
import { ajustes } from './guardado';
import * as microfono from './microfono';
import { COLOR, LETRA, TINTA, ajustarLienzo, dibujarTeclado, esNegra, medirTeclas, nombre, type Marca, type Tecla } from './teclado';
import { despierta } from './vigilia';

/** Segundos: más largo llenaría la memoria de una tablet modesta. */
const TOPE = 600;
/** Ancho mínimo de una tecla blanca, para acertarle con el dedo. */
const BLANCA = 30;
/** Segundos que tarda una nota en subir hasta arriba. */
const SUBE = 4;

/** `de`: quién dijo que sonó. `muestra` es el lugar en el audio; `hasta`, dónde se soltó. */
interface Toque { tono: number; de: 'pantalla' | 'cable' | 'oido'; muestra: number; hasta?: number; fuerza?: number }
/** Lo mismo en segundos, para dibujarlo. */
interface Barra { tono: number; de: Toque['de']; ini: number; fin?: number }

export interface Marco {
  version: string;
  /** Las teclas y el pedal que llegan por cable. Sin nada, deja de avisar. */
  porCable(f?: { tecla(tono: number, fuerza: number): void; pedal(bajo: boolean): void }): void;
  avisar(texto: string): void;
  preguntar<T>(titulo: string, texto: string, botones: { valor: T; texto: string; detalle?: string }[]): Promise<T | undefined>;
  alSalir(): void;
}

const tiempo = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const colorDe = (tono: number) => COLOR[tono < 60 ? 2 : 1];
export const enGrabar = () => !$('grabar').hidden;

export function grabar(m: Marco) {
  const lienzo = $<HTMLCanvasElement>('gra-lienzo'), principal = $<HTMLButtonElement>('gra-tocar'), otra = $<HTMLButtonElement>('gra-otra'), guarda = $<HTMLButtonElement>('gra-guardar');
  const [graves, agudas] = [$<HTMLButtonElement>('gra-graves'), $<HTMLButtonElement>('gra-agudas')], nivel = $('gra-nivel').firstElementChild as HTMLElement;
  let estado: 'lista' | 'grabando' | 'hecha' = 'lista', viva = true, guardada = false;
  let muestra = 0, frecuencia = 0, bloques: Float32Array[] = [], toques: Toque[] = [], pedal: { muestra: number; bajo: boolean }[] = [];
  let barras: Barra[] = [], archivo: File | undefined, audio: HTMLAudioElement | undefined;
  let desde = 48, teclas = new Map<number, Tecla>(), base = 0, c = lienzo.getContext('2d')!;
  const dedos = new Map<number, number>();
  const partio = performance.now(), reloj = () => (estado === 'hecha' ? audio!.currentTime : (performance.now() - partio) / 1000);
  const largo = () => muestra / (frecuencia || 1);

  // ---------- Pantalla ----------

  /** Todo el piano si cabe con teclas cómodas; si no, unas octavas y las flechas. */
  function medir() {
    if (!lienzo.clientWidth) return;
    c = ajustarLienzo(lienzo);
    const caben = Math.max(1, Math.floor(lienzo.clientWidth / BLANCA / 7)) * 12, todas = ajustes.agudo - ajustes.grave <= caben;
    desde = todas ? ajustes.grave : Math.max(ajustes.grave, Math.min(ajustes.agudo - caben, desde));
    while (esNegra(desde)) desde--;
    graves.hidden = agudas.hidden = todas;
    graves.disabled = desde <= ajustes.grave;
    agudas.disabled = desde + caben >= ajustes.agudo;
    teclas = medirTeclas(desde, todas ? ajustes.agudo : Math.min(ajustes.agudo, desde + caben), lienzo.clientWidth).teclas;
    base = Math.round(lienzo.clientHeight * (lienzo.clientHeight < 340 ? 0.5 : 0.66));
  }
  const correr = (d: number) => { desde += d; medir(); };
  const mostrar = (tono: number) => { if (!teclas.has(tono) && tono >= ajustes.grave && tono <= ajustes.agudo) { desde = tono - (tono % 12); medir(); } };

  function poner() {
    $('gra-subtitulo').textContent = estado === 'lista' ? 'Toca lo que quieras' : `${tiempo(estado === 'hecha' && !audio!.paused ? audio!.currentTime : largo())}${estado === 'hecha' ? ` · ${barras.length} ${barras.length === 1 ? 'nota' : 'notas'}` : ''}`;
    principal.textContent = estado === 'lista' ? 'Grabar' : estado === 'grabando' ? 'Parar' : audio!.paused ? 'Escuchar' : 'Pausa';
    otra.hidden = guarda.hidden = estado !== 'hecha';
    $('grabar').classList.toggle('grabando', estado === 'grabando');
  }

  function dibujar() {
    if (!viva) return;
    requestAnimationFrame(dibujar);
    if (!teclas.size) return medir();
    const w = lienzo.clientWidth, alto = lienzo.clientHeight, t = reloj(), y = (s: number) => base - ((t - s) * base) / SUBE, fondo = fondoDe();
    pintarFondo(c, w, base, fondo, calma.matches ? 0 : performance.now() / 1000);
    c.fillStyle = fondo.franja;
    for (const k of teclas.values()) if (k.negra) c.fillRect(k.x, 0, k.ancho, base);
    const suenan = barras.filter(b => b.ini <= t && (b.fin === undefined || b.fin > t)), marcas = new Map<number, Marca>(suenan.map(b => [b.tono, { color: colorDe(b.tono) }]));
    c.save();
    c.beginPath(); c.rect(0, 0, w, base); c.clip();
    c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    for (const b of barras) {
      const k = teclas.get(b.tono);
      if (!k || b.ini > t || (b.fin ?? t) < t - SUBE) continue;
      const abajo = Math.min(base, y(b.fin ?? t)), h = Math.max(12, abajo - y(b.ini)), x = k.x + 2, ancho = k.ancho - 4;
      c.fillStyle = colorDe(b.tono);
      c.beginPath(); c.roundRect(x, abajo - h, ancho, h, Math.min(12, ancho / 3, h / 2)); c.fill();
      if (fondo.deco) { c.strokeStyle = '#ffffffb8'; c.lineWidth = 1.5; c.stroke(); }
      if (h > 22 && k.ancho > 18) { c.fillStyle = '#fff'; c.font = `750 ${Math.min(k.ancho * 0.36, 18)}px ${LETRA}`; c.fillText(nombre(b.tono), k.x + k.ancho / 2, abajo - h + 18); }
    }
    c.restore();
    // La nota que suena, en grande.
    if (suenan.length) {
      const texto = [...new Set(suenan.map(b => b.tono))].sort((a, b) => a - b).map(x => nombre(x)).join('  '), letra = Math.min(64, base * 0.3);
      c.font = `800 ${letra}px ${LETRA}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      const ancho = Math.min(w - 16, c.measureText(texto).width + 44), cy = 14 + letra * 0.7;
      c.fillStyle = '#ffffffe8'; c.beginPath(); c.roundRect((w - ancho) / 2, 14, ancho, letra * 1.4, letra * 0.4); c.fill();
      c.fillStyle = TINTA; c.fillText(texto, w / 2, cy + 2, ancho - 20);
    }
    $('gra-nota').textContent = suenan.map(b => nombre(b.tono)).join(' ');
    dibujarTeclado(c, teclas, base, alto - base, marcas, new Set(marcas.keys()), ajustes.nombres);
    c.fillStyle = pielDe().fieltro;
    c.fillRect(0, base - 2, w, 5);
    if (estado === 'hecha') { nivel.style.transform = `scaleX(${Math.min(1, t / Math.max(0.1, largo()))})`; if (!audio!.paused) poner(); }
  }

  // ---------- Notas ----------

  function baja(tono: number, de: Toque['de'], fuerza?: number) {
    if (estado === 'hecha') return;
    if (estado === 'grabando') toques.push({ tono, de, muestra, fuerza });
    // Lo que se cree oír no se dibuja si el dedo o el cable ya lo dijeron.
    const ini = reloj();
    if (de !== 'oido' || !barras.some(b => b.tono === tono && b.de !== 'oido' && ini - (b.fin ?? ini) < 1)) barras.push({ tono, de, ini });
    mostrar(tono);
  }
  function sube(tono: number, de: Toque['de']) {
    if (estado === 'hecha') return;
    const abierto = toques.findLast(x => x.tono === tono && x.de === de && x.hasta === undefined), b = barras.findLast(x => x.tono === tono && x.de === de && x.fin === undefined);
    if (abierto) abierto.hasta = muestra;
    if (b) b.fin = reloj();
  }
  lienzo.onpointerdown = e => {
    const r = lienzo.getBoundingClientRect(), [x, y] = [e.clientX - r.left, e.clientY - r.top - base];
    if (y < 0) return;
    // Las negras van encima.
    const en = [...teclas].filter(([, k]) => x >= k.x && x < k.x + k.ancho && (!k.negra || y < (r.height - base) * 0.62)).sort((a, b) => Number(b[1].negra) - Number(a[1].negra))[0];
    if (!en) return;
    lienzo.setPointerCapture(e.pointerId);
    dedos.set(e.pointerId, en[0]);
    baja(en[0], 'pantalla');
  };
  lienzo.onpointerup = lienzo.onpointercancel = e => {
    const t = dedos.get(e.pointerId);
    dedos.delete(e.pointerId);
    if (t !== undefined && ![...dedos.values()].includes(t)) sube(t, 'pantalla');
  };

  // ---------- Grabar y escuchar ----------

  let late = 0;
  async function partir() {
    principal.disabled = true;
    microfono.apagar();
    try {
      await microfono.encender({ esperadas: () => new Uint8Array(), nota() {} }, true);
    } catch (e) {
      console.warn(e);
      return m.avisar('No pude usar el micrófono. Toca el candado junto a la dirección y permítelo.');
    } finally { principal.disabled = false; }
    if (!viva) return microfono.apagar();
    olvidar();
    [frecuencia, estado] = [contexto().sampleRate, 'grabando'];
    const mide = buscaTonos(frecuencia, t => { baja(t, 'oido'); setTimeout(() => sube(t, 'oido'), 500); });
    microfono.oirCrudo(b => {
      bloques.push(b);
      muestra += b.length;
      nivel.style.transform = `scaleX(${Math.min(1, Math.sqrt(b.reduce((a, x) => a + x * x, 0) / b.length) * 8)})`;
      mide(b);
    });
    despierta(true);
    poner();
    late = window.setInterval(() => {
      poner();
      // Una llamada u otra app se quedó con el micrófono: se guarda lo que hay.
      if (largo() >= TOPE || !microfono.activo()) void parar();
    }, 200);
  }
  function soltar() {
    clearInterval(late);
    microfono.oirCrudo();
    microfono.apagar();
    despierta(false);
  }
  /** Deja todo listo para grabar de nuevo. */
  function olvidar() {
    audio?.pause();
    if (audio) URL.revokeObjectURL(audio.src);
    [bloques, toques, pedal, barras, muestra, guardada, archivo, audio, estado] = [[], [], [], [], 0, false, undefined, undefined, 'lista'];
    nivel.style.transform = 'scaleX(0)';
  }
  async function parar() {
    if (estado !== 'grabando') return;
    const ficha = { ...microfono.fichaPista(), frecuencia };
    soltar();
    principal.disabled = true;
    clearInterval(late);
    for (const t of toques) t.hasta ??= muestra;
    const fecha = new Date().toISOString(), { grave, agudo, entrada, eco } = ajustes;
    const datos = { formato: 1, tipo: 'grabacion', fecha, version: m.version, aparato: await aparato(), ajustes: { grave, agudo, entrada, eco }, audio: ficha, toques, pedal };
    principal.disabled = false;
    if (!viva) return;
    archivo = new File([armarWav(bloques, frecuencia, datos)], `piano-grabacion-${fecha.slice(0, 19).replace(/[T:]/g, '-')}.wav`, { type: 'audio/wav' });
    bloques = [];
    audio = new Audio(URL.createObjectURL(archivo));
    audio.onplay = audio.onpause = audio.onended = poner;
    // Lo oído solo se dibuja donde nadie más lo dijo.
    const seguras = toques.filter(t => t.de !== 'oido');
    barras = toques.filter(t => t.de !== 'oido' || !seguras.some(s => s.tono === t.tono && t.muestra > s.muestra - frecuencia * 0.3 && t.muestra < s.hasta! + frecuencia))
      .map(t => ({ tono: t.tono, de: t.de, ini: t.muestra / frecuencia, fin: t.hasta! / frecuencia }));
    estado = 'hecha';
    poner();
  }
  async function guardar() {
    const { bajar, enviar } = entregar(archivo!, m.avisar);
    const como = enviar ? await m.preguntar('Guardar grabación', `${tiempo(largo())} de audio.`, [{ valor: 'bajar' as const, texto: 'En este aparato', detalle: 'Queda en Descargas.' }, { valor: 'enviar' as const, texto: 'Enviar', detalle: 'Por correo, chat o a otra app.' }]) : 'bajar';
    if (!como) return;
    guardada = true;
    if (como === 'bajar') bajar(); else enviar!();
  }
  /** Verdadero si se puede perder lo grabado. */
  async function soltarla() {
    if (estado === 'grabando') await parar();
    if (estado !== 'hecha' || guardada) return true;
    audio!.pause();
    const que = await m.preguntar('¿Guardas la grabación?', 'Todavía no la guardas.', [{ valor: 'guardar' as const, texto: 'Guardar' }, { valor: 'borrar' as const, texto: 'Borrarla' }]);
    if (que === 'guardar') await guardar();
    return que === 'borrar' || guardada;
  }
  async function salir() {
    if (!(await soltarla())) return;
    viva = false;
    soltar();
    olvidar();
    removeEventListener('resize', medir);
    m.porCable();
    $('grabar').hidden = true;
    $('app').hidden = false;
    m.alSalir();
  }

  principal.onclick = () => { if (estado === 'lista') void partir(); else if (estado === 'grabando') void parar(); else if (audio!.paused) void audio!.play(); else audio!.pause(); };
  otra.onclick = async () => { if (await soltarla()) { olvidar(); poner(); } };
  guarda.onclick = () => void guardar();
  graves.onclick = () => correr(-12);
  agudas.onclick = () => correr(12);
  $('gra-volver').onclick = () => void salir();
  addEventListener('resize', medir);
  m.porCable({
    tecla: (t, f) => (f ? baja(t, 'cable', f) : sube(t, 'cable')),
    pedal: bajo => { if (estado === 'grabando') pedal.push({ muestra, bajo }); },
  });
  $('app').hidden = true;
  $('grabar').hidden = false;
  nivel.style.transform = 'scaleX(0)';
  poner();
  medir();
  requestAnimationFrame(dibujar);
}
