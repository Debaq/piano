// Lo carga el corredor antes de cada prueba: los dibujos que se abren solos antes de una lección se saltan. Los miran `laminas` y `nivel`.
// Además, después de cada clic espera a que la sección termine de armarse: mientras tanto sigue a la vista la anterior, y en un equipo lento la prueba miraría esa.
// Con FRENO=3 la app corre tres veces más lento y la lista de canciones tarda, como en GitHub.
import { chromium } from 'playwright-core';
const FRENO = Number(process.env.FRENO ?? 0), ocupada = () => !!document.querySelector('#seccion[aria-busy]');
const lista = async p => { if (await p.evaluate(ocupada).catch(() => false)) await p.waitForFunction(() => !document.querySelector('#seccion[aria-busy]'), null, { polling: 30 }).catch(() => {}); };
const tarda = () => { const todas = Promise.all.bind(Promise); Promise.all = x => todas(x).then(v => (v.length > 200 ? new Promise(r => setTimeout(() => r(v), 150)) : v)); };
const paciente = async c => {
  if (FRENO) await c.addInitScript(tarda);
  const nueva = c.newPage.bind(c);
  c.newPage = async () => {
    const p = await nueva(), plazo = p.setDefaultTimeout.bind(p), clic = p.click.bind(p), L = Object.getPrototypeOf(p.locator('body'));
    if (FRENO) await (await c.newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: FRENO });
    // Los plazos cortos de cada prueba son para verla fallar rápido a mano; aquí manda que no falle por lentitud.
    p.setDefaultTimeout = ms => plazo(ms * 4);
    p.click = async (...a) => { await clic(...a); await lista(p); };
    if (!L.paciente) { const otro = L.click; L.paciente = true; L.click = async function (...a) { await otro.apply(this, a); await lista(this.page()); }; }
    return p;
  };
  return c;
};
{
  const abrir = chromium.launch.bind(chromium), fijo = chromium.launchPersistentContext.bind(chromium);
  chromium.launch = async o => {
    const nav = await abrir(o), contexto = nav.newContext.bind(nav);
    nav.newContext = async x => paciente(await contexto(x));
    nav.newPage = async x => (await nav.newContext(x)).newPage();
    return nav;
  };
  chromium.launchPersistentContext = async (...a) => paciente(await fijo(...a));
}
if (!/(laminas|nivel|bordes)\.mjs$/.test(process.argv[1])) {
  const saltar = () => addEventListener('DOMContentLoaded', () => new MutationObserver(() => {
    const d = document.querySelector('dialog.laminas[open]');
    if (d) ([...d.querySelectorAll('.acciones button')].find(b => b.textContent === 'Saltar') ?? d.querySelector('.acciones .principal')).click();
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['open', 'class'] }));
  const preparar = async c => { await c.addInitScript(saltar); return c; };
  const abrir = chromium.launch.bind(chromium), fijo = chromium.launchPersistentContext.bind(chromium);
  chromium.launch = async o => {
    const nav = await abrir(o), contexto = nav.newContext.bind(nav);
    nav.newContext = async x => preparar(await contexto(x));
    nav.newPage = async x => (await nav.newContext(x)).newPage();
    return nav;
  };
  chromium.launchPersistentContext = async (...a) => preparar(await fijo(...a));
}
