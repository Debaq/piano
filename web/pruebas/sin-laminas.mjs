// Lo carga el corredor antes de cada prueba: los dibujos que se abren solos antes de una lección se saltan. Los miran `laminas` y `nivel`.
import { chromium } from 'playwright-core';
if (!/(laminas|nivel)\.mjs$/.test(process.argv[1])) {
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
