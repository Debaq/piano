// Pedal: se pregunta una vez, cambia los textos y la app resuena por quien no tiene.
import { CHROMIUM, DEV, SALIDA } from './base.mjs';
import { chromium } from 'playwright-core';
const nav = await chromium.launch({ executablePath: CHROMIUM, args: ['--autoplay-policy=no-user-gesture-required'] });
const ok = (c, m) => { console.log(c ? 'ok   ' : 'FALLA', m); if (!c) process.exitCode = 1; };
const pausa = ms => new Promise(r => setTimeout(r, ms));
async function abrir(n, w, h, equipo = {}) {
  const p = await (await nav.newContext({ viewport: { width: w, height: h }, hasTouch: true })).newPage(); p.setDefaultTimeout(9000); p.on('pageerror', e => ok(false, `${n}: ${e}`));
  await p.addInitScript(v => {
    const i = { name: 'Piano USB', state: 'connected', onmidimessage: null }; navigator.requestMIDIAccess = async () => ({ inputs: new Map([['1', i]]), onstatechange: null }); window.midi = (...b) => i.onmidimessage({ data: new Uint8Array(b) });
    const C = AudioNode.prototype.connect; AudioNode.prototype.connect = function (d, ...r) { if (d instanceof AudioDestinationNode) { window.oye = this.context.createAnalyser(); oye.fftSize = 4096; C.call(this, oye); } return C.call(this, d, ...r); };
    window.volumen = () => { const x = new Float32Array(4096); oye.getFloatTimeDomainData(x); return Math.hypot(...x) / 64; };
    if (!localStorage.length) for (const k in v) localStorage[k] = JSON.stringify(v[k]);
  }, { ajustes: { nivel: 'cero', avisoFuerza: false }, equipo: { pianoElegido: true, avisoSilencio: false, eco: true, ...equipo }, usuarios: [{ id: '', nombre: 'Ana', color: '#d8431f' }], escenas: ['El pedal'] });
  await p.goto(DEV); await p.waitForSelector('.unidad');
  while (await p.locator('.etapa:not(.abierta)').count()) await p.locator('.etapa:not(.abierta) .etapa-cabeza').first().click();
  while (await p.locator('.fila-unidad').count()) await p.locator('.fila-unidad').first().click();
  return p;
}
const paso = (p, t) => p.locator('.paso', { hasText: t }).first().click();
/** Toca el primer acorde, lo suelta y mide cuánto queda sonando. */
async function resuena(p) {
  await p.click('dialog .principal'); await p.waitForSelector('#practica:not([hidden])'); await pausa(1500);
  return p.evaluate(async () => {
    const P = await import('/src/practica.ts'), e = [...P.porOir()], z = ms => new Promise(r => setTimeout(r, ms));
    for (const t of e) midi(0x90, t, 90); await z(300); const a = volumen(); for (const t of e) midi(0x80, t, 0); await z(550); return volumen() / a;
  });
}
const casos = {
  async sin() {
    const p = await abrir('sin', 390, 760); await p.click('#estado-midi'); await paso(p, 'Acordes sin huecos'); await p.waitForSelector('dialog :text("¿Tu piano tiene pedal?")'); await pausa(300); await p.screenshot({ path: SALIDA + 'pedal-pregunta.png' });
    await p.click('dialog button:has-text("No tiene")'); await pausa(300); ok(/Los dedos hacen el trabajo/.test(await p.textContent('dialog')), 'sin pedal, otro texto'); await p.screenshot({ path: SALIDA + 'pedal-sin.png' });
    const r = await resuena(p); ok(r > 0.15, 'sin pedal, la app resuena: ' + r.toFixed(3));
    await p.click('#pausa-flotante'); await p.click('#volver'); await paso(p, 'Un compás, una armonía'); ok(/Deja apretada cada tecla/.test(await p.textContent('dialog')), 'no vuelve a preguntar');
  },
  async con() {
    const p = await abrir('con', 1180, 820); await p.click('#estado-midi'); await paso(p, 'El agua, izquierda'); for (let i = 0; i < 4 && await p.locator('dialog.escena[open]').count(); i++) await p.click('dialog .principal'); await p.click('dialog button:has-text("Sí, tiene")'); ok(/el pedal une/.test(await p.textContent('dialog')), 'con pedal, el texto de siempre');
    await p.evaluate(() => document.querySelector('#hoja').close()); await paso(p, 'Acordes sin huecos'); // sin mano que acompañe
    const r = await resuena(p); ok(r < 0.1, 'con pedal, la app no agrega nada: ' + r.toFixed(3));
    await p.click('#volver'); await p.click('#menu [data-s=ajustes]'); const b = p.locator('button:has-text("Tiene pedal")'); await b.scrollIntoViewIfNeeded(); await pausa(200); await p.screenshot({ path: SALIDA + 'pedal-ajustes.png' });
    await p.click('button:has-text("No tiene")'); ok(await p.evaluate(() => JSON.parse(localStorage.equipo).pedal) === 'no', 'se cambia en Mi piano');
  },
  async otra() { const p = await abrir('otra', 1180, 820); await paso(p, 'Do central'); ok(!/pedal/.test(await p.textContent('dialog')), 'las demás lecciones no preguntan'); },
};
await Promise.all((process.argv[2]?.split(',') ?? Object.keys(casos)).map(n => casos[n]().catch(e => ok(false, `${n}: ${String(e).split('\n').slice(0, 3).join(' ')}`))));
await nav.close();
