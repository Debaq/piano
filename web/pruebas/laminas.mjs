// Láminas animadas, glosario, informe del final y avisos de tiempo.
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { CHROMIUM, SALIDA, SITIO, SRC, camino, enPantalla } from './base.mjs';
const { LECCIONES } = await camino();
const nav = await chromium.launch({ executablePath: CHROMIUM, args: ['--autoplay-policy=no-user-gesture-required'] });
const ok = (c, m) => { console.log(c ? 'ok   ' : 'FALLA', m); if (!c) process.exitCode = 1; };
const pausa = ms => new Promise(r => setTimeout(r, ms));
const hasta = id => Object.fromEntries(LECCIONES.slice(0, LECCIONES.findIndex(l => l.id === id)).map(l => [`leccion:${l.id}`, 60]));
const ana = (nivel, mas = {}) => ({ usuarios: [{ id: '', nombre: 'Ana', color: '#d8431f' }], ajustes: { nivel, pianoElegido: true, avisoFuerza: false, avisoSilencio: false, hablan: false }, novedades: '', ...mas });
async function abrir(n, previo, w = 1180, alto = 820) {
  const ctx = await nav.newContext({ viewport: { width: w, height: alto }, hasTouch: true }), p = await ctx.newPage();
  await enPantalla(p); p.setDefaultTimeout(9000);
  p.on('pageerror', e => ok(false, `${n}: ${e}`));
  await p.addInitScript(v => {
    const i = { name: 'Piano USB', state: 'connected', onmidimessage: null };
    navigator.requestMIDIAccess = async () => ({ inputs: new Map([['1', i]]), onstatechange: null });
    window.midi = (...b) => i.onmidimessage({ data: new Uint8Array(b) });
    if (!localStorage.length) for (const k in v) localStorage[k] = JSON.stringify(v[k]);
  }, previo);
  await p.goto(SITIO); await p.waitForSelector('.unidad');
  if (!(await p.textContent('#estado-midi')).includes('Piano USB')) await p.click('#estado-midi');
  await p.waitForFunction(() => document.querySelector('#estado-midi').textContent.includes('Piano USB'));
  return p;
}
const foto = (p, n) => p.screenshot({ path: `${SALIDA}laminas-${n}.png` });
const pintado = p => p.evaluate(() => { const l = document.querySelector('.lamina'), d = l.getContext('2d').getImageData(0, 0, l.width, l.height).data, v = new Set(); for (let i = 0; i < d.length; i += 64) if (d[i + 3]) v.add(d[i] << 16 | d[i + 1] << 8 | d[i + 2]); return v.size; });
const boton = (p, t) => p.click(`dialog button:has-text("${t}")`);
/** Toca con el pulso de la canción. `cambia(i)` corre cada nota, en segundos. */
const motor = await import(SRC + 'wasm/motor.js');
await motor.default({ module_or_path: readFileSync(SRC + 'wasm/motor_bg.wasm') });
const notasDe = id => { const n = motor.Motor.desde_texto(readFileSync(`${SRC}lecciones/${id}.txt`, 'utf8')).notas(), r = []; for (let i = 0; i < n.length; i += 4) r.push([n[i + 1], n[i]]); return r; };
const tocar = (p, lista) => p.evaluate(v => { const t0 = performance.now(); return Promise.all(v.map(([t, tono]) => new Promise(r => setTimeout(() => { midi(0x90, tono, 90); setTimeout(() => midi(0x80, tono, 0), 60); r(); }, t * 1000 - (performance.now() - t0))))); }, lista);
const fin = p => p.waitForSelector('.final[open]', { timeout: 20000 });

