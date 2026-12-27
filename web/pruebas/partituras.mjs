// Matices, staccato, ligaduras y pedal: láminas para mirar, y que se dibujen sin salirse ni taparse con nada.
import { CHROMIUM, DEV, SALIDA } from './base.mjs';
import { chromium } from 'playwright-core';
const nav = await chromium.launch({ executablePath: CHROMIUM });
const ok = (c, m) => { console.log(c ? 'ok   ' : 'FALLA', m); if (!c) process.exitCode = 1; };
const LECCIONES = ['ligado', 'picado', 'dos-y-dos', 'pregunta-fuerte', 'sorpresa', 'gruta-tema', 'alberti', 'acordes-llenos', 'siciliana', 'columpio', 'cueca', 'blues-frase', 'tango', 'terceras-dobles', 'pedal-uno', 'pedal-arpegio', 'siciliana-68', 'huerfano', 'tarantela', 'estudio-68'], PEDAL = ['pedal-uno', 'pedal-arpegio', 'estudio-68'];
const p = await nav.newPage({ viewport: { width: 1180, height: 900 } });
p.on('pageerror', e => ok(false, String(e)));
await p.goto(DEV); await p.waitForSelector('#seccion *');
for (const [nombre, w, alto, nombres] of [['tablet', 1000, 430, false], ['telefono', 740, 230, false], ['nombres', 1000, 430, true]]) for (const parte of [0, 1, 2, 3, 4]) {
  const ids = LECCIONES.slice(parte * 4, parte * 4 + 4);
  const r = await p.evaluate(async ([ids, w, alto, nombres]) => {
    const { Partitura } = await import('/src/partitura.ts'), { abrirIncluida } = await import('/src/catalogo.ts');
    await document.fonts.load('40px SignosPiano', '\uE050');
    document.body.replaceChildren(); document.body.style.cssText = 'overflow:visible;height:auto;display:block;background:#999';
    const cuantos = {};
    for (const id of ids) {
      const m = await abrirIncluida(id), v = new Partitura(), l = document.createElement('canvas'); l.width = w; l.height = alto; l.style.cssText = 'display:block;margin-bottom:6px';
      document.body.append(l); v.cargar(m); const c = l.getContext('2d'), n = m.estados().length;
      const pinta = pedal => { v.dibujar(c, w, alto, 0, new Uint8Array(n), new Set(), () => true, nombres, true, undefined, pedal); return l.toDataURL(); };
      const sin = pinta(false), con = pinta(true);
      cuantos[id] = [m.signos().length / 4, sin !== con]; m.free();
    }
    return cuantos;
  }, [ids, w, alto, nombres]);
  await p.screenshot({ path: `${SALIDA}pa-${nombre}-${parte}.png`, fullPage: true });
  if (nombre === 'tablet') for (const id in r) { ok(r[id][0] > 0, `${id}: ${r[id][0]} signos`); ok(r[id][1] === PEDAL.includes(id), `${id}: ${r[id][1] ? 'el pedal se esconde a quien no tiene' : 'sin pedal'}`); }
}
await nav.close();
