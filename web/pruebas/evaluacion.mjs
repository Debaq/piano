// «Evaluar cómo te oigo»: con un piano de mentira que toca lo que se le pide, uno muy lejano y uno por cable.
import { CHROMIUM, DEV, SALIDA } from './base.mjs';
import { chromium } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
const nav = await chromium.launch({ executablePath: CHROMIUM, args: ['--autoplay-policy=no-user-gesture-required'] });
const ok = (c, m) => { console.log(c ? 'ok   ' : 'FALLA', m); if (!c) process.exitCode = 1; };
const pausa = ms => new Promise(r => setTimeout(r, ms));
async function abrir(n, entrada, fuerza = 1, sube = 0, boton = 'button:has-text("Evaluar cómo te oigo")') {
  const p = await (await nav.newContext({ viewport: { width: 412, height: 860 }, hasTouch: true, serviceWorkers: 'block', acceptDownloads: true })).newPage(); p.setDefaultTimeout(9000);
  p.on('pageerror', e => ok(false, `${n}: ${e}`));
  await p.addInitScript(({ entrada, fuerza, sube }) => {
    addEventListener('resize', e => { if (window.sinAviso && e.isTrusted) { window.callados = (window.callados ?? 0) + 1; e.stopImmediatePropagation(); } }, true);
    const i = { name: 'Piano USB', state: 'connected', onmidimessage: null };
    navigator.requestMIDIAccess = async () => ({ inputs: new Map(entrada === 'midi' ? [['1', i]] : []), onstatechange: null });
    let c, sale; const sonidos = {};
    navigator.mediaDevices.getUserMedia = async () => {
      c ??= new AudioContext(); sale = c.createMediaStreamDestination();
      const r = c.createBufferSource(), b = c.createBuffer(1, c.sampleRate, c.sampleRate); b.getChannelData(0).forEach((_, k, d) => { d[k] = (Math.random() - 0.5) * 2e-4; }); r.buffer = b; r.loop = true; r.connect(sale); r.start();
      for (const [t, a] of [[45, 'A2'], [57, 'A3'], [63, 'Ds4'], [69, 'A4'], [75, 'Ds5'], [81, 'A5'], [87, 'Ds6']]) sonidos[t] ??= await c.decodeAudioData(await (await fetch(`/src/sonidos/${a}.mp3`)).arrayBuffer());
      return sale.stream;
    };
    window.midi = (que, t) => i.onmidimessage({ data: new Uint8Array([que, t, que === 0x90 ? 90 : 0]) });
    window.toca = tonos => tonos.forEach(t => {
      t += sube;
      if (entrada === 'midi') { i.onmidimessage({ data: new Uint8Array([0x90, t, 90]) }); return i.onmidimessage({ data: new Uint8Array([0x80, t, 0]) }); }
      const de = Object.keys(sonidos).map(Number).reduce((a, b) => (Math.abs(b - t) < Math.abs(a - t) ? b : a)), s = c.createBufferSource(), g = c.createGain();
      s.buffer = sonidos[de]; s.playbackRate.value = 2 ** ((t - de) / 12); g.gain.value = fuerza; g.gain.setTargetAtTime(0, c.currentTime + 0.7, 0.08); s.connect(g).connect(sale); s.start(); s.stop(c.currentTime + 1.2);
    });
    localStorage.usuarios = JSON.stringify([{ id: '', nombre: 'Ana', color: '#d8431f' }]); localStorage.ajustes = JSON.stringify({ nivel: 'cero', pianoElegido: true, avisoFuerza: false, avisoSilencio: false, entrada });
  }, { entrada, fuerza, sube });
  await p.goto(DEV); await p.waitForSelector('.unidad'); if (entrada === 'midi') { await p.click('#estado-midi'); await pausa(200); }
  await p.click('#menu [data-s=ajustes]'); await p.click(boton); return p;
}
const NOTAS = { Do: 0, Mi: 4, Sol: 7 }, ORDEN = ['primer', 'segundo', 'tercer', 'cuarto', 'quinto', 'sexto'];
/** Como lo haría una persona: cuenta desde la izquierda de un piano que parte en Do2. */
const cuales = t => { if (/las tres/.test(t)) return [60, 64, 67]; const [, o, n] = t.match(/Toca el (\S+) (Do|Mi|Sol)/); return [36 + 12 * ORDEN.indexOf(o) + NOTAS[n]]; };
async function tocarTodo(p, foto) {
  let antes = '';
  for (let k = 0; k < 900; k++) {
    if (/Reconocí|Encontré/.test(await p.locator('dialog h2').textContent().catch(() => ''))) return;
    const t = await p.locator('dialog .pide').textContent().catch(() => '');
    if (t !== antes && t.startsWith('Toca')) { if (foto && t.includes('tres')) await p.screenshot({ path: SALIDA + foto }); await pausa(250); await p.evaluate(x => toca(x), cuales(t)); }
    antes = t; await pausa(80);
  }
  throw new Error('no terminó');
}
async function archivo(p, n) { const [d] = await Promise.all([p.waitForEvent('download'), p.click('button:has-text("Guardar archivo")')]); await d.saveAs(SALIDA + n); return d.suggestedFilename(); }
const casos = {
  async cerca() {
    const p = await abrir('cerca', 'microfono'); await tocarTodo(p, 'evaluacion-pide.png'); await p.screenshot({ path: SALIDA + 'evaluacion.png' });
    const t = await p.textContent('dialog'); ok(/Reconocí [67] de 7/.test(t), 'cerca: ' + (await p.textContent('dialog h2')) + ' · ' + (await p.locator('dialog .texto').allTextContents()).join(' '));
    ok(/^piano-evaluacion-.*\.wav$/.test(await archivo(p, 'evaluacion.wav')), 'cerca: entrega un WAV');
    const lee = execFileSync(process.execPath, ['pruebas/leer-evaluacion.mjs', SALIDA + 'evaluacion.wav'], { encoding: 'utf8' }); console.log(lee);
    const filas = lee.split('\n').filter(l => /^\d/.test(l)).map(l => l.split('\t')); ok(filas.length === 7 && filas.filter(f => f[0].split(',').every(x => f[2].split(',').includes(x))).length >= 6, 'el archivo se lee y el Oído lo reconoce también aquí');
    ok(/"navegador"/.test(lee) && /"frecuencia": \d+/.test(lee) && /"perdido"/.test(lee), 'trae aparato, audio y marcha');
    await p.click('dialog button:has-text("Cerrar")'); await p.click('button:has-text("Evaluar cómo te oigo")'); await pausa(1500); await p.click('dialog button:has-text("Cancelar")'); await pausa(4000); ok(!await p.isVisible('#hoja'), 'se puede cancelar');
  },
  async lejos() { const p = await abrir('lejos', 'microfono', 0.004); await tocarTodo(p); ok(/Casi no llega sonido/.test(await p.textContent('dialog')), 'lejos: dice que casi no llega sonido'); },
  /** Lo que pasó en una tablet de verdad: el teclado mal puesto, y todo una octava más arriba. */
  async octava() {
    const p = await abrir('octava', 'microfono', 1, 12); await tocarTodo(p); const t = await p.textContent('dialog'); ok(/Encontré el problema/.test(t) && /una octava más arriba/.test(t), 'octava corrida: la evaluación lo dice'); await p.screenshot({ path: SALIDA + 'evaluacion-octava.png' });
    await p.click('dialog button:has-text("Mostrar mi piano")'); await p.waitForSelector('.pide:has-text("Toca la primera tecla")'); await p.screenshot({ path: SALIDA + 'muestra.png' }); await pausa(1300); await p.evaluate(() => toca([36])); await p.waitForSelector('.pide:has-text("Ahora la última")'); await pausa(1300); await p.evaluate(() => toca([72])); await p.waitForSelector('dialog:has-text("¿Así es tu piano?")'); await p.screenshot({ path: SALIDA + 'asi-es.png' });
    await p.click('dialog button:has-text("Sí, es ese")'); await pausa(300); ok((await p.textContent('#rango')) === '37 teclas: 22 blancas y 15 negras', 'y se arregla mostrando dos teclas: ' + await p.textContent('#rango'));
  },
  /** El mismo error, tocando la primera lección: a la tercera pregunta. */
  async leccion() {
    const p = await abrir('leccion', 'midi', 1, 12); await p.click('dialog button:has-text("Cancelar")'); await p.click('#menu [data-s=aprender]'); await p.click('.paso.actual'); for (let i = 0; i < 6 && await p.locator('dialog.escena[open]').count(); i++) await p.click('dialog .principal'); await p.click('dialog .principal'); await p.waitForSelector('#practica:not([hidden])'); await pausa(2600);
    for (let i = 0; i < 3; i++) { await p.evaluate(() => toca([60])); await pausa(300); } ok(/no conozco bien tu piano/.test(await p.textContent('dialog')), 'lección: a la tercera en otra octava, pregunta'); await p.screenshot({ path: SALIDA + 'no-conozco.png' });
    await p.click('dialog button:has-text("Mostrar mi piano")'); await p.waitForSelector('.pide'); await pausa(900); await p.evaluate(() => toca([36])); await pausa(900); await p.evaluate(() => toca([72])); await p.click('dialog button:has-text("Sí, es ese")'); await pausa(500); ok(await p.isVisible('#practica') && await p.evaluate(() => JSON.parse(localStorage.equipo ?? localStorage.ajustes).grave) === 48, 'lección: ajusta y sigue ahí mismo');
  },
  /** Girar el celular con la pantalla abierta. Como en el iPhone, el aviso del navegador no sirve: aquí ni llega. */
  async gira() {
    const p = await abrir('gira', 'midi', 1, 0, '#abrir-grabar'); await p.waitForSelector('#grabar:not([hidden])');
    await p.evaluate(() => { window.sinAviso = true; });
    for (const [n, width, height] of [['de pie', 393, 852], ['acostado', 852, 393], ['de pie otra vez', 393, 852]]) {
      await p.setViewportSize({ width, height }); await pausa(500); await p.screenshot({ path: `${SALIDA}gira-${n.replace(/ /g, '-')}.png` });
      const m = await p.evaluate(() => [...document.querySelectorAll('#grabar canvas')].filter(l => l.clientWidth).map(l => { const d = Math.min(devicePixelRatio, 2); return Math.abs(l.width - l.clientWidth * d) + Math.abs(l.height - l.clientHeight * d); }));
      ok(m.length === 3 && m.every(x => x < 2), `${n}: el dibujo tiene la medida de la pantalla: ${m}`);
    }
    ok(await p.evaluate(() => window.callados >= 3), 'sin contar con el aviso del navegador');
  },
  /** Teclas en la pantalla y por cable, con el sonido: todo va en el archivo y en su lugar. */
  async graba() {
    const p = await abrir('graba', 'midi', 1, 0, '#abrir-grabar'), nota = t => p.waitForFunction(t => document.querySelector('#gra-nota').textContent === t, t), foto = n => p.screenshot({ path: SALIDA + n });
    await p.waitForSelector('#grabar:not([hidden])'); ok(!await p.isVisible('#app') && !await p.isVisible('#hoja'), 'es una pantalla, no una hoja'); await p.click('#gra-tocar'); await p.waitForSelector('#grabar.grabando'); await pausa(700);
    const b = await p.locator('#gra-agudo canvas').boundingBox(); await p.mouse.move(b.x + 6, b.y + b.height - 12); await p.mouse.down(); await nota('Do'); await pausa(500); await foto('grabar.png'); await p.mouse.up(); await nota(''); ok(true, 'muestra la nota tocada en la pantalla');
    await p.evaluate(() => toca([64])); await pausa(300);
    for (const [n, width, height] of [['tablet', 1180, 820], ['acostado', 844, 390]]) { await p.setViewportSize({ width, height }); await pausa(300); await p.evaluate(() => { [48, 60, 64, 67].forEach(t => midi(0x90, t)); }); await nota('Do Do Mi Sol'); await pausa(500); await foto(`grabar-${n}.png`); if (n === 'acostado') ok(await p.evaluate(() => document.querySelector('#gra-partitura').clientHeight > innerHeight * 0.5), `${n}: el pentagrama ocupa más de la mitad`); await p.evaluate(() => [48, 60, 64, 67].forEach(t => midi(0x80, t))); await nota(''); }
    await p.setViewportSize({ width: 412, height: 860 }); await p.click('#gra-tocar'); await p.waitForSelector('#gra-tocar:has-text("Escuchar")'); const dice = await p.textContent('#gra-subtitulo'); ok(/^0:0\d · 10 notas$/.test(dice), 'al parar: ' + dice); ok(await p.evaluate(() => document.querySelector('#grabar header').scrollWidth <= innerWidth), 'los botones caben en el celular');
    await p.click('#gra-tocar'); await nota('Do'); await foto('grabar-escucha.png'); ok(true, 'al escuchar, la partitura sigue lo que suena');
    await p.click('#gra-volver'); await p.waitForSelector('dialog:has-text("¿Guardas la grabación?")'); await foto('grabar-sale.png');
    const [d] = await Promise.all([p.waitForEvent('download'), p.click('dialog button:has-text("Guardar")')]); await d.saveAs(SALIDA + 'grabacion.wav'); const w = readFileSync(SALIDA + 'grabacion.wav'), n = w.readUInt32LE(40), i = JSON.parse(w.toString('utf8', 44 + n + 8));
    const [x, y] = i.toques; ok(i.tipo === 'grabacion' && i.toques.length === 10 && x.de === 'pantalla' && x.tono === 60 && x.hasta > x.muestra && y.tono === 64 && y.de === 'cable' && y.fuerza > 0 && y.muestra > x.hasta && i.toques.every(t => t.hasta <= n / 2), 'el archivo trae sonido y teclas: ' + JSON.stringify(i.toques.slice(0, 2)));
    await p.waitForSelector('#app:not([hidden]) #abrir-grabar'); ok(!await p.isVisible('#grabar'), 'y vuelve a Mi piano');
  },
  /** Solo con el micrófono: la nota del piano también se ve. */
  /** Nada deja la pantalla de Grabar sin salida: ni un pentagrama sin alto, ni un navegador que no contesta al parar. */
  async atasco() {
    const p = await abrir('atasco', 'midi', 1, 0, '#abrir-grabar'), vive = () => Promise.race([p.evaluate(() => true), pausa(4000).then(() => false)]);
    await p.click('#gra-tocar'); await p.waitForSelector('#grabar.grabando'); await pausa(500); await p.evaluate(() => [36, 60, 90].forEach(t => { midi(0x90, t); midi(0x80, t); }));
    for (const height of [160, 120, 60]) { await p.setViewportSize({ width: 844, height }); await pausa(300); const v = await vive(); ok(v, `con ${height} px de alto sigue viva`); if (!v) return; }
    await p.setViewportSize({ width: 412, height: 860 }); await p.evaluate(() => Object.defineProperty(navigator, 'userAgentData', { value: { getHighEntropyValues: () => new Promise(() => {}) }, configurable: true }));
    await p.click('#gra-tocar'); await p.waitForSelector('#gra-tocar:enabled:has-text("Escuchar")', { timeout: 4000 }).then(() => ok(true, 'para aunque el navegador no conteste'), () => ok(false, 'quedó pegada al parar'));
    await p.click('#gra-otra'); await p.click('dialog button:has-text("Borrarla")'); await p.click('#gra-tocar'); await p.waitForSelector('#grabar.grabando'); await pausa(500);
    await p.evaluate(() => { window.File = class { constructor() { throw new Error('sin memoria'); } }; }); await p.click('#gra-tocar'); await p.waitForSelector('#gra-tocar:enabled:has-text("Grabar")', { timeout: 4000 }).then(() => ok(true, 'si no puede armar el audio, deja grabar de nuevo'), () => ok(false, 'quedó pegada al fallar el audio'));
    await p.click('#gra-volver'); await p.waitForSelector('#app:not([hidden]) #abrir-grabar', { timeout: 4000 }).then(() => ok(true, 'y se puede salir'), () => ok(false, 'no se puede salir'));
  },
  async grabaMic() {
    const p = await abrir('grabaMic', 'microfono', 1, 0, '#abrir-grabar'); await p.click('#gra-tocar'); await p.waitForSelector('#grabar.grabando'); await pausa(1000); await p.evaluate(() => toca([69]));
    await p.waitForFunction(() => document.querySelector('#gra-nota').textContent === 'La'); ok(true, 'muestra la nota que oye'); await pausa(900); await p.click('#gra-tocar'); await p.waitForSelector('#gra-tocar:has-text("Escuchar")'); ok(/1 nota$/.test(await p.textContent('#gra-subtitulo')), await p.textContent('#gra-subtitulo'));
    await p.click('#gra-otra'); await p.click('dialog button:has-text("Borrarla")'); await p.waitForSelector('#gra-tocar:has-text("Grabar")'); ok(!await p.isVisible('#gra-guardar'), 'grabar otra parte de cero'); await p.click('#gra-volver'); await p.waitForSelector('#abrir-grabar'); ok(true, 'sin nada grabado sale sin preguntar');
  },
  async cable() { const p = await abrir('cable', 'midi'); await tocarTodo(p); ok(/Reconocí 7 de 7/.test(await p.textContent('dialog')) && /Todo bien/.test(await p.textContent('dialog')), 'cable: las siete'); ok(/\.txt$/.test(await archivo(p, 'evaluacion.txt')), 'cable: entrega un texto'); },
};
await Promise.all((process.argv[2]?.split(',') ?? Object.keys(casos)).map(n => casos[n]().catch(e => ok(false, `${n}: ${String(e).split('\n').slice(0, 3).join(' ')}`))));
await nav.close();
