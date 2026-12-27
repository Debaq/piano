// Lo que cambió, para contarlo una vez a quien ya usaba la app. Al publicar algo que valga la pena, se cambian `ID` y la lista.
const ID = '2026-12-27';
export const NOVEDADES = [
  '144 canciones, con buscador y versiones más fáciles.',
  'Cantar es más fácil al comienzo, y te digo si subir o bajar.',
  'La Gramola cobra recién al abrir la cápsula.',
  'Reviso que pueda escucharte antes de empezar.',
  'Recordatorio para practicar, en Mi piano.',
];
const CLAVE = 'novedades';
export const hayNovedades = () => localStorage.getItem(CLAVE) !== ID;
export const novedadesVistas = () => localStorage.setItem(CLAVE, ID);
