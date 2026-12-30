// Evaluación del piano: pide unas teclas, mide cómo llegan y arma un archivo para revisar qué falla en un aparato.
import { buscaTonos } from './altura';
import { contexto } from './audio';
import { h } from './dom';
import { ajustes } from './guardado';
import * as microfono from './microfono';
import { COLOR, ajustarLienzo, conCifra, cualEs, dibujarTeclado, dondeEsta, medirTeclas, nombre, type Marca } from './teclado';
import { despierta } from './vigilia';

/** Milisegundos de silencio al partir, y lo que se espera cada tecla. */
const [SILENCIO, ESPERA] = [3000, 7000];

interface Paso { tonos: number[]; muestra: number; ms: number }
interface Suceso { ms: number; muestra: number; /** Tal como salen del Oído: con 128 sumado, las no pedidas. */ notas: number[] }
export interface Medida {
  tonos: number[]; oidas: number[]; otras: number[]; volumen: number;
  /** Desde que llegó el sonido hasta que se reconoció la última nota. Sin sonido o sin reconocer, nada. */
  tardo?: number;
  /** Notas sueltas que sonaron, en su octava de verdad. */
  sono?: number[];
}
export interface Informe {
  formato: 1; fecha: string; version: string; entrada: 'microfono' | 'cable'; piano?: string;
  aparato: Record<string, unknown>; ajustes: Record<string, unknown>; audio?: Record<string, unknown>;
  ruido: number; pasos: Paso[]; sucesos: Suceso[]; medidas: Medida[];
  marcha?: Record<string, number>; anterior?: Record<string, unknown>; dictamen: string[];
}

/** Seis teclas repartidas y un acorde, dentro de lo que tiene el piano. */
export function teclasDe(grave: number, agudo: number): number[][] {
  const caben = [48, 60, 64, 67, 72, 84].filter(t => t >= grave && t <= agudo);
  return [...caben.map(t => [t]), ...([60, 64, 67].every(t => caben.includes(t)) ? [[60, 64, 67]] : [])];
}

/** Octavas en que está corrido el piano: suena la misma nota, pero más arriba o más abajo. */
export function octavaCorrida(medidas: Medida[]) {
  const saltos = medidas.filter(m => m.tonos.length === 1).flatMap(m => { const t = m.sono?.find(x => (x - m.tonos[0]) % 12 === 0); return t === undefined ? [] : [(t - m.tonos[0]) / 12]; });
  return [...new Set(saltos)].find(k => k && saltos.filter(x => x === k).length > Math.max(1, saltos.length / 2)) ?? 0;
}

/** Lo que se puede decir con esos números, de lo más probable a lo menos. */
export function dictamen(i: Omit<Informe, 'dictamen'>): string[] {
  const pedidas = i.medidas.flatMap(m => m.tonos).length, oidas = i.medidas.flatMap(m => m.oidas).length;
  const dice: string[] = [], corrida = octavaCorrida(i.medidas);
  if (corrida) return [`Te oigo bien, pero tu piano suena ${Math.abs(corrida) > 1 ? 'varias octavas' : 'una octava'} más ${corrida > 0 ? 'arriba' : 'abajo'} de lo que espero. Tengo mal puesto tu teclado: muéstramelo y se arregla.`];
  if (i.entrada === 'cable') {
    if (!oidas) dice.push('No llegó ninguna tecla por el cable. Revisa que el piano esté encendido y el adaptador bien puesto.');
    if (i.medidas.some(m => new Set(m.oidas).size < m.oidas.length)) dice.push('Algunas teclas llegaron dos veces.');
  } else {
    const fuerte = Math.max(0, ...i.medidas.map(m => m.volumen)), a = i.audio ?? {}, m = i.marcha ?? {};
    if (fuerte < 0.004) dice.push('Casi no llega sonido del piano. Acerca el aparato, sube el volumen del piano o quita la funda si tapa el micrófono.');
    else if (fuerte < i.ruido * 8) dice.push('Hay mucho ruido de fondo comparado con el piano. Acerca el aparato o busca un lugar más callado.');
    if (a.noiseSuppression === true || a.echoCancellation === true || a.autoGainControl === true) dice.push('Este aparato filtra el sonido como en una llamada, y eso deforma el piano.');
    if ((m.perdido ?? 0) > 0.03) dice.push(`Se perdió el ${Math.round(m.perdido * 100)} % del sonido: el aparato va apurado. Cierra otras apps.`);
    else if ((m.pausaMayor ?? 0) > 400 || (m.atraso ?? 0) > 0.4) dice.push('El aparato se atrasa al escuchar. Cierra otras apps.');
  }
  if (oidas < pedidas && !dice.length) dice.push('El sonido llega bien, pero no reconocí todas las teclas. El archivo sirve para ver por qué.');
  if (!dice.length) dice.push(i.medidas.some(m => m.otras.length) ? 'Las reconocí todas, aunque también creí oír otras.' : 'Todo bien: las reconocí todas.');
  return dice;
}