/** Cada concepto, repartidos en tres ventanas a la vez. */
const recorre = (que, w, alto) => Promise.all([0, 1, 2].map(async parte => {
  const p = await abrir(que, ana('algo'), w, alto); await p.click('#abrir-glosario'); await pausa(400); await foto(p, `${que}-glosario`);
  const n = await p.locator('.fichas-glosario button').count(); let malos = 0;
  for (let i = parte; i < n; i += 3) {
    await p.locator('.fichas-glosario button').nth(i).click();
    for (let k = 0; ; k++) {
      await pausa(i % 3 ? 1100 : 1500); if (await pintado(p) < 4) malos++;
      const nombre = await p.textContent('dialog h2');
      if (await p.evaluate(() => { const d = document.querySelector('dialog'); return d.scrollWidth > d.clientWidth + 1; })) ok(false, `${nombre} se sale a lo ancho`);
      await (await p.$('dialog')).screenshot({ path: `${SALIDA}lam-${que}-${String(i).padStart(2, '0')}-${k}.png` });
      if (await p.isVisible('dialog button:has-text("Volver al glosario")')) break; await boton(p, 'Sigue');
    }
    await boton(p, 'Volver al glosario'); await pausa(60);
  }
  ok(n === 45 && !malos, `${que}: ${n} conceptos, todos con dibujo`);
}));
const casos = {
  tablet: () => recorre('tablet', 1180, 820),
  celular: () => recorre('celular', 390, 844),
  async estrena() {
    const p = await abrir('estrena', ana('cero')); await p.click('.continuar .principal'); await p.waitForSelector('dialog[open]');
    if (await p.isVisible('.escena[open]')) await boton(p, 'Saltar');
    ok(/Teclas blancas y negras/.test(await p.textContent('dialog h2')), 'la primera lección parte con el dibujo de las teclas');
    for (const _ of [1, 2, 3]) await boton(p, 'Sigue'); await pausa(700); await foto(p, 'do-central'); await boton(p, 'A la lección'); await pausa(500); await foto(p, 'hoja');
    ok(/El Do central/.test(await p.textContent('dialog h2')) && await p.locator('.con-mano').count() === 1, 'y la hoja de la lección muestra la mano');
    await p.click('.a-mano button >> nth=0'); await boton(p, 'Saltar'); ok(await p.isVisible('.a-mano'), 'se vuelve a ver desde la lección');
    await p.keyboard.press('Escape'); await p.click('.continuar .principal'); await pausa(300); ok(!(await p.locator('.lamina').count()), 'la segunda vez va directo');
    const q = await abrir('lee', ana('lee')); await q.click('.paso >> nth=0'); await pausa(300); if (await q.isVisible('.escena[open]')) await boton(q, 'Saltar'); ok(!(await q.locator('.lamina').count()), 'a quien ya lee no se le interrumpe');
  },
  async crece() {
    const p = await abrir('crece', ana('cero', { laminas: ['teclas'], ...hasta('lineas') })), abre = async () => { await p.click('#abrir-glosario'); await p.waitForSelector('.fichas-glosario'); await pausa(300); };
    await abre(); await foto(p, 'crece'); const ya = await p.locator('.fichas-glosario button:not(.viene)').count(), viene = await p.locator('.viene').count();
    ok(ya === 5 && ya + viene === 45, `separa lo visto (${ya}) de lo que viene (${viene})`); ok(!(await p.locator('.nueva').count()), 'la primera vez nada sale como nuevo');
    ok(/Etapa 1/.test(await p.locator('.viene').first().textContent()) && /Etapa 6/.test(await p.locator('.viene').last().textContent()), 'lo que viene sigue el camino');
    await p.keyboard.press('Escape'); await p.click('.continuar .principal'); await pausa(300); if (await p.isVisible('.escena[open]')) await boton(p, 'Saltar'); await boton(p, 'Saltar'); await p.waitForSelector('.a-mano'); await p.keyboard.press('Escape');
    await abre(); await foto(p, 'nuevo'); ok((await p.$$eval('.fichas-glosario button:has(.nueva) b', x => x.map(b => b.firstChild.textContent))).sort().join() === 'El pentagrama,La clave de Sol', 'al avanzar se suman, marcadas como nuevas');
    await p.fill('.glosario .buscar', 'sincopa'); ok(/La síncopa/.test(await p.locator('.fichas-glosario b').first().textContent()), 'busca sin tildes'); await foto(p, 'busca');
    await p.locator('.fichas-glosario button').first().click(); await boton(p, 'Volver al glosario'); ok(await p.inputValue('.glosario .buscar') === 'sincopa', 'al volver mantiene la búsqueda');
    await p.fill('.glosario .buscar', 'xyz'); ok(/No está esa palabra/.test(await p.textContent('.glosario')), 'dice si no la encuentra');
  },
  async acostado() {
    for (const [w, alto] of [[844, 390], [667, 375]]) {
      const p = await abrir('acostado', ana('cero'), w, alto); await p.click('.continuar .principal'); await p.waitForSelector('dialog[open]'); if (await p.isVisible('.escena[open]')) await boton(p, 'Saltar');
      const cabe = async (que, dibujo) => { await pausa(500); await foto(p, `acostado-${w}-${que}`); const d = await p.locator(dibujo).boundingBox(), b = await p.locator('dialog .acciones .principal').boundingBox(); ok(d.y >= 0 && d.y + d.height <= b.y && b.y + b.height <= alto && d.height >= 180, `${w}×${alto}, ${que}: el dibujo entero (${Math.round(d.height)} px) y el botón a la vista`); };
      await cabe('teclas', '.lamina'); for (const _ of [1, 2, 3]) await boton(p, 'Sigue'); await cabe('mano', '.lamina');
      await boton(p, 'A la lección'); await cabe('hoja', '.con-mano');
      const sobra = () => p.evaluate(() => { const d = document.querySelector('dialog'), b = [...d.querySelectorAll('.acciones button')].filter(x => x.offsetParent).map(x => [x.getBoundingClientRect(), x.scrollWidth > x.clientWidth + 1]); return d.scrollHeight > d.clientHeight + 1 || d.scrollWidth > d.clientWidth + 1 || b.some(([r, corta]) => corta || r.bottom > innerHeight || r.right > d.getBoundingClientRect().right); });
      ok(!(await sobra()), `${w}×${alto}: la hoja entra completa, sin bajar`);
      await boton(p, 'Volver a ver'); ok(await p.isVisible('.lamina'), '«Volver a ver» abre los dibujos'); await boton(p, 'Saltar'); await p.waitForSelector('.con-mano');
      // El caso con más botones: una lección a medias.
      await p.evaluate(ls => { for (const k of ls) localStorage['leccion:' + k] = 60; localStorage.medias = '{"corderito":3}'; }, LECCIONES.slice(0, LECCIONES.findIndex(l => l.id === 'corderito')).map(l => l.id)); await p.reload(); await p.click('.continuar .principal'); await p.waitForSelector('.con-mano'); await pausa(400); await foto(p, `acostado-${w}-medias`);
      ok(!(await sobra()), `${w}×${alto}: también con la lección a medias`);
    }
  },
  async ritmo() {
    const p = await abrir('ritmo', ana('cero', hasta('corderito'))); await p.click('.continuar .principal'); await p.click('dialog .principal:has-text("Empezar")'); await p.waitForSelector('#practica:not([hidden])'); await pausa(2300);
    // Notas bien, pero se detiene en el tercer compás.
    const n = notasDe('corderito'), c = [...n]; await tocar(p, c.map(([t, x]) => [t - c[0][0] + (t >= c[8][0] ? 1.6 : 0), x])); await fin(p); await pausa(900); await foto(p, 'informe');
    const d = await p.textContent('.informe'); ok(/Todas las notas/.test(d) && /El ritmo cambia en el compás/.test(d), 'paso a paso dice dónde cambió el ritmo: ' + d);
    await boton(p, 'Aplaudir ese ritmo'); await p.waitForSelector('#actividad:not([hidden])'); await pausa(500); await foto(p, 'aplaudir'); ok(/El ritmo que costó/.test(await p.textContent('#act-titulo')), 'y lo lleva a aplaudir ese ritmo');
  },
  async parejo() {
    const p = await abrir('parejo', ana('cero', hasta('corderito'))); await p.click('.continuar .principal'); await p.click('dialog .principal:has-text("Empezar")'); await p.waitForSelector('#practica:not([hidden])'); await pausa(2300);
    const n = notasDe('corderito'); await tocar(p, n.map(([t, x]) => [(t - n[0][0]) * 0.6, x])); await fin(p);
    const d = await p.textContent('.informe'); ok(/El ritmo te salió parejo/.test(d) && !(await p.locator('.mejora').count()), 'a otra velocidad, pero parejo, está bien: ' + d);
  },
  async tarde() {
    const p = await abrir('tarde', ana('cero', { ...hasta('corderito'), 'leccion:corderito': 50 })); await p.click('.paso:has-text("Corderito") >> nth=0'); await p.click('dialog .principal:has-text("Empezar")'); await p.waitForSelector('#practica:not([hidden])');
    const n = notasDe('corderito'); await pausa(2300); await tocar(p, n.map(([t, x]) => [(t - n[0][0]) * 0.5, x])); await fin(p); await boton(p, 'A tiempo'); await p.waitForFunction(() => /A tiempo/.test(document.querySelector('#subtitulo').textContent));
    // Sigue el reloj de la app, que en un equipo lento va más despacio que el de verdad, y toca cada nota un poco después.
    const compases = motor.Motor.desde_texto(readFileSync(`${SRC}lecciones/corderito.txt`, 'utf8')).compases(), total = compases[compases.length - 1];
    const va = p.evaluate(([notas, total]) => new Promise(listo => {
      let k = 0;
      const mira = () => {
        const x = /scaleX\(([\d.e-]+)\)/.exec(document.querySelector('#avance i').style.transform), va = x ? Number(x[1]) * total : 0;
        for (; k < notas.length && va >= notas[k][0] + 0.08; k++) { const t = notas[k][1]; midi(0x90, t, 90); setTimeout(() => midi(0x80, t, 0), 60); }
        if (k < notas.length) requestAnimationFrame(mira); else listo();
      };
      requestAnimationFrame(mira);
    }), [n, total]); await pausa(4500); await foto(p, 'tarde'); await va; await fin(p); await pausa(900); await foto(p, 'informe-tarde');
    const d = await p.textContent('.informe'); ok(/llegar tarde/.test(d), 'a tiempo dice que llega tarde: ' + d); ok(/%/.test(await p.textContent('.puntaje')), 'sin bajar el puntaje: ' + await p.textContent('.puntaje'));
  },
};
const pide = process.argv[2]?.split(',') ?? Object.keys(casos);
for (const n of pide) await casos[n]().catch(e => ok(false, `${n}: ${String(e).split('\n').slice(0, 4).join(' ')}`));
await nav.close();
