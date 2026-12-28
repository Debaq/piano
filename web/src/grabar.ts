// Grabar: guarda en un archivo lo que oye el micrófono junto con las teclas que se tocan, en la pantalla o por cable.
import { buscaTonos } from './altura';
import { contexto } from './audio';
import { h } from './dom';
import { aparato, armarWav, entregar } from './evaluacion';
import { ajustes } from './guardado';
import * as microfono from './microfono';
import { BIEN, COLOR, ajustarLienzo, dibujarTeclado, esNegra, medirTeclas, nombre, type Marca, type Tecla } from './teclado';
import { despierta } from './vigilia';

/** Segundos: más largo llenaría la memoria de una tablet modesta. */
const TOPE = 600;
/** Ancho mínimo de una tecla blanca, para acertarle con el dedo. */
const BLANCA = 38;

/** `de`: quién dijo que sonó. `muestra` es el lugar en el audio; `hasta`, dónde se soltó. */
interface Toque { tono: number; de: 'pantalla' | 'cable' | 'oido'; muestra: number; hasta?: number; fuerza?: number }

export interface Marco {
  hoja: HTMLDialogElement; mostrar(clase: string, ...hijos: (Node | string | false | undefined)[]): void;
  version: string;
  /** Las teclas y el pedal que llegan por cable. Sin nada, deja de avisar. */
  porCable(f?: { tecla(tono: number, fuerza: number): void; pedal(bajo: boolean): void }): void;
}

