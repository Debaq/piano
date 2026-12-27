// Recordatorio para practicar, con la app cerrada. El navegador despierta esto cuando le parece, a lo más un par de veces al día.
const dia = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
async function recordar() {
  const caja = await caches.open('recordatorio');
  const r = await caja.match('./recordatorio.json');
  if (!r) return;
  const e = await r.json();
  const ya = new Date(), [h, m] = (e.hora || '0:0').split(':').map(Number);
  // Ni antes de la hora elegida, ni si ya practicó, ni dos veces el mismo día.
  if (!e.hora || e.practico === dia() || e.avisado === dia() || ya.getHours() * 60 + ya.getMinutes() < h * 60 + m) return;
  await caja.put('./recordatorio.json', new Response(JSON.stringify({ ...e, avisado: dia() })));
  await self.registration.showNotification('¿Un ratito de piano?', { body: 'Con cinco minutos basta.', icon: 'icono-192.png', tag: 'practica' });
}
self.addEventListener('periodicsync', e => { if (e.tag === 'practica') e.waitUntil(recordar()); });
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(v => (v[0] ? v[0].focus() : self.clients.openWindow('./'))));
});