const volumenDe = (b: Float32Array) => Math.sqrt(b.reduce((a, x) => a + x * x, 0) / b.length);
const mediana = (v: number[]) => [...v].sort((a, b) => a - b)[v.length >> 1] ?? 0;

/** WAV de 16 bits con el informe adentro, en un trozo propio («eval») que los reproductores ignoran. */
export function armarWav(bloques: Float32Array[], frecuencia: number, informe: object): Blob {
  // Al máximo volumen: un micrófono débil perdería detalle en 16 bits. La ganancia queda anotada.
  const tope = bloques.reduce((a, b) => b.reduce((c, x) => Math.max(c, Math.abs(x)), a), 0), ganancia = tope ? 0.95 / tope : 1;
  const n = bloques.reduce((a, b) => a + b.length, 0), datos = new Int16Array(n);
  let k = 0;
  for (const b of bloques) for (const x of b) datos[k++] = Math.round(x * ganancia * 32767);
  let texto = new TextEncoder().encode(JSON.stringify({ ...informe, ganancia }));
  if (texto.length % 2) texto = new Uint8Array([...texto, 32]);
  const cabeza = (largo: number, f: (v: DataView, pon: (en: number, s: string) => void) => void) => {
    const v = new DataView(new ArrayBuffer(largo));
    f(v, (en, s) => [...s].forEach((c, i) => v.setUint8(en + i, c.charCodeAt(0))));
    return v.buffer;
  };
  return new Blob([
    cabeza(44, (v, pon) => {
      pon(0, 'RIFF'); v.setUint32(4, 36 + n * 2 + 8 + texto.length, true); pon(8, 'WAVEfmt ');
      v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, frecuencia, true); v.setUint32(28, frecuencia * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
      pon(36, 'data'); v.setUint32(40, n * 2, true);
    }), datos, cabeza(8, (v, pon) => { pon(0, 'eval'); v.setUint32(4, texto.length, true); }), texto,
  ], { type: 'audio/wav' });
}

export async function aparato() {
  const n = navigator as Navigator & { userAgentData?: { getHighEntropyValues(x: string[]): Promise<object> }; deviceMemory?: number };
  // El modelo es un dato de más: si el navegador no contesta, se sigue sin él.
  const modelo = await Promise.race([n.userAgentData?.getHighEntropyValues(['model', 'platformVersion', 'fullVersionList']).catch(() => ({})), new Promise<object>(r => setTimeout(r, 800, {}))]);
  return {
    navegador: n.userAgent, ...modelo,
    nucleos: n.hardwareConcurrency, memoria: n.deviceMemory, pantalla: `${screen.width}x${screen.height} x${devicePixelRatio}`,
    instalada: matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches,
  };
}

export interface Marco {
  hoja: HTMLDialogElement; mostrar(clase: string, ...hijos: (Node | string | false | undefined)[]): void;
  version: string; /** Nombre del piano por cable; sin él, se evalúa el micrófono. */ cable?: string;
  /** Avisa cada tecla que llega por cable, mientras se evalúa. */
  alTocar(f?: (tono: number) => void): void;
  mostrarPiano(): void;
}

