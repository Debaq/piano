// Palmas, tempo, voz, dedos, dictado y reto.
import { CHROMIUM, SALIDA, SITIO } from './base.mjs';
import { chromium } from 'playwright-core';
const nav = await chromium.launch({ executablePath: CHROMIUM, args: ['--autoplay-policy=no-user-gesture-required'] });
const ok = (c, m) => { console.log(c ? 'ok   ' : 'FALLA', m); if (!c) process.exitCode = 1; };
const pausa = ms => new Promise(r => setTimeout(r, ms));
const preparar = () => {
  Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 10 });
  let c, d;
  navigator.mediaDevices.getUserMedia = async () => { c = new AudioContext(); d = c.createMediaStreamDestination(); return d.stream; };
  window.aplaudir = () => { const b = c.createBuffer(1, 4800, c.sampleRate), x = b.getChannelData(0); for (let i = 0; i < 4800; i++) x[i] = (Math.random() - .5) * .8 * Math.exp(-i / 500); const s = c.createBufferSource(); s.buffer = b; s.connect(d); s.start(); };
  window.cantar = (tono, seg) => { const o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; g.gain.value = .2; o.frequency.value = 440 * 2 ** ((tono - 69) / 12); o.connect(g).connect(d); o.start(); o.stop(c.currentTime + seg); };
  // golpea en esos pulsos desde que aparece «Ahora tú»
  window.marcar = (pulsos, bpm, dar, frase) => new Promise(listo => { const mira = () => { if (!document.querySelector('#act-aviso').textContent.startsWith(frase)) return requestAnimationFrame(mira); const t0 = performance.now(); pulsos.forEach(p => setTimeout(dar, p * 60000 / bpm - (performance.now() - t0))); setTimeout(listo, pulsos.at(-1) * 60000 / bpm); }; mira(); });
};
// anota qué tono toca la app
const espia = () => {
  window.sonadas = []; const G = { C: 0, Ds: 3, A: 9 };
  const ab = Response.prototype.arrayBuffer; Response.prototype.arrayBuffer = async function () { const r = await ab.call(this); const m = /\/(C|Ds|A)(\d)[^/]*\.mp3/.exec(this.url); if (m) r.__t = (Number(m[2]) + 1) * 12 + G[m[1]]; return r; };
  const de = BaseAudioContext.prototype.decodeAudioData; BaseAudioContext.prototype.decodeAudioData = async function (b) { const t = b.__t; const r = await de.call(this, b); r.__t = t; return r; };
  const st = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (...a) { if (this.buffer?.__t !== undefined) sonadas.push(Math.round(this.buffer.__t + 12 * Math.log2(this.playbackRate.value))); return st.apply(this, a); };
  const so = OscillatorNode.prototype.start; OscillatorNode.prototype.start = function (...a) { if (this.type === 'triangle') sonadas.push(Math.round(69 + 12 * Math.log2(this.frequency.value / 440))); return so.apply(this, a); };
};
const tocarPantalla = async (p, t) => { const b = await p.locator('.act-teclado').boundingBox(); const negra = { 1: 1, 3: 2, 6: 4, 8: 5, 10: 6 }[t % 12], blanca = { 0: 0, 2: 1, 4: 2, 5: 3, 7: 4, 9: 5, 11: 6 }[t % 12]; const w = b.width / 7; await p.touchscreen.tap(b.x + (negra ? negra * w : (blanca + .5) * w), b.y + b.height * (negra ? .3 : .85)); await pausa(60); };
/** Responde lo que sonó. `antes` puede hacer otra cosa; si devuelve true, esa vuelta ya está respondida. */
const dictar = async (p, rondas, antes) => {
  for (let i = 0; i < rondas; i++) {
    await p.waitForFunction(() => document.querySelector('#act-aviso').textContent.startsWith('Tu turno'), null, { timeout: 12000 });
    const s = await p.evaluate(() => { const l = window.desde ?? 0; return sonadas.slice(l); });
    if (!await antes?.(i, s)) for (const t of s) await tocarPantalla(p, t);
    await p.waitForFunction(() => /^(Eso es|Era)/.test(document.querySelector('#act-aviso').textContent), null, { timeout: 6000 }); await p.evaluate(() => { window.desde = sonadas.length; });
  }
};
/** Los retos cambian con la fecha: la prueba vive siempre en el mismo día. */
const siempreIgual = () => { const D = Date, corre = D.UTC(2026, 11, 28, 15) - D.now(); window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + corre); } static now() { return D.now() + corre; } }; };
async function abrir(n, w, h, unidad, leccion, extra) {
  const ctx = await nav.newContext({ viewport: { width: w, height: h }, hasTouch: true });
  const p = await ctx.newPage(); p.setDefaultTimeout(9000);
  p.on('pageerror', e => ok(false, `${n}: ${e}`)); p.on('console', m => m.type() === 'error' && ok(false, `${n}: ${m.text()}`));
  await p.addInitScript(() => new MutationObserver(() => { const d = document.querySelector('dialog.escena[open]'); if (d) [...d.querySelectorAll('.acciones button')].at(d.textContent.includes('Saltar') ? 0 : -1).click(); }).observe(document, { subtree: true, childList: true, attributes: true }));
  await p.addInitScript(preparar); await p.addInitScript(espia); if (extra) await p.addInitScript(extra); await p.addInitScript(() => { localStorage.usuarios ??= JSON.stringify([{ id: '', nombre: 'Ana', color: '#d8431f' }]); localStorage.ajustes ??= JSON.stringify({ nivel: 'cero', pianoElegido: true, avisoFuerza: false }); });
  await p.goto(SITIO); await p.waitForSelector('.unidad');
  if (unidad) { while (await p.locator('.etapa:not(.abierta)').count()) await p.locator('.etapa:not(.abierta) .etapa-cabeza').first().click(); }
  if (unidad) await p.click(`.fila-unidad:has-text("${unidad}")`);
  await pausa(700); await p.locator('.unidad').last().scrollIntoViewIfNeeded(); await p.screenshot({ path: `${SALIDA}x-${n}-camino.png` });
  await (unidad ? p.locator(`.unidad:has-text("${unidad}")`) : p).locator(`.paso`).filter({ hasText: leccion }).first().click(); await p.waitForSelector('dialog[open]'); await pausa(350); await p.screenshot({ path: `${SALIDA}x-${n}-hoja.png` });
  await p.click('dialog:not(.escena) .principal'); await p.waitForSelector('#actividad:not([hidden])'); await pausa(500);
  return p;
}
const foto = (p, n) => p.screenshot({ path: `${SALIDA}x-${n}.png` });
const final = async (p, n, min, max = 100) => { await p.waitForSelector('.final[open]', { timeout: 14000 }); await pausa(1000); const t = parseInt(await p.textContent('.puntaje')); ok(t >= min && t <= max, `${n}: ${t}% · ${await p.textContent('#final-detalle')}`); await foto(p, n + '-final'); };
const PULSO = [0, 1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 14];
const casos = {
  async dedo() {
    const p = await abrir('dedo', 1180, 820, '', 'Aplaude el pulso'); await foto(p, 'dedo-inicio'); await p.click('text=Con el dedo');
    const f = p.evaluate(b => marcar(b, 76, () => document.querySelector('.act-pad').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })), 'Ahora'), PULSO);
    await p.waitForFunction(() => document.querySelector('#act-aviso').textContent.startsWith('Ahora')); await pausa(2600); await foto(p, 'dedo-tocando'); await f; await final(p, 'dedo', 90);
  },
  async palmas() {
    const p = await abrir('palmas', 390, 760, '', 'Aplaude el pulso'); await p.click('text=Con palmas');
    const f = p.evaluate(b => marcar(b, 76, () => aplaudir(), 'Ahora'), PULSO); await pausa(6500); await foto(p, 'palmas-tocando'); await f; await final(p, 'palmas', 85);
  },
  async azar() {
    const p = await abrir('azar', 1180, 820, '', 'Aplaude el pulso'); await p.click('text=Con el dedo');
    await p.evaluate(b => marcar(b, 76, () => document.querySelector('.act-pad').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })), 'Ahora'), [.4, .7, 1.6, 2.3, 3.5, 3.9, 5.5, 6.6, 7.4, 8.4, 9.7, 11.3, 12.5, 13.6]); await final(p, 'mal ritmo', 0, 45);
  },
  async tempo() {
    const p = await abrir('tempo', 844, 390, 'Las dos manos', 'Lleva el pulso'); await foto(p, 'tempo-inicio'); await p.click('text=Moviendo el teléfono');
    await p.evaluate(() => { window.mueve = f => dispatchEvent(new DeviceMotionEvent('devicemotion', { acceleration: { x: 0, y: f, z: 0 }, accelerationIncludingGravity: { x: 0, y: 9.8 + f, z: 0 }, interval: 16 })); setInterval(() => mueve(0.4), 16); });
    const f = p.evaluate(() => marcar([0,1,2,3,4,5,6,7,8,9,10,11], 76, () => mueve(14), 'Baja')); await pausa(8500); await foto(p, 'tempo-mudo'); await f; await final(p, 'tempo moviendo', 90);
  },
  async voz() {
    const p = await abrir('voz', 1180, 820, '', 'Canta Do'); 
    for (const [i, t] of [60, 62, 64, 62, 60].entries()) {
      await p.waitForFunction(x => document.querySelector('#act-aviso').textContent === x, `Canta ${['Do', 'Re', 'Mi', 'Re', 'Do'][i]}`); await pausa(1450);
      if (i === 1) { await p.evaluate(() => cantar(66, .8)); await pausa(500); await foto(p, 'voz-lejos'); await pausa(500); ok((await p.textContent('#act-aviso')) === 'Canta Re', 'voz: desafinado no pasa'); }
      await p.evaluate(x => cantar(x - 12, 1.1), t); await pausa(i === 4 ? 100 : 900);
    }
    await final(p, 'voz una octava abajo', 100);
  },
  async vozCerca() { // medio tono corrida y corta: al comienzo vale
    const p = await abrir('vozCerca', 1180, 820, '', 'Canta Do');
    for (const [i, t] of [60, 62, 64, 62, 60].entries()) {
      await p.waitForFunction(x => document.querySelector('#act-aviso').textContent === x, `Canta ${['Do', 'Re', 'Mi', 'Re', 'Do'][i]}`); await pausa(1450);
      await p.evaluate(x => cantar(x + .75, .7), t); await pausa(i === 4 ? 100 : 600);
    }
    await final(p, 'voz tres cuartos de semitono corrida', 100);
  },
  async vozCuesta() { // siempre muy grave: orienta y al final deja seguir
    const p = await abrir('vozCuesta', 390, 760, '', 'Canta Do'); await pausa(1450);
    await p.evaluate(() => cantar(56, 100));
    await p.waitForFunction(() => /^Un poco más agudo/.test(document.querySelector('#act-aviso').textContent)); await foto(p, 'voz-pista'); ok(true, 'voz: dice hacia dónde ir');
    await p.waitForFunction(() => document.querySelector('#act-aviso').textContent === 'Canta Re', null, { timeout: 25000 }); ok(true, 'voz: tras las pistas deja seguir');
  },
  async apurado() { // parejo pero 8 % más rápido cuando calla el metrónomo: no pierde todo lo que sigue
    const p = await abrir('apurado', 844, 390, 'Las dos manos', 'Lleva el pulso'); await p.click('text=Con el dedo');
    await p.evaluate(() => marcar([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(x => x > 4 ? 4 + (x - 4) * .92 : x), 76, () => document.querySelector('.act-pad').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })), 'Ahora'));
    await p.waitForFunction(() => /apurando/.test(document.querySelector('#act-aviso').textContent)); ok(true, 'dice que se apuró'); await final(p, 'apurado pero parejo', 90);
  },
  async facil() { // sin tocar nada: ofrece dejarla o algo más fácil
    const p = await abrir('facil', 390, 760, '', 'Aplaude el pulso'); await p.click('text=Con el dedo'); await p.waitForSelector('.final[open]', { timeout: 20000 }); await pausa(900); await foto(p, 'facil'); const b = await p.locator('.final .acciones button').allTextContents(); ok(b.join() === 'Dejarla para después,Otra vez,Más fácil', 'alivio: ' + b.join(', '));
    await p.click('.final button:has-text("Más fácil")'); await p.click('text=Con el dedo'); await p.evaluate(() => marcar([0, 1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 14], 61, () => document.querySelector('.act-pad').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })), 'Ahora'));
    await p.waitForSelector('.final[open]', { timeout: 14000 }); await pausa(900); const t = parseInt(await p.textContent('.puntaje')); ok(t === 79, 'más lento sale, con tope de dos estrellas: ' + t); ok((await p.textContent('.final')).includes('Siguiente'), 'y se puede seguir');
  },
  async leer() {
    const p = await abrir('leer', 844, 390, 'Tu mano izquierda', 'Lee la clave de Fa'); await foto(p, 'leer');
    // prueba botones hasta acertar: la primera vez solo acierta por suerte
    for (let n = 0; n < 10; n++) { for (const b of ['Do', 'Re', 'Mi', 'Fa', 'Sol']) { await p.locator('.act-notas button', { hasText: b }).click(); await pausa(40); if (await p.locator(`.act-notas .bien:has-text("${b}")`).count() && !(await p.textContent('#act-aviso')).startsWith('Es ')) break; } await pausa(1250); if (n === 3) await foto(p, 'leer2'); }
    await final(p, 'leer adivinando', 0, 80);
  },
  async dedos() {
    const p = await abrir('dedos', 1180, 820, '', 'Despierta los dedos'); await foto(p, 'dedos-inicio');
    const c = await p.locator('.act-lienzo').boundingBox(); const L = [[.2, .8], [.36, .4], [.5, .3], [.64, .36], [.8, .6]].map(([x, y]) => [c.x + x * c.width, c.y + y * c.height]);
    for (const q of L) { await p.touchscreen.tap(...q); await pausa(60); } await pausa(150); await foto(p, 'dedos'); await p.touchscreen.tap(...L[3]);
    for (const s of ['123454321', '132435421', '1524334251']) for (const d of s) { await p.touchscreen.tap(...L[d - 1]); await pausa(25); }
    await final(p, 'dedos con un error', 95, 99);
  },
  async reto() {
    const p = await abrir('reto', 390, 760, '', 'Despierta los dedos', siempreIgual); await p.click('#act-volver'); await p.evaluate(() => { localStorage.juegos = JSON.stringify({ veces: { eco: 1 } }); }); await p.reload(); await p.waitForSelector('.reto'); await foto(p, 'reto');
    const nombres = await p.locator('.reto-pasos button').allTextContents(); console.log('     hoy:', nombres.join(' / '));
    for (let i = 0; i < 3; i++) {
      if (!i) await p.locator('.reto-pasos button').first().click();
      await p.waitForSelector('#actividad:not([hidden])'); await pausa(300); const n = nombres[i];
      if (n.startsWith('Dedos')) {
        await p.click('text=Usar posición'); const b = await p.locator('.act-lienzo').boundingBox(); const izq = n.includes('izq');
        const M = [[.16, .74], [.35, .36], [.51, .24], [.67, .32], [.84, .54]].map(([x, y]) => [b.x + (izq ? 1 - x : x) * b.width, b.y + y * b.height]);
        for (let k = 0; k < 60 && !(await p.isVisible('#hoja')); k++) { const d = /con el (\d)/.exec(await p.textContent('#act-aviso'))?.[1]; if (d) await p.touchscreen.tap(...M[d - 1]); await pausa(20); }
      } else if (n === 'Ritmo') { // toca según las sílabas del ritmo guardado en la página
        await p.click('text=Con el dedo'); await p.evaluate(() => marcar([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], 72, () => {}, 'Ahora'));
      } else if (n === 'Tempo') { await p.click('text=Con el dedo'); }
      else if (n === 'Canta') { for (let k = 0; k < 5; k++) { await pausa(1450); const t = { Do: 60, Re: 62, Mi: 64, Fa: 65, Sol: 67 }[(await p.textContent('#act-aviso')).split(' ')[1]]; if (t) await p.evaluate(x => cantar(x, 1), t); await pausa(900); } }
      else if (n === 'Oído') await dictar(p, 5);
      else for (let k = 0; k < 8; k++) { for (const x of await p.locator('.act-notas button').all()) { await x.click(); await pausa(30); if ((await p.locator('.act-notas .bien').count())) break; } await pausa(1200); }
      await p.waitForSelector('.final[open]', { timeout: 15000 }); await pausa(1300); ok(true, `reto ${n}: ${await p.textContent('.puntaje')} · ${await p.textContent('#final-detalle')}`); if (!i) await foto(p, 'reto-final');
      const s = await p.textContent('dialog .principal'); ok(i ? true : s.startsWith('Sigue:'), 'reto: ' + s);
      if (i < 2 && s.startsWith('Sigue')) await p.click('dialog:not(.escena) .principal'); else break;
    }
    const g = await p.evaluate(() => JSON.parse(localStorage.retos)); ok(g.hechos[0], 'reto: queda anotado ' + JSON.stringify(g.hechos));
    await p.reload(); await p.waitForSelector('.reto'); ok(await p.locator('.reto-pasos .hecho').count() === g.hechos.filter(Boolean).length, 'reto: se recuerda');
    // completo = 1 estrella
    await p.evaluate(() => { const r = JSON.parse(localStorage.retos); r.hechos = [true, true, true]; r.completos = 1; localStorage.retos = JSON.stringify(r); }); await p.reload(); await p.waitForSelector('.reto'); ok((await p.textContent('.reto')).includes('Completo'), 'reto: completo'); await pausa(900); await foto(p, 'reto-completo'); await p.setViewportSize({ width: 1180, height: 820 }); await pausa(500); await foto(p, 'reto-tablet');
  },
  async firmes() {
    const p = await abrir('firmes', 844, 390, 'Manos independientes', 'Un dedo quieto'); await p.click('text=Usar posición'); await pausa(200); await foto(p, 'firmes');
    const da = (tipo, id, d) => p.evaluate(([tipo, id, d]) => { const l = document.querySelector('.act-lienzo'), b = l.getBoundingClientRect(), M = [[.16, .74], [.35, .36], [.51, .24], [.67, .32], [.84, .54]][d - 1]; l.setPointerCapture = () => {}; l.dispatchEvent(new PointerEvent(tipo, { pointerId: id, clientX: b.left + M[0] * b.width, clientY: b.top + M[1] * b.height, bubbles: true, cancelable: true })); }, [tipo, id, d]);
    await da('pointerdown', 9, 2); await da('pointerup', 9, 2); ok((await p.textContent('#act-aviso')).startsWith('Deja apoyado'), 'firmes: exige el dedo quieto');
    for (const [q, s] of [[1, '2345432'], [5, '1234321'], [3, '1245421']]) { await da('pointerdown', 50, q); for (const d of s) { await da('pointerdown', 60, d); await da('pointerup', 60, d); } await da('pointerup', 50, q); }
    await final(p, 'dedo quieto', 100);
  },
};
casos.dictado = async () => {
  const p = await abrir('dictado', 390, 760, 'Tu mano izquierda', '¿Sube o baja?'); await foto(p, 'dictado-escucha');
  await tocarPantalla(p, 60); ok((await p.textContent('#act-aviso')).startsWith('Escucha'), 'dictado: mientras suena no se responde');
  await dictar(p, 6, async i => { if (i === 1) await foto(p, 'dictado-turno'); }); await final(p, 'dictado perfecto', 100);
};
casos.dictadoMal = async () => {
  const p = await abrir('dictado2', 844, 390, 'Las dos manos', 'Dictado de tres notas');
  await dictar(p, 6, async (i, s) => {
    if (i === 1) { const otra = s[0] === 60 ? 62 : 60; await tocarPantalla(p, otra); ok((await p.textContent('#act-aviso')).startsWith('Empieza en'), 'dictado: primera nota errada no cuenta'); }
    if (i !== 2) return;
    await tocarPantalla(p, s[0]); const mala = [60, 62, 64, 65, 67].find(t => t !== s[1] && t !== s[0]); await tocarPantalla(p, mala); const a = await p.textContent('#act-aviso'); ok(a.startsWith(mala > s[1] ? 'Más abajo' : 'Más arriba'), 'dictado: pista ' + a); await foto(p, 'dictado-pista');
    const n = await p.evaluate(() => sonadas.length); await p.waitForFunction(() => !document.querySelector('#act-cuerpo .acciones button').disabled); ok(JSON.stringify(await p.evaluate(n => sonadas.slice(n), n)) === JSON.stringify([s[0], s[1]]), 'dictado: repite el intervalo');
    await tocarPantalla(p, mala); ok((await p.textContent('#act-aviso')).startsWith('Es '), 'dictado: a la segunda la muestra'); await foto(p, 'dictado-muestra'); await tocarPantalla(p, s[1]); await tocarPantalla(p, s[2]); return true;
  }); await final(p, 'dictado con un error', 92, 92);
};
// el micrófono oye a la vez la app y un piano de verdad
casos.dictadoMic = async () => {
  const { readFileSync } = await import('node:fs'); const M = {}; for (const m of [57, 63, 69]) M[m] = readFileSync(SALIDA + `crudo/${m}.f32`).subarray(0, 48000 * 4 * 2).toString('base64');
  const p = await abrir('dictado3', 1180, 820, 'La mano viaja', 'Dictado en la escala', () => {
    localStorage.ajustes ??= JSON.stringify({ nivel: 'cero', pianoElegido: true, avisoFuerza: false, entrada: 'microfono' }); localStorage.equipo = JSON.stringify({ grave: 36, agudo: 96, pianoElegido: true, entrada: 'microfono' });
    const con = AudioNode.prototype.connect; const mezclas = new Map(); const mezcla = c => mezclas.get(c) ?? mezclas.set(c, c.createMediaStreamDestination()).get(c); let app;
    AudioNode.prototype.connect = function (x, ...r) { if (x === this.context.destination) { app = this.context; const g = app.createGain(); g.gain.value = .5; con.call(this, g); con.call(g, mezcla(app)); } return con.call(this, x, ...r); };
    navigator.mediaDevices.getUserMedia = async () => mezcla(app).stream;
    window.piano = (b64, rate) => { const f = new Float32Array(Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer), b = app.createBuffer(1, f.length, 48000), s = app.createBufferSource(); b.getChannelData(0).set(f); s.buffer = b; s.__piano = true; s.playbackRate.value = rate; const g = app.createGain(); g.gain.setValueAtTime(.8, app.currentTime); g.gain.setTargetAtTime(0, app.currentTime + .7, .06); con.call(s, g); con.call(g, mezcla(app)); s.start(); };
  });
  const pianoReal = t => { const m = [57, 63, 69].sort((a, b) => Math.abs(a - t) - Math.abs(b - t))[0]; return p.evaluate(([b, r]) => piano(b, r), [M[m], 2 ** ((t - m) / 12)]); };
  let vio = 0;
  await dictar(p, 8, async (i, s) => {
    await pausa(700); if (i === 3) { await pausa(1500); ok((await p.textContent('#act-aviso')).startsWith('Tu turno'), 'dictado mic: no se confunde con su propio sonido'); }
    for (const [j, t] of s.entries()) { const antes = await p.textContent('#act-aviso'); await pianoReal(t); await pausa(950); if (await p.textContent('#act-aviso') !== antes || j === 1) vio++; } return true;
  }); await final(p, 'dictado por micrófono', 87); void vio;
};
const pide = process.argv[2]?.split(',') ?? Object.keys(casos);
await Promise.all(pide.map(n => casos[n]().catch(e => ok(false, `${n}: ${String(e).split('\n')[0]}`))));
await nav.close();
