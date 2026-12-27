// Oído avanzado: necesita el equipo sin otra carga.
import { CHROMIUM, SALIDA, SITIO } from './base.mjs';
import { chromium } from 'playwright-core'; import { readFileSync } from 'node:fs';
const nav = await chromium.launch({ executablePath: CHROMIUM, args: ['--autoplay-policy=no-user-gesture-required'] });
const ok = (c, m) => { console.log(c ? 'ok   ' : 'FALLA', m); if (!c) process.exitCode = 1; }; const pausa = ms => new Promise(r => setTimeout(r, ms));
const M = Object.fromEntries([27, 33, 39, 45, 51, 57, 63, 69, 75, 81, 87, 93, 99].map(m => [m, readFileSync(SALIDA + `crudo/${m}.f32`).subarray(0, 48000 * 4 * 2).toString('base64')]));
async function abrir(n, extra, w = 1180, h = 820, sw = 'allow') {
  const ctx = await nav.newContext({ viewport: { width: w, height: h }, hasTouch: true, serviceWorkers: sw }); const p = await ctx.newPage(); p.setDefaultTimeout(15000); p.on('pageerror', e => ok(false, `${n}: ${e}`));
  await p.addInitScript(() => { localStorage.ajustes ??= JSON.stringify({ nivel: 'cero', pianoElegido: true, avisoFuerza: false, avisoSilencio: false }); localStorage.equipo ??= JSON.stringify({ grave: 36, agudo: 96, pianoElegido: true, entrada: 'microfono', avisoSilencio: false });
    let c, d; const listo = () => { c ??= new AudioContext(); d ??= c.createMediaStreamDestination(); return d; };
    navigator.mediaDevices.getUserMedia = async () => listo().stream.clone();
    window.piano = (b64, rate, vol) => { listo(); const f = new Float32Array(Uint8Array.from(atob(b64), x => x.charCodeAt(0)).buffer), b = c.createBuffer(1, f.length, 48000), s = c.createBufferSource(); b.getChannelData(0).set(f); s.buffer = b; s.playbackRate.value = rate; const g = c.createGain(); g.gain.setValueAtTime(vol, c.currentTime); g.gain.setTargetAtTime(0, c.currentTime + .6, .06); s.connect(g).connect(d); s.start(); }; });
  await p.addInitScript(() => new MutationObserver(() => { const d = document.querySelector('dialog.escena[open]'); if (d) [...d.querySelectorAll('.acciones button')].at(d.textContent.includes('Saltar') ? 0 : -1).click(); }).observe(document, { subtree: true, childList: true, attributes: true }));
  if (extra) await p.addInitScript(extra); await p.goto(SITIO); await p.waitForSelector('.unidad'); return [p, ctx];
}
const toca = (p, t, vol = .3) => { const m = Object.keys(M).map(Number).sort((a, b) => Math.abs(a - t) - Math.abs(b - t))[0]; return p.evaluate(([b, r, v]) => piano(b, r, v), [M[m], 2 ** ((t - m) / 12), vol]); };
const foto = (p, n) => p.screenshot({ path: `${SALIDA}av-${n}.png` }); const equipo = p => p.evaluate(() => JSON.parse(localStorage.equipo).oido);
const elegir = async p => { await p.click('#menu [data-s=ajustes]'); await p.click('button:has-text("Oído avanzado")'); }; const titulo = (p, t) => p.waitForSelector(`dialog h2:has-text("${t}")`);
const casos = {
  async detecta() {
    const [p] = await abrir('detecta'); await p.click('#menu [data-s=ajustes]'); await p.click('button:has-text("Detectar teclas")'); ok(/clásico confunde/.test(await p.textContent('.panel:has(#rango) .nota')), 'detectar con el clásico: explica qué hacer');
    await elegir(p); await titulo(p, 'Oído avanzado listo'); await p.click('dialog button:has-text("Después")');
    for (const [n, ts] of [[49, [36, 84]], [25, [48, 72]], [76, [28]], [61, [36, 96]], [32, [53]], [37, [48, 84]]]) {
      await p.click('button:has-text("Detectar teclas")'); for (const [i, t] of ts.entries()) { await p.waitForSelector(`button:has-text("${i ? 'Ahora la más aguda' : 'Toca la tecla más grave'}")`); const antes = await p.textContent('.panel:has(#rango) > button'); let k = 0; do { await pausa(300); await toca(p, t); await pausa(900); k++; } while (k < 6 && await p.textContent('.panel:has(#rango) > button') === antes); console.log('     tono', t, 'a la', k); }
      await p.waitForSelector('button:has-text("Detectar teclas")'); const r = await p.textContent('#rango'); ok(r.startsWith(n + ' teclas'), `detecta ${n}: ${r}`); await pausa(300); }
  },
  async todo() {
    const [p, ctx] = await abrir('todo'); await p.click('#menu [data-s=ajustes]'); await pausa(400); await foto(p, 'panel'); await p.click('button:has-text("Oído avanzado")'); await titulo(p, 'Oído avanzado listo'); await foto(p, 'listo');
    ok(await equipo(p) === 'avanzado', 'queda elegido: ' + await p.textContent('dialog .texto')); await p.click('dialog button:has-text("Probar mi Oído")'); await p.waitForFunction(() => document.querySelector('.pide').textContent === 'Toca cualquier tecla');
    for (const [t, n] of [[60, 'Do'], [66, 'Fa'], [55, 'Sol'], [72, 'Do']]) { let x; for (let k = 0; k < 2 && !x?.startsWith('Oí ' + n); k++) { await toca(p, t, .15); await pausa(900); x = await p.textContent('.pide'); } ok(x.startsWith('Oí ' + n), `probar: tono ${t} → ${x}`); } await foto(p, 'probar'); await p.click('dialog button:has-text("Listo")');
    await p.waitForFunction(() => navigator.serviceWorker.controller); await ctx.setOffline(true); await p.reload(); await p.waitForSelector('.unidad'); await p.click('.paso >> nth=0'); await p.click('dialog:not(.escena) .principal'); await p.waitForSelector('#practica:not([hidden])'); await pausa(2500);
    let t0; for (let i = 0; i < 60 && !(await p.isVisible('.final[open]')); i++) { await toca(p, 60); await pausa(850); if (i === 3) { t0 = await p.textContent('#cuenta'); await foto(p, 'leccion'); } } const c = await p.textContent('#cuenta'); ok(Number(t0.split(' ')[0]) >= 2, `sin internet, lección con piano real: ${t0} → ${c}`); ok(await p.isVisible('.final[open]'), 'termina la lección'); ok(!(await p.locator('.recado').count()), 'sin avisos de falla'); await foto(p, 'final');
  },
  /** Un aparato apurado pierde 10 ms de micrófono: se cosen, y los silencios de verdad quedan. */
  async corte() {
    const texto = readFileSync(new URL('../public/captura.js', import.meta.url), 'utf8');
    const pasar = x => { let C; const sale = []; new Function('sampleRate', 'AudioWorkletProcessor', 'registerProcessor', texto)(48000, class { port = { postMessage: b => sale.push(...b) }; }, (_, c) => { C = c; }); const c = new C(); for (let i = 0; i < x.length; i += 128) c.process([[x.subarray(i, i + 128)]]); return sale; };
    const tono = Float32Array.from({ length: 48000 }, (_, i) => 0.3 * Math.sin(i * 0.05 + 0.3)), salto = x => Math.max(...x.slice(1).map((v, i) => Math.abs(v - x[i])));
    const igual = pasar(tono); ok(igual.every((v, i) => v === tono[i]), 'sin cortes, el sonido pasa intacto');
    const roto = tono.slice().fill(0, 20000, 20480), sano = pasar(roto); ok(salto([...roto]) > 0.1 && salto(sano) < 0.03 && sano.length < igual.length, `corte de 10 ms cosido: salto ${salto([...roto]).toFixed(2)} → ${salto(sano).toFixed(3)}`);
    const callado = tono.slice().fill(0, 20000, 32000); ok(pasar(callado).every((v, i) => v === callado[i]), 'un silencio de verdad queda igual');
  },
  async malas() {
    const [p] = await abrir('malas', () => { localStorage.leccionX = 1; }); await elegir(p); await titulo(p, 'Oído avanzado listo'); await p.click('dialog button:has-text("Después")'); await p.click('#menu [data-s=aprender]'); await p.click('.paso >> nth=0'); await p.click('dialog:not(.escena) .principal'); await p.waitForSelector('#practica:not([hidden])'); await pausa(2500);
    for (let i = 0; i < 3; i++) { await toca(p, 65); await pausa(900); } const c = await p.textContent('#cuenta'); ok(/^0 bien/.test(c) && !/ 0 mal/.test(c), 'nota equivocada: ' + c + (await p.locator('.recado').count() ? '. Aviso en pantalla: ' + await p.locator('.recado').first().textContent() : ''));
    await p.click('#volver'); await p.waitForSelector('.unidad'); await p.click('#menu [data-s=ajustes]'); await p.click('button:has-text("Borrar la descarga")'); await p.waitForSelector('button:has-text("Entrenar con mi piano")'); ok(await equipo(p) === 'clasico' && !(await p.evaluate(() => caches.has('oido-avanzado'))), 'borrar vuelve al clásico');
  },
  async danada() { const [p] = await abrir('danada'); await p.route('**/oido-avanzado.bin*', r => r.fulfill({ body: Buffer.alloc(5000) })); await elegir(p); await titulo(p, 'No pude activarlo'); ok(await equipo(p) !== 'avanzado', 'descarga dañada no se activa'); await foto(p, 'danada'); },
  async cancelar() { const [p] = await abrir('cancelar'); await p.route('**/oido-avanzado.bin*', async r => { await pausa(2500); await r.continue().catch(() => {}); }); await elegir(p); await titulo(p, 'Oído avanzado'); await pausa(300); await foto(p, 'bajando'); await p.click('dialog button:has-text("Cancelar")'); await pausa(3500); ok(await equipo(p) !== 'avanzado' && !(await p.isVisible('dialog')), 'cancelar no lo activa'); },
  async lento() { const [p] = await abrir('lento', undefined, 1180, 820, 'block'); await p.route('**/*worker*.js', async r => { const q = await r.fetch(); await r.fulfill({ response: q, body: 'const T=performance.now.bind(performance);performance.now=()=>T()*30;' + await q.text() }); }); await elegir(p); await titulo(p, 'Muy pesado'); ok(await equipo(p) !== 'avanzado', 'aparato lento: sigue el clásico'); await foto(p, 'lento'); },
  async perdida() { const [p] = await abrir('perdida', () => { const e = JSON.parse(localStorage.equipo); if (!sessionStorage.x) { sessionStorage.x = 1; localStorage.equipo = JSON.stringify({ ...e, oido: 'avanzado' }); } }, 844, 390); await p.click('.paso >> nth=0'); await p.click('dialog:not(.escena) .principal'); await p.waitForSelector('#practica:not([hidden])'); await p.waitForSelector('.recado'); ok(await equipo(p) === 'clasico', 'si se borró la descarga: ' + await p.textContent('.recado')); await foto(p, 'recado'); await p.mouse.click(812, 34); await p.click('#volver'); await p.click('#menu [data-s=ajustes]'); await pausa(400); await p.locator('.sub').first().scrollIntoViewIfNeeded(); await foto(p, 'panel-cel'); },
};
const pide = process.argv[2]?.split(',') ?? Object.keys(casos); await Promise.all(pide.map(n => casos[n]().catch(e => ok(false, `${n}: ${String(e).split('\n').slice(0, 3).join(' ')}`)))); await nav.close();