export async function evaluar(m: Marco) {
  const pide = h('p', { class: 'pide', role: 'status' }, 'Un momento…'), ayuda = h('p', { class: 'nota', style: 'margin:0 0 12px' });
  const lienzo = h('canvas', { class: 'mini', style: 'height:130px' }), nivel = h('i');
  m.mostrar('final', h('h2', {}, 'Evaluar cómo te oigo'), pide, lienzo, !m.cable && h('div', { class: 'nivel-mic', 'aria-hidden': 'true' }, nivel), ayuda,
    h('div', { class: 'acciones' }, h('button', { onclick: () => m.hoja.close() }, 'Cancelar')));
  const pintar = (tonos: number[]) => dibujarTeclado(ajustarLienzo(lienzo), medirTeclas(ajustes.grave, ajustes.agudo, lienzo.clientWidth).teclas, 0, lienzo.clientHeight,
    new Map<number, Marca>(tonos.map(t => [t, { color: COLOR[1] }])), new Set(), false);
  pintar([]);

  let sigue = true, alLlegar: (() => void) | undefined;
  const anterior = microfono.resumenMarcha();
  const terminar = () => { sigue = false; microfono.espiar(); m.alTocar(); if (!m.cable) microfono.apagar(); despierta(false); alLlegar?.(); };
  m.hoja.addEventListener('close', () => { if (sigue) terminar(); }, { once: true });
  despierta(true);

  const bloques: Float32Array[] = [], volumenes: { ms: number; v: number }[] = [], pasos: Paso[] = [], sucesos: Suceso[] = [];
  let pidiendo = false, muestra = 0, pedidas: number[] = [], faltan = new Set<number>();
  const llega = (notas: number[]) => {
    sucesos.push({ ms: performance.now(), muestra, notas });
    for (const t of notas) faltan.delete(t);
    if (pidiendo && !faltan.size) alLlegar?.();
  };
  let audio: Informe['audio'];
  const sueltas: { muestra: number; ms: number; tono: number }[] = [];
  if (m.cable) m.alTocar(t => { sueltas.push({ muestra, ms: performance.now(), tono: t }); llega([pedidas.includes(t) ? t : t + 128]); });
  else {
    microfono.apagar();
    microfono.espiar({
      audio(b) { bloques.push(b); muestra += b.length; const v = volumenDe(b); volumenes.push({ ms: performance.now(), v }); nivel.style.transform = `scaleX(${Math.min(1, v * 8)})`; },
      notas: n => llega([...n]),
    });
    try {
      await microfono.encender({ esperadas: () => new Uint8Array(faltan), acertadas: () => new Uint8Array(pedidas.filter(t => !faltan.has(t))), nota() {} });
    } catch (e) {
      console.warn(e);
      if (!sigue) return;
      terminar();
      pide.textContent = 'No pude usar el micrófono';
      ayuda.textContent = 'Toca el candado junto a la dirección y permite el micrófono.';
      return;
    }
    if (!sigue) return microfono.apagar();
    const c = contexto();
    audio = { ...microfono.fichaPista(), oido: microfono.usaAvanzado() ? 'avanzado' : 'clasico', frecuencia: c.sampleRate, demoraBase: c.baseLatency, demoraSalida: c.outputLatency };
  }
  const inicio = performance.now();
  const hasta = (ms: number) => new Promise<void>(listo => { const t = setTimeout(() => alLlegar?.(), ms); alLlegar = () => { clearTimeout(t); alLlegar = undefined; listo(); }; });
  if (!m.cable) {
    pide.textContent = 'No toques nada';
    ayuda.textContent = 'Escucho unos segundos la pieza en silencio. Todo esto queda grabado en el archivo.';
    await hasta(SILENCIO);
  }
  const ruido = mediana(volumenes.filter(v => v.ms > inicio + 500).map(v => v.v));
  const lista = teclasDe(ajustes.grave, ajustes.agudo);
  for (const [k, tonos] of lista.entries()) {
    if (!sigue) return;
    pide.textContent = tonos.length > 1 ? 'Toca las tres pintadas' : `Toca el ${cualEs(tonos[0])}`;
    ayuda.textContent = `${k + 1} de ${lista.length}. ${tonos.length > 1 ? conCifra('Do, Mi y Sol, juntas') : dondeEsta(tonos, true)}. Si no la oigo, paso a la próxima.`;
    pintar(tonos);
    [pedidas, faltan] = [tonos, new Set(tonos)];
    pasos.push({ tonos, muestra, ms: performance.now() });
    pidiendo = true;
    await hasta(ESPERA);
    pidiendo = false;
    if (!sigue) return;
    pide.textContent = faltan.size ? 'No la oí. Seguimos' : '¡Bien!';
    pintar([]);
    // Que se apague antes de pedir la otra. Lo que llegue aquí cuenta para la tecla recién pedida.
    await hasta(1200);
    [pedidas, faltan] = [[], new Set()];
  }
  if (!sigue) return;
  const fin = performance.now();
  if (audio) {
    // Se mide al final, con calma: durante la prueba no le quita tiempo al Oído.
    let va = 0;
    const mide = buscaTonos(audio.frecuencia as number, t => sueltas.push({ muestra: va, ms: volumenes[Math.min(volumenes.length - 1, Math.round(va / 512))].ms, tono: t }));
    for (const b of bloques) { mide(b); va += b.length; }
  }
  const medidas = pasos.map((p, k): Medida => {
    const acaba = pasos[k + 1]?.ms ?? fin, suyos = sucesos.filter(s => s.ms >= p.ms && s.ms < acaba), sonido = volumenes.filter(v => v.ms >= p.ms && v.ms < acaba);
    const oidas = suyos.flatMap(s => s.notas).filter(t => p.tonos.includes(t));
    const ataque = sonido.find(v => v.v > Math.max(ruido * 4, 0.0012)), ultima = suyos.findLast(s => s.notas.some(t => p.tonos.includes(t)));
    return {
      sono: sueltas.filter(s => s.ms >= p.ms && s.ms < acaba).map(s => s.tono),
      tonos: p.tonos, oidas, otras: suyos.flatMap(s => s.notas).filter(t => !p.tonos.includes(t)).map(t => t % 128), volumen: sonido.reduce((a, v) => Math.max(a, v.v), 0),
      tardo: ataque && ultima && ultima.ms >= ataque.ms ? Math.round(ultima.ms - ataque.ms) : undefined,
    };
  });
  const marcha = m.cable ? undefined : microfono.resumenMarcha();
  terminar();
  const relativo = <T extends { ms: number }>(x: T): T => ({ ...x, ms: Math.round(x.ms - inicio) });
  const { grave, agudo, entrada, oido, perfil, volumen, nivel: sabe } = ajustes;
  const datos: Omit<Informe, 'dictamen'> = {
    formato: 1, fecha: new Date().toISOString(), version: m.version, entrada: m.cable ? 'cable' : 'microfono', piano: m.cable, aparato: await aparato(), ajustes: { grave, agudo, entrada, oido, perfil, volumen, nivel: sabe },
    audio, ruido, pasos: pasos.map(relativo), sucesos: sucesos.map(relativo), medidas, marcha, anterior,
  };
  const informe: Informe = { ...datos, dictamen: dictamen(datos) };
  mostrarResultado(m, informe, bloques);
}

