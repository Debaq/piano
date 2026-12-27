// Colores de la app, metrónomos, título junto al nombre y acompañante.
import { CHROMIUM, DEV, SALIDA, camino } from './base.mjs';
import { chromium } from 'playwright-core';
const nav = await chromium.launch({ executablePath: CHROMIUM, args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
const ok = (c, m) => { console.log(c ? 'ok   ' : 'FALLA', m); if (!c) process.exitCode = 1; };
const pausa = ms => new Promise(r => setTimeout(r, ms));
const hoy = (d => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`)(new Date());
/** Las primeras lecciones y diez con Clavelina: basta para ser amigos. */
const { LECCIONES, guiaDe } = await camino();
const HECHAS = Object.fromEntries([...LECCIONES.slice(0, 6), ...LECCIONES.filter(l => guiaDe(l) === 'clavelina').slice(0, 10)].map(l => ['leccion:' + l.id, 96]));
async function abrir(n, w, h, datos = {}) {
  const p = await (await nav.newContext({ viewport: { width: w, height: h }, hasTouch: true, permissions: ['microphone'] })).newPage(); p.setDefaultTimeout(9000); p.on('pageerror', e => ok(false, `${n}: ${e}`));
  await p.addInitScript(v => {
    const i = { name: 'Piano USB', state: 'connected', onmidimessage: null }; navigator.requestMIDIAccess = async () => ({ inputs: new Map([['1', i]]), onstatechange: null }); window.midi = (...b) => i.onmidimessage({ data: new Uint8Array(b) });
    // Anota la frecuencia de cada tono que se crea: así se sabe qué metrónomo sonó.
    window.tonos = []; const V = AudioParam.prototype.setValueAtTime; AudioParam.prototype.setValueAtTime = function (v, t) { this.puesto ??= v; return V.call(this, v, t); }; const S = OscillatorNode.prototype.start; OscillatorNode.prototype.start = function (...a) { tonos.push(Math.round(this.frequency.puesto ?? this.frequency.value)); return S.apply(this, a); };
    if (!localStorage.length) for (const k in v) localStorage[k] = JSON.stringify(v[k]);
  }, { ajustes: { nivel: 'cero', avisoFuerza: false }, equipo: { pianoElegido: true, avisoSilencio: false }, usuarios: [{ id: '', nombre: 'Ana', color: '#d8431f' }], escenas: ['Tu mano derecha', 'Leer notas'], dias: { [hoy]: 60000 }, ...HECHAS, ...datos });
  await p.goto(DEV); await p.waitForSelector('.continuar'); return p;
}
const foto = (p, n) => p.screenshot({ path: `${SALIDA}es-${n}.png` });
const variable = (p, k) => p.evaluate(k => document.documentElement.style.getPropertyValue(k), k);
const tienda = async (p, t) => { await p.click('#menu [data-s=premios]'); await p.click('.pestanas button:has-text("Tienda")'); await p.click(`.tienda .segmentos button:has-text("${t}")`); await pausa(250); };
const casos = {
  async color() {
    const p = await abrir('color', 1180, 820); await tienda(p, 'Colores'); await foto(p, 'colores'); ok(await p.evaluate(() => getComputedStyle(document.querySelector('.rango button')).color !== getComputedStyle(document.querySelector('.rango button')).backgroundColor && [...document.querySelectorAll('.muestra.app i')].every(i => i.clientWidth > 20)), 'muestras y botón del título a la vista'); await p.click('.articulo:has-text("Mar")'); await pausa(250); await foto(p, 'color-compra'); await p.click('dialog .principal'); await pausa(300);
    ok(await variable(p, '--accion') === '#0b6fa4', 'comprar un color lo deja puesto'); await p.reload(); await p.waitForSelector('.continuar'); ok(await variable(p, '--fondo') === '#ebf3f8', 'se conserva al volver'); await pausa(900); await foto(p, 'mar');
    // Texto blanco sobre cada botón.
    const c = await p.evaluate(async () => { const { TIENDA } = await import('/src/tienda.ts'), l = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(x => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }; return TIENDA.filter(a => a.tipo === 'color').map(a => [a.nombre, +(1.05 / (l(a.colores[0]) + 0.05)).toFixed(1)]); });
    ok(c.every(x => x[1] >= 4.5), 'contraste de los botones: ' + c.map(x => x.join(' ')).join(', '));
    await tienda(p, 'Colores'); await p.click('.articulo:has-text("Mar")'); ok(await variable(p, '--accion') === '', 'quitarlo devuelve los de siempre');
  },
  async metronomo() {
    const p = await abrir('metronomo', 1180, 820); await tienda(p, 'Metrónomos'); await foto(p, 'metronomos'); await p.click('.articulo:has-text("Gotas")'); await pausa(200); await foto(p, 'metronomo-compra'); await p.evaluate(() => { tonos.length = 0; }); await p.click('dialog .oir'); await pausa(1300);
    const t = await p.evaluate(() => tonos.slice(0, 3).join()); ok(t === '700,480,480', 'se oye antes de comprar: ' + t); await p.click('dialog .principal'); await pausa(3300);
    const suena = f => p.evaluate(async con => { const A = await import('/src/audio.ts'); A.sesionDeAudio(con); tonos.length = 0; A.clic(true); A.sesionDeAudio(false); return tonos.join(); }, f);
    ok(await suena(false) === '700', 'suena el comprado'); ok(await suena(true) === '1760', 'con micrófono, el de siempre');
  },
  async titulo() {
    const p = await abrir('titulo', 1180, 820); const antes = await p.textContent('.titulo-puesto'); ok(antes.length > 3, 'parte con el rango: ' + antes); await p.click('#menu [data-s=premios]'); await p.click('.rango button'); await pausa(250); await foto(p, 'titulos');
    await p.click('dialog .titulos button:has-text("Primeras notas")'); await p.click('#menu [data-s=aprender]'); ok(await p.textContent('.titulo-puesto') === 'Primeras notas', 'elige uno ya ganado');
    await p.click('#quien'); ok(/Primeras notas/.test(await p.textContent('.persona')), 'también en «¿Quién toca?»'); await foto(p, 'personas'); await p.click('dialog .editar'); await p.click('dialog button:has-text("Cambiar título")'); await p.click('dialog .titulos button:has-text("Ninguno")'); await pausa(200); await p.keyboard.press('Escape'); await pausa(200); ok(!(await p.locator('.titulo-puesto').count()), 'se puede quitar');
  },
  async acompana() {
    const p = await abrir('acompana', 1180, 820); const quien = await p.evaluate(async () => { const T = await import('/src/tienda.ts'), E = await import('/src/elenco.ts'); return [E.QUIENES.filter(T.puedeAcompanar), E.QUIENES.find(q => !T.puedeAcompanar(q))].map(x => [x].flat().map(q => E.ELENCO[q].nombre)); });
    ok(quien[0].length > 0, 'ya son amigos: ' + quien[0]); const amigo = quien[0].at(-1); await p.click('#menu [data-s=premios]');
    await p.click(`.personaje:has-text("${quien[1][0]}")`); ok(/Cuando sean amigos/.test(await p.textContent('dialog')) && !(await p.locator('dialog button:has-text("Que me acompañe")').count()), 'con los demás, todavía no: ' + quien[1][0]); await p.keyboard.press('Escape');
    await p.click(`.personaje:has-text("${amigo}")`); await p.click('dialog button:has-text("Que me acompañe")'); await pausa(300); await foto(p, 'acompana'); await p.keyboard.press('Escape'); await p.click('#menu [data-s=aprender]'); await pausa(300); ok(await p.locator('.saludo .retrato').count() === 1, 'saluda contigo'); await foto(p, 'saludo');
    await p.click('#estado-midi'); await p.evaluate(async a => { const E = await import('/src/elenco.ts'); window.deEl = E.ELENCO[E.QUIENES.find(q => E.ELENCO[q].nombre === a)].color; }, amigo);
    while (await p.locator('.fila-unidad').count()) await p.locator('.fila-unidad').first().click();
    await p.locator('.paso', { hasText: 'Do central' }).first().click(); await p.click('dialog .principal'); await p.waitForSelector('#practica:not([hidden])');
    await p.evaluate(async () => { const P = await import('/src/practica.ts'); for (let i = 0; i < 1500 && !document.querySelector('.final[open]'); i++) { for (const t of P.porOir()) { midi(0x90, t, 90); midi(0x80, t, 0); } await new Promise(r => setTimeout(r, 20)); } });
    await p.waitForSelector('.final[open]'); ok((await p.textContent('.final .dicho')).startsWith(amigo + ':'), 'y cierra la lección: ' + await p.textContent('.final .dicho'));
  },
  async cel() {
    for (const [n, w, h] of [['alto', 390, 844], ['bajo', 844, 390]]) {
      const p = await abrir(n, w, h, { puesto: { companero: 'tempo', color: 'color-uva' }, compras: ['color-uva'] }); await pausa(900); await foto(p, 'cel-' + n); const sobra = () => p.evaluate(() => { const s = document.querySelector('#seccion'); return s.scrollWidth - s.clientWidth; });
      ok(await sobra() <= 1, `${n}: el saludo cabe`); for (const t of ['Metrónomos', 'Colores']) { await tienda(p, t); ok(await sobra() <= 1, `${n}: ${t} cabe`); }
      await p.click('.rango button'); await pausa(250); await foto(p, 'cel-titulos-' + n);
    }
  },
};
await Promise.all((process.argv[2]?.split(',') ?? Object.keys(casos)).map(n => casos[n]().catch(e => ok(false, `${n}: ${String(e).split('\n').slice(0, 3).join(' ')}`))));
await nav.close();
