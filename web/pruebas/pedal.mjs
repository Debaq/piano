// Pedal: se pregunta una vez, cambia los textos, la app resuena por quien no tiene y mira el pie de quien sí.
import { CHROMIUM, DEV, SALIDA, enPantalla } from './base.mjs';
import { chromium } from 'playwright-core';
const nav = await chromium.launch({ executablePath: CHROMIUM, args: ['--autoplay-policy=no-user-gesture-required'] });
const ok = (c, m) => { console.log(c ? 'ok   ' : 'FALLA', m); if (!c) process.exitCode = 1; };
const pausa = ms => new Promise(r => setTimeout(r, ms));
async function abrir(n, w, h, equipo = {}) {
  const p = await (await nav.newContext({ viewport: { width: w, height: h }, hasTouch: true })).newPage(); p.setDefaultTimeout(9000); await enPantalla(p); p.on('pageerror', e => ok(false, `${n}: ${e}`));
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
    const r = await resuena(p); ok(r > 0.08, 'sin pedal, la app resuena: ' + r.toFixed(3));
    await p.click('#pausa-flotante'); await p.click('#volver'); await paso(p, 'Un compás, una armonía'); ok(/Deja apretada cada tecla/.test(await p.textContent('dialog')), 'no vuelve a preguntar');
  },
  async con() {
    const p = await abrir('con', 1180, 820); await p.click('#estado-midi'); await paso(p, 'El agua, izquierda'); for (let i = 0; i < 4 && await p.locator('dialog.escena[open]').count(); i++) await p.click('dialog .principal'); await p.click('dialog button:has-text("Sí, tiene")'); await p.waitForSelector('dialog :text("Arpegios de punta a punta")'); ok(/el pedal une/.test(await p.textContent('dialog')), 'con pedal, el texto de siempre');
    await p.evaluate(() => document.querySelector('#hoja').close()); await paso(p, 'Acordes sin huecos'); // sin mano que acompañe
    const r = await resuena(p); ok(r < 0.05, 'con pedal, la app no agrega nada: ' + r.toFixed(3));
    await p.click('#volver'); await p.click('#menu [data-s=ajustes]'); const b = p.locator('button:has-text("Tiene pedal")'); await b.scrollIntoViewIfNeeded(); await pausa(200); await p.screenshot({ path: SALIDA + 'pedal-ajustes.png' });
    await p.click('button:has-text("No tiene")'); ok(await p.evaluate(() => JSON.parse(localStorage.equipo).pedal) === 'no', 'se cambia en Mi piano');
  },
  async juez() {
    const p = await abrir('juez', 1180, 820);
    const r = await p.evaluate(async () => {
      const { JuezPedal, cambiosDeArmonia, resumenPedal } = await import('/src/pedal.ts');
      // Tres acordes, en 0, 4 y 8 s; `pie`: [segundo, abajo].
      const con = (pie, ligada = false, cambia = true) => { const j = new JuezPedal(), e = [...pie.map(([t, b]) => [t, () => j.pisar(b, t)]), ...[0, 4, 8].map(t => [t, () => j.compas(t, cambia, ligada)]), ...Array.from({ length: 95 }, (_, i) => [i / 10 + 0.05, () => j.revisar(i / 10 + 0.05)])].sort((a, b) => a[0] - b[0]); for (const [, f] of e) f(); return Object.values(j.cuenta).join(); };
      return { bien: con([[0.3, true], [4.1, false], [4.4, true], [8.2, false], [8.5, true]]), siempre: con([[0.3, true]]), hueco: con([[0.3, true], [3.5, false], [4.3, true], [7.5, false]]), ligado: con([[0.3, true], [3.5, false], [4.3, true], [7.5, false]], true), nada: con([]), una: con([[0.3, true], [4.1, false]]), igual: con([[0.3, true]], false, false),
        armonia: cambiosDeArmonia(new Float64Array([60, 0, 1, 1, 64, 1, 1, 1, 48, 4, 4, 2, 65, 8, 4, 1]), new Float64Array([0, 4, 8, 12])).join(), textos: [resumenPedal(), resumenPedal({ justo: 0, mezcla: 0, hueco: 0 }), resumenPedal({ justo: 3, mezcla: 0, hueco: 0 }), resumenPedal({ justo: 1, mezcla: 2, hueco: 0 }), resumenPedal({ justo: 0, mezcla: 0, hueco: 2 })] };
    });
    const { textos, ...casos } = r, pide = { bien: '2,0,0', siempre: '0,2,0', hueco: '0,0,2', ligado: '0,0,0', nada: '0,0,0', una: '1,0,0', igual: '0,0,0', armonia: 'false,false,true,false' };
    for (const k in pide) ok(casos[k] === pide[k], `juez, ${k}: ${casos[k]}`); console.log(textos);
  },
  /** Acordes sin huecos: cambia bien, lo deja pisado y suelta antes. */
  async pie() {
    const p = await abrir('pie', 844, 390, { pedal: 'si' }); await p.click('#estado-midi'); await paso(p, 'Acordes sin huecos'); await p.click('dialog .principal'); await p.waitForSelector('#practica:not([hidden])'); await pausa(1300); // en el primer segundo el motor no evalúa: es la entrada
    ok(await p.isHidden('#pie'), 'sin pisar no aparece');
    const acorde = async () => { const n = await p.evaluate(async () => { const P = await import('/src/practica.ts'); let e = []; for (let i = 0; i < 400 && !(e = [...P.porOir()]).length; i++) await new Promise(r => setTimeout(r, 20)); window.van = e; for (const t of e) midi(0x90, t, 90); return e.length; }); toco = Date.now(); return n; };
    const suelta = () => p.evaluate(() => { for (const t of van) midi(0x80, t, 0); }), pie = b => p.evaluate(b => midi(0xb0, 64, b ? 127 : 0), b), dice = () => p.textContent('#pie-dice');
    // La app espera cada acorde recién al llegar a su compás: 4 pulsos a 56.
    let toco = 0; const listo = () => pausa(toco + 4450 - Date.now());
    ok(await acorde() > 1, 'primer acorde'); await pie(true); await pausa(250); const a = await p.evaluate(() => volumen()); await suelta(); await pausa(500); const b = await p.evaluate(() => volumen()); ok(b / a > 0.3, 'con el pie abajo sigue sonando: ' + (b / a).toFixed(2)); ok(await p.isVisible('#pie'), 'aparece al pisar');
    await listo(); await acorde(); await pausa(100); await pie(false); ok(await dice() === '¡Justo!', 'cambio justo'); await pausa(200); await pie(true); await p.screenshot({ path: SALIDA + 'pedal-justo.png' }); await suelta();
    await listo(); await acorde(); await pausa(900); ok(await dice() === 'Suelta y pisa', 'quedó pisado: ' + await dice()); await suelta(); await pie(false);
    await pausa(700); const c = await p.evaluate(() => volumen()); ok(c < a * 0.1, 'al soltar se apaga: ' + (c / a).toFixed(3));
    await listo(); await acorde(); await pausa(200); ok(await dice() === 'Espera a la mano', 'hueco: ' + await dice()); await suelta();
    await p.waitForSelector('dialog.final', { timeout: 15000 }); const t = await p.textContent('#final-detalle'); ok(/Pedal: 1 de 3 cambios a tiempo\./.test(t), t); await pausa(1200); ok(await p.textContent('.puntaje') === '100%', 'no baja el puntaje'); await p.screenshot({ path: SALIDA + 'pedal-final.png' });
  },
  async pisa() { const p = await abrir('pisa', 1180, 820); await p.click('#estado-midi'); await p.evaluate(() => midi(0xb0, 64, 127)); await paso(p, 'Acordes sin huecos'); ok(/cambia el pedal/.test(await p.textContent('dialog')), 'si ya pisó, no pregunta'); },
  async otra() { const p = await abrir('otra', 1180, 820); await paso(p, 'Do central'); ok(!/pedal/.test(await p.textContent('dialog')), 'las demás lecciones no preguntan'); },
};
await Promise.all((process.argv[2]?.split(',') ?? Object.keys(casos)).map(n => casos[n]().catch(e => ok(false, `${n}: ${String(e).split('\n').slice(0, 3).join(' ')}`))));
await nav.close();