/** Cómo sacar un archivo de la app: guardarlo o, si el aparato puede, enviarlo. */
export function entregar(archivo: File, avisa: (texto: string) => void) {
  const bajar = () => {
    const url = URL.createObjectURL(archivo);
    h('a', { href: url, download: archivo.name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    avisa(`Guardado como ${archivo.name}. Búscalo en Descargas.`);
  };
  const enviar = async () => { try { await navigator.share({ files: [archivo] }); } catch (e) { if ((e as Error).name !== 'AbortError') bajar(); } };
  return { bajar, enviar: navigator.canShare?.({ files: [archivo] }) ? () => void enviar() : undefined };
}

function mostrarResultado(m: Marco, i: Informe, bloques: Float32Array[]) {
  const dia = i.fecha.slice(0, 16).replace(/[T:]/g, '-');
  const archivo = i.entrada === 'microfono' ? new File([armarWav(bloques, i.audio!.frecuencia as number, i)], `piano-evaluacion-${dia}.wav`, { type: 'audio/wav' })
    : new File([JSON.stringify(i, null, 1)], `piano-evaluacion-${dia}.txt`, { type: 'text/plain' });
  const estado = h('p', { class: 'nota', role: 'status' }, 'El archivo trae lo que sonó y lo que medí. Sirve para encontrar qué falla.');
  const { bajar, enviar } = entregar(archivo, t => { estado.textContent = t; });
  const bien = i.medidas.filter(x => x.tonos.every(t => x.oidas.includes(t))).length;
  const corrida = octavaCorrida(i.medidas) !== 0;
  m.mostrar('final', h('h2', {}, corrida ? 'Encontré el problema' : `Reconocí ${bien} de ${i.medidas.length}`),
    ...i.dictamen.map(t => h('p', { class: 'texto' }, t)),
    corrida && h('div', { class: 'acciones' }, h('button', { class: 'principal', onclick: () => { m.hoja.close(); m.mostrarPiano(); } }, 'Mostrar mi piano')),
    !corrida && h('ul', { class: 'medidas' }, ...i.medidas.map(x => h('li', {}, h('b', {}, x.tonos.length > 1 ? 'Las tres juntas' : cualEs(x.tonos[0]).replace(/^./, c => c.toUpperCase())),
      h('span', {}, !x.oidas.length ? 'no la oí' : x.tonos.every(t => x.oidas.includes(t)) ? `bien${x.tardo === undefined ? '' : `, en ${(x.tardo / 1000).toLocaleString('es', { maximumFractionDigits: 2 })} s`}` : `solo ${[...new Set(x.oidas)].map(t => nombre(t)).join(' y ')}`)))),
    estado,
    h('div', { class: 'acciones' }, h('button', { onclick: () => m.hoja.close() }, 'Cerrar'), h('button', { onclick: bajar }, 'Guardar archivo'),
      !!enviar && h('button', { class: corrida ? undefined : 'principal', onclick: enviar }, 'Enviar archivo')));
}
