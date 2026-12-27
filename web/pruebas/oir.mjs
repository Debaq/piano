// Que la app siempre pueda oír, que cerrar la cápsula no cueste teclas y el regalo de una sola vez.
import { CHROMIUM, SALIDA, SITIO } from './base.mjs';
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';

const nav = await chromium.launch({ executablePath: CHROMIUM, args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
const ok = (c, m) => { console.log(c ? 'ok   ' : 'FALLA', m); if (!c) process.exitCode = 1; };
const pausa = ms => new Promise(r => setTimeout(r, ms));
/** Un aparato sin piano por cable, como un teléfono con Chrome. */
async function abrir(n, ls = {}, w = 390, h = 800) {
  const p = await (await nav.newContext({ viewport: { width: w, height: h }, hasTouch: true })).newPage();
  p.setDefaultTimeout(9000);
  p.on('pageerror', e => ok(false, `${n}: ${e}`));
  await p.addInitScript(v => {
    navigator.requestMIDIAccess = async () => ({ inputs: new Map(), onstatechange: null });
    window.pedidos = 0;
    const g = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = c => { window.pedidos++; return g(c).then(s => (window.flujo = s)); };
    if (!localStorage.length) for (const k in v) localStorage[k] = JSON.stringify(v[k]);
  }, { ajustes: { nivel: 'cero', pianoElegido: true, avisoFuerza: false, avisoSilencio: false }, usuarios: [{ id: '', nombre: 'Ana', color: '#d8431f' }], escenas: ['Tu mano derecha'], ...ls });
  await p.goto(SITIO);
  await p.waitForSelector('.unidad');
  return p;
}
const foto = (p, n) => p.screenshot({ path: `${SALIDA}oi-${n}.png` });
const leer = (p, k) => p.evaluate(k => JSON.parse(localStorage[k] ?? 'null'), k);
const tocar = async p => {
  await p.click('#menu [data-s=canciones]');
  await p.click('.fila-cancion .abrir:has-text("El puente")');
  await p.click('dialog button:text-is("Paso")');
};
const saldo = async p => Number(await p.locator('.cabecera .saldo .monedas').first().textContent());
const ahora = (() => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; })();
const YA = { juegos: { regalos: ['diciembre-2026'] } };

const casos = {
  async micro() {
    const p = await abrir('micro');
    await tocar(p);
    await p.waitForSelector('dialog .como-oigo'); await foto(p, 'pregunta');
    ok(await p.isHidden('#practica'), 'pregunta antes de partir');
    await p.click('dialog button:has-text("Con el micrófono")');
    await p.waitForSelector('#practica:not([hidden])');
    ok(await p.evaluate(() => pedidos) === 1 && (await leer(p, 'ajustes')).entrada === 'microfono', 'pide el micrófono y lo recuerda');
    await p.reload(); await p.waitForSelector('.unidad');
    await tocar(p); await p.waitForSelector('#practica:not([hidden])');
    ok(await p.evaluate(() => pedidos) === 1, 'la próxima vez lo enciende sin preguntar');
    await p.evaluate(() => { const t = flujo.getTracks()[0]; t.stop(); t.dispatchEvent(new Event('ended')); });
    await p.waitForSelector('.recado'); ok(await p.evaluate(() => pedidos) === 2 && await p.evaluate(() => flujo.getTracks()[0].readyState) === 'live', 'si se corta a mitad de camino, lo recupera');
  },
  async pantalla() {
    const p = await abrir('pantalla');
    await tocar(p); await p.click('dialog button:has-text("Toco en la pantalla")');
    await p.waitForSelector('#practica:not([hidden])');
    await p.click('#pausa-flotante'); await p.click('#volver'); await p.waitForSelector('dialog[open]'); await p.keyboard.press('Escape');
    await tocar(p); await p.waitForSelector('#practica:not([hidden])');
    ok(await p.evaluate(() => pedidos) === 0, 'en la pantalla no vuelve a preguntar');
    const q = await abrir('cable');
    await tocar(q); await q.click('dialog button:has-text("Con cable USB")');
    await q.waitForSelector('.recado'); ok(await q.isVisible('dialog .como-oigo'), 'sin piano en el cable, avisa y deja elegir otra cosa');
    await q.keyboard.press('Escape'); await pausa(200); ok(await q.isHidden('#practica'), 'cerrar la pregunta no abre nada');
  },
  async capsula() {
    const p = await abrir('capsula', { ...YA, dias: { [ahora]: 60 * 100 } });
    await p.click('#menu [data-s=premios]'); await p.click('.pestanas button:has-text("Gramola")');
    await p.waitForSelector('.giro.principal'); const s = await saldo(p);
    const gira = async () => { await p.click('.giro.principal'); await p.waitForSelector('.capsula'); await pausa(300); };
    await gira(); await foto(p, 'capsula');
    ok(!/tu piano/.test(await p.textContent('dialog')), 'sin cómo oír, no pide tocar el piano');
    await p.keyboard.press('Escape'); await pausa(300);
    ok(await saldo(p) === s && !(await leer(p, 'gramola')).sacadas.length, `cerrar la cápsula no cuesta: ${s}`);
    const espera = (await leer(p, 'gramola')).sinAbrir.blanco;
    await gira(); await p.reload(); await p.waitForSelector('#menu');
    await p.click('#menu [data-s=premios]'); await p.click('.pestanas button:has-text("Gramola")'); await p.waitForSelector('.giro.principal');
    ok(await saldo(p) === s, 'cerrar la app tampoco');
    await gira(); await p.locator('.capsula').dispatchEvent('click'); await p.waitForSelector('.destello');
    ok((await leer(p, 'gramola')).sacadas.join() === espera, 'al volver sale lo que estaba esperando');
    await p.click('dialog button:has-text("Listo")'); await pausa(300);
    ok(await saldo(p) === s - 25, 'se cobra una vez, al abrirla'); await foto(p, 'gramola');
    await p.click('.ultimo-premio'); await p.waitForSelector('.destello'); ok(true, 'lo último que salió se puede volver a ver');
  },
  async oye() {
    const p = await abrir('oye', { ...YA, dias: { [ahora]: 60 * 100 }, ajustes: { nivel: 'cero', pianoElegido: true, avisoFuerza: false, avisoSilencio: false, entrada: 'microfono' }, equipo: { entrada: 'microfono', pianoElegido: true } });
    await p.click('#menu [data-s=premios]'); await p.click('.pestanas button:has-text("Gramola")'); await p.click('.giro.principal');
    await p.waitForSelector('.capsula, .destello'); await pausa(1200);
    ok(await p.evaluate(() => pedidos) === 1, 'con micrófono, la cápsula lo enciende sola');
  },
  async regalo() {
    const p = await abrir('regalo', { 'leccion:do-central': 100 });
    await p.click('.sorpresa'); await p.waitForSelector('dialog .confeti, dialog .principal'); await pausa(300); await foto(p, 'regalo');
    ok((await p.textContent('dialog')).includes('+200 teclas blancas'), 'regalo de 200');
    await p.click('dialog .principal'); await pausa(200);
    const total = async () => Object.values((await leer(p, 'juegos')).blancas).reduce((a, b) => a + b, 0);
    ok(await total() === 200, 'suma 200'); await p.reload(); await p.waitForSelector('.unidad');
    ok(!(await p.locator('.sorpresa').count()) && await total() === 200, 'una sola vez');
    const junto = await p.evaluate(async () => localStorage.juegos); ok(junto.includes('diciembre-2026'), 'queda anotado');
    const q = await abrir('nuevo'); ok(!(await q.locator('.sorpresa').count()), 'quien recién llega no lo recibe');
  },
};
casos.avisos = async () => {
  const p = await abrir('avisos', YA); await p.waitForSelector('.novedades'); await foto(p, 'novedades');
  ok(await p.evaluate(() => { const s = document.getElementById('seccion'); return s.scrollWidth <= s.clientWidth + 1; }), 'novedades sin desborde');
  await p.click('.novedades button'); await p.reload(); await p.waitForSelector('.unidad');
  ok(!(await p.locator('.novedades').count()), 'las novedades se cuentan una vez');
  await p.click('#menu [data-s=ajustes]'); await p.fill('.hora', '07:30'); await p.locator('.recordatorio').scrollIntoViewIfNeeded(); await pausa(700); await foto(p, 'recordatorio');
  const [baja] = await Promise.all([p.waitForEvent('download'), p.click('button:has-text("Agregar a mi calendario")')]);
  const ics = readFileSync(await baja.path(), 'utf8');
  ok(/DTSTART:\d{8}T073000\r\n/.test(ics) && ics.includes('RRULE:FREQ=DAILY') && ics.includes('BEGIN:VALARM'), 'evento diario a las 7:30 con alarma');
  // El aviso con la app cerrada: se despierta al trabajador como lo haría el navegador.
  await p.context().grantPermissions(['notifications'], { origin: new URL(SITIO).origin });
  await p.evaluate(() => navigator.serviceWorker.ready);
  const sw = p.context().serviceWorkers()[0] ?? await p.context().waitForEvent('serviceworker');
  const prueba = estado => sw.evaluate(async e => {
    const d = new Date(), hoy = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; if (e.practico) e.practico = hoy;
    for (const n of await registration.getNotifications()) n.close();
    await (await caches.open('recordatorio')).put('./recordatorio.json', new Response(JSON.stringify(e)));
    let muestra = 0; const de = registration.showNotification; registration.showNotification = async () => { muestra++; };
    await recordar(); await recordar(); registration.showNotification = de; return muestra;
  }, estado);
  ok(await prueba({ hora: '00:00' }) === 1, 'avisa una vez al día');
  ok(await prueba({ hora: '00:00', practico: '1' }) === 0, 'si ya practicó, no avisa');
  ok(await prueba({ hora: '' }) === 0, 'apagado no avisa');
};
await Promise.all((process.argv[2]?.split(',') ?? Object.keys(casos)).map(n => casos[n]().catch(e => ok(false, `${n}: ${String(e).split('\n').slice(0, 3).join(' ')}`))));
await nav.close();
