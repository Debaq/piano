// «Grabarme» en una canción: por cable, con micrófono y saliendo a la mitad. El archivo se abre y se mide.
import { CHROMIUM, DEV, SALIDA } from './base.mjs';
import { chromium } from 'playwright-core';
import { spawnSync } from 'node:child_process';
const nav = await chromium.launch({ executablePath: CHROMIUM, args: ['--autoplay-policy=no-user-gesture-required'] });
const ok = (c, m) => { console.log(c ? 'ok   ' : 'FALLA', m); if (!c) process.exitCode = 1; };
const pausa = ms => new Promise(r => setTimeout(r, ms));
async function abrir(n, entrada, w = 412, h = 860) {
  const p = await (await nav.newContext({ viewport: { width: w, height: h }, hasTouch: true, serviceWorkers: 'block', acceptDownloads: true })).newPage(); p.setDefaultTimeout(9000); p.on('pageerror', e => ok(false, `${n}: ${e}`));
  await p.addInitScript(entrada => {
    const i = { name: 'Piano USB', state: 'connected', onmidimessage: null };
    navigator.requestMIDIAccess = async () => ({ inputs: new Map(entrada === 'midi' ? [['1', i]] : []), onstatechange: null });
    window.midi = (...b) => i.onmidimessage({ data: new Uint8Array(b) });
    // Un micrófono que oye un La de 440 Hz todo el rato.
    navigator.mediaDevices.getUserMedia = async () => { const c = window.cm ??= new AudioContext(), d = c.createMediaStreamDestination(), o = c.createOscillator(), g = c.createGain(); o.frequency.value = 440; g.gain.value = 0.1; o.connect(g).connect(d); o.start(); return d.stream; };
    localStorage.usuarios ??= JSON.stringify([{ id: '', nombre: 'Ana', color: '#d8431f' }]); localStorage.escenas ??= '["Tu mano derecha"]'; localStorage.ajustes ??= JSON.stringify({ nivel: 'cero', pianoElegido: true, avisoFuerza: false, avisoSilencio: false, volumen: 0, metronomo: true, entrada });
  }, entrada);
  await p.goto(DEV); await p.waitForSelector('.unidad'); await p.click('#menu [data-s=canciones]'); await p.waitForSelector('.cancion'); return p;
}
const hoja = async p => { await p.click('.abrir:has-text("El puente")'); await p.waitForSelector('dialog .grabarme:visible'); };
/** Toca lo que la app pide, por cable, hasta el final o hasta `tope` notas. */
const tocar = (p, tope = 9999) => p.evaluate(async tope => {
  const P = await import('/src/practica.ts'); let n = 0;
  for (let k = 0; k < 3000 && n < tope && !document.querySelector('.final[open]'); k++) {
    for (const t of P.porOir()) { midi(0x90, t, 90); setTimeout(() => midi(0x80, t, 0), 150); n++; }
    await new Promise(r => setTimeout(r, 160));
  }
}, tope);
async function mide(p, boton, nombre) {
  const [d] = await Promise.all([p.waitForEvent('download'), p.click(boton)]); const f = SALIDA + nombre; await d.saveAs(f);
  const t = spawnSync('ffmpeg', ['-hide_banner', '-i', f, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' }).stderr, [, m, s] = [...t.matchAll(/time=\d+:(\d+):([\d.]+)/g)].at(-1) ?? [0, 0, 0];
  return { nombre: d.suggestedFilename(), segundos: m * 60 + +s, volumen: +(/max_volume: ([-\d.]+)/.exec(t)?.[1] ?? -99) };
}
const FILA = 'dialog .toma';
const casos = {
  /** El piano suena solo y la app está sin volumen: igual queda lo tocado. */
  async cable() {
    const p = await abrir('cable', 'midi'); await p.click('#estado-midi'); await hoja(p); ok(!await p.isVisible('dialog .ver-grabaciones'), 'sin grabaciones, no ofrece verlas');
    await p.click('dialog .grabarme:visible'); ok(await p.getAttribute('dialog .grabarme:visible', 'aria-pressed') === 'true', 'queda marcado'); await p.screenshot({ path: SALIDA + 'toma-hoja.png' });
    const t0 = Date.now(); await p.click('dialog .principal:visible'); await p.waitForSelector('#practica.tocando'); ok(await p.textContent('#grabando') === 'Grabando', 'avisa que graba');
    await tocar(p, 3); await p.screenshot({ path: SALIDA + 'toma-tocando.png' }); await p.click('#pausa-flotante'); const quieta = Date.now(); await pausa(3000); await p.click('#tocar'); const pausado = Date.now() - quieta;
    await tocar(p); await p.waitForSelector(FILA); const tardo = (Date.now() - t0 - pausado) / 1000; await pausa(300); await p.screenshot({ path: SALIDA + 'toma-final.png' });
    const x = await mide(p, `${FILA} button:has-text("Guardar")`, 'toma-cable'); ok(Math.abs(x.segundos - tardo) < 2.5, `dura lo tocado, sin la pausa: ${x.segundos} de ${tardo.toFixed(1)} s`); ok(x.volumen > -30, `suena, aunque la app esté sin volumen: ${x.volumen} dB`); ok(/^El puente de Londres.* \d{4}-\d\d-\d\d\.(m4a|webm)$/.test(x.nombre), x.nombre);
    await p.click(`${FILA} .redondo`); await p.waitForSelector(`${FILA} .redondo[aria-label=Pausa]`); await p.waitForFunction(() => /^0:0[1-9] de/.test(document.querySelector('dialog .toma small').textContent)); ok(true, 'se escucha ahí mismo');
    // De nuevo, sin haber guardado nada a mano.
    await p.click('dialog button:has-text("Otra vez")'); await p.waitForSelector('#practica.tocando'); ok(await p.textContent('#grabando') === 'Grabando', 'otra vez: sigue grabando'); await tocar(p); await p.waitForSelector(FILA);
    await p.click('dialog button:has-text("Otras canciones")'); await p.waitForSelector('.cancion'); await hoja(p); await p.click('dialog .ver-grabaciones:has-text("2")'); await p.waitForSelector(FILA); ok(await p.locator(FILA).count() === 2, 'quedan las dos'); await p.screenshot({ path: SALIDA + 'toma-lista.png' });
    const b = p.locator(`${FILA} >> nth=0 >> button`, { hasText: 'Borrar' }); await b.click(); await p.locator(`${FILA} >> nth=0 >> button`, { hasText: 'Sí, borrar' }).click(); await p.waitForFunction(() => document.querySelectorAll('dialog .toma').length === 1); ok(true, 'se borra una, preguntando');
    await p.reload(); await p.waitForSelector('.unidad'); await p.click('#menu [data-s=ajustes]'); await p.waitForSelector('.ver-grabaciones:has-text("1")'); ok(true, 'al abrir de nuevo sigue, en Mi piano');
    await p.setViewportSize({ width: 844, height: 390 }); await p.click('.ver-grabaciones'); await p.waitForSelector(FILA); await pausa(200); await p.screenshot({ path: SALIDA + 'toma-lista-acostado.png' });
  },
  /** Vuelve antes de terminar: unos segundos se botan; más, se guardan. */
  async sale() {
    const p = await abrir('sale', 'midi', 844, 390); await p.click('#estado-midi'); await hoja(p); await p.click('dialog .grabarme:visible'); await p.screenshot({ path: SALIDA + 'toma-hoja-acostado.png' });
    for (const [s, quedan] of [[2, 0], [11, 1]]) {
      await p.click('dialog .principal:visible'); await p.waitForSelector('#practica.tocando'); await tocar(p, 2); await pausa(s * 1000); await p.click('#pausa-flotante'); await p.click('#volver'); await p.waitForSelector('dialog .grabarme:visible'); await pausa(700);
      ok(await p.evaluate(async () => (await (await import('/src/toma.ts')).tomas()).length) === quedan, `sale a los ${s} s: quedan ${quedan}`);
    }
    ok(await p.isVisible('.recado:has-text("Guardé lo que alcanzaste")'), 'y lo dice');
  },
  /** Con micrófono queda lo que suena en la pieza. */
  async microfono() {
    const p = await abrir('microfono', 'microfono'); await hoja(p); await p.click('dialog .grabarme:visible'); await p.click('dialog .principal:visible'); await p.waitForSelector('#practica.tocando');
    await p.evaluate(async () => { const P = await import('/src/practica.ts'); for (let k = 0; k < 3000 && !document.querySelector('.final[open]'); k++) { for (const t of P.porOir()) P.notaTocada(t); await new Promise(r => setTimeout(r, 160)); } });
    await p.waitForSelector(FILA); const x = await mide(p, `${FILA} button:has-text("Guardar")`, 'toma-microfono'); ok(x.volumen > -20 && x.volumen <= 0, `se oye el micrófono, sin reventar: ${x.volumen} dB, ${x.segundos} s`);
    await p.click(`${FILA} .redondo`); await p.waitForSelector(`${FILA} .redondo[aria-label=Pausa]`); await p.click('dialog button:has-text("Otra vez")'); await p.waitForSelector('#practica.tocando'); ok(await p.evaluate(async () => (await import('/src/microfono.ts')).activo()), 'después de escucharse, el micrófono vuelve');
  },
};
await Promise.all((process.argv[2]?.split(',') ?? Object.keys(casos)).map(n => casos[n]().catch(e => ok(false, `${n}: ${String(e).split('\n').slice(0, 3).join(' ')}`))));
await nav.close();