const reloj = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function grabar(m: Marco) {
  const nota = h('p', { class: 'pide nota-grabada', role: 'status' }, '–'), tiempo = h('span', { class: 'tiempo-grabado' }, '0:00'), nivel = h('i');
  const lienzo = h('canvas', { class: 'teclas-grabar', role: 'img', 'aria-label': 'Teclado' }), dice = h('p', { class: 'nota' });
  const boton = h('button', { class: 'principal', onclick: () => void (graba ? parar() : partir()) }, 'Grabar'), cerrar = h('button', { onclick: () => m.hoja.close() }, 'Cerrar');
  const corre = (d: number) => h('button', { class: 'correr', 'aria-label': d < 0 ? 'Teclas más graves' : 'Teclas más agudas', onclick: () => { desde += d; pintar(); } }, d < 0 ? '‹' : '›');
  const [menos, mas] = [corre(-12), corre(12)];

  let graba = false, muestra = 0, frecuencia = 0, desde = 48, teclas = new Map<number, Tecla>(), late = 0;
  let bloques: Float32Array[] = [], toques: Toque[] = [], pedal: { muestra: number; bajo: boolean }[] = [];
  const bajas = new Map<number, Toque['de']>(), dedos = new Map<number, number>();

  function pintar() {
    if (!lienzo.clientWidth) return;
    // Las octavas que caben con teclas cómodas; las demás, con las flechas.
    const caben = Math.max(1, Math.floor(lienzo.clientWidth / BLANCA / 7)) * 12, todas = ajustes.agudo - ajustes.grave <= caben;
    desde = todas ? ajustes.grave : Math.max(ajustes.grave, Math.min(ajustes.agudo - caben, desde));
    while (esNegra(desde)) desde--;
    menos.hidden = mas.hidden = todas;
    menos.disabled = desde <= ajustes.grave; mas.disabled = desde + caben >= ajustes.agudo;
    teclas = medirTeclas(desde, todas ? ajustes.agudo : Math.min(ajustes.agudo, desde + caben), lienzo.clientWidth).teclas;
    dibujarTeclado(ajustarLienzo(lienzo), teclas, 0, lienzo.clientHeight, new Map<number, Marca>([...bajas].map(([t, de]) => [t, { color: de === 'oido' ? BIEN : COLOR[1] }])), new Set(bajas.keys()), true);
  }
  function baja(tono: number, de: Toque['de'], fuerza?: number) {
    if (graba) toques.push({ tono, de, muestra, fuerza });
    // Lo que dice el dedo o el cable manda sobre lo que se cree oír.
    if (de !== 'oido' || !bajas.has(tono)) bajas.set(tono, de);
    if (!teclas.has(tono) && tono >= ajustes.grave && tono <= ajustes.agudo) desde = tono - (tono % 12);
    mostrarNotas(); pintar();
  }
  function sube(tono: number, de: Toque['de']) {
    const t = toques.findLast(x => x.tono === tono && x.de === de && x.hasta === undefined);
    if (t) t.hasta = muestra;
    if (bajas.get(tono) === de) bajas.delete(tono);
    pintar();
  }
  const mostrarNotas = () => { nota.textContent = [...bajas.keys()].sort((a, b) => a - b).map(t => nombre(t)).join(' ') || nota.textContent; };

  lienzo.onpointerdown = e => {
    const r = lienzo.getBoundingClientRect(), [x, y] = [e.clientX - r.left, e.clientY - r.top];
    // Las negras van encima.
    const en = [...teclas].filter(([, k]) => x >= k.x && x < k.x + k.ancho && (!k.negra || y < r.height * 0.62)).sort((a, b) => Number(b[1].negra) - Number(a[1].negra))[0];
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

  let abierta = true;
  async function partir() {
    boton.disabled = true;
    dice.textContent = '';
    microfono.apagar();
    try {
      await microfono.encender({ esperadas: () => new Uint8Array(), nota() {} }, true);
    } catch (e) {
      console.warn(e);
      dice.textContent = 'No pude usar el micrófono. Toca el candado junto a la dirección y permítelo.';
      return;
    } finally { boton.disabled = false; }
    if (!abierta) return microfono.apagar();
    [bloques, toques, pedal, muestra, frecuencia, graba] = [[], [], [], 0, contexto().sampleRate, true];
    const mide = buscaTonos(frecuencia, t => { baja(t, 'oido'); setTimeout(() => sube(t, 'oido'), 500); });
    microfono.oirCrudo(b => {
      bloques.push(b);
      muestra += b.length;
      nivel.style.transform = `scaleX(${Math.min(1, Math.sqrt(b.reduce((a, x) => a + x * x, 0) / b.length) * 8)})`;
      mide(b);
    });
    despierta(true);
    boton.textContent = 'Parar';
    boton.classList.add('grabando');
    late = window.setInterval(() => {
      tiempo.textContent = reloj(muestra / frecuencia);
      // Una llamada u otra app se quedó con el micrófono: se guarda lo que hay.
      if (muestra / frecuencia >= TOPE || !microfono.activo()) void parar();
    }, 200);
  }
  function soltar() {
    clearInterval(late);
    graba = false;
    microfono.oirCrudo();
    despierta(false);
  }
  async function parar() {
    if (!graba) return;
    const audio = { ...microfono.fichaPista(), frecuencia }, [suyos, sonido, pisadas] = [toques, bloques, pedal];
    soltar();
    microfono.apagar();
    abierta = false;
    m.porCable();
    const fecha = new Date().toISOString(), { grave, agudo, entrada, eco } = ajustes;
    const datos = { formato: 1, tipo: 'grabacion', fecha, version: m.version, aparato: await aparato(), ajustes: { grave, agudo, entrada, eco }, audio, toques: suyos, pedal: pisadas };
    const archivo = new File([armarWav(sonido, frecuencia, datos)], `piano-grabacion-${fecha.slice(0, 19).replace(/[T:]/g, '-')}.wav`, { type: 'audio/wav' });
    const url = URL.createObjectURL(archivo), estado = h('p', { class: 'nota', role: 'status' }), { bajar, enviar } = entregar(archivo, estado);
    const n = suyos.filter(t => t.de !== 'oido').length || suyos.length;
    m.mostrar('final', h('h2', {}, 'Grabación lista'), h('p', { class: 'texto' }, `${reloj(sonido.reduce((a, b) => a + b.length, 0) / frecuencia)} · ${n} ${n === 1 ? 'nota' : 'notas'}`),
      h('audio', { controls: true, src: url, class: 'oir-grabado' }), estado,
      h('div', { class: 'acciones' }, h('button', { onclick: () => m.hoja.close() }, 'Cerrar'), h('button', { onclick: () => { URL.revokeObjectURL(url); grabar(m); } }, 'Grabar otra'),
        h('button', { class: enviar ? undefined : 'principal', onclick: bajar }, 'Guardar'), !!enviar && h('button', { class: 'principal', onclick: enviar }, 'Enviar')));
  }

  m.mostrar('final grabar', h('div', { class: 'cabecera-glosario' }, h('h2', {}, 'Grabar'), tiempo), nota, h('div', { class: 'fila-teclas' }, menos, lienzo, mas),
    h('div', { class: 'nivel-mic', 'aria-hidden': 'true' }, nivel), dice, h('div', { class: 'acciones' }, cerrar, boton));
  pintar();
  const girar = () => pintar();
  addEventListener('resize', girar);
  m.porCable({
    tecla: (t, f) => (f ? baja(t, 'cable', f) : sube(t, 'cable')),
    pedal: bajo => { if (graba) pedal.push({ muestra, bajo }); },
  });
  const alCerrar = () => {
    // Al cerrar a mitad de una grabación, no se pierde: muestra el resultado.
    if (graba) return void parar();
    if (m.hoja.open) return;
    m.hoja.removeEventListener('close', alCerrar);
    removeEventListener('resize', girar);
    if (!abierta) return;
    abierta = false;
    m.porCable();
  };
  m.hoja.addEventListener('close', alCerrar);
}
