// Compositores y pianistas que salen en la Gramola. Mismo lienzo y estilo que el elenco.
export interface Compositor { nombre: string; anos: string; dato: string; grande?: boolean; dibujo: string }

const TINTA = '#2a1a3e';
interface Rasgos { piel?: string; ropa: string; atras?: string; pelo: string; cuello?: string; cejas?: string; cara?: string; boca?: string }
/** Busto con traje: pelo de atrás, cuerpo, cabeza, pelo de adelante y lo propio de cada uno. */
const persona = ({ piel = '#f6cfae', ropa, atras = '', pelo, cuello = '#fff', cejas = TINTA, cara = '', boca = '<path d="M52 80q8 7 16 0" class="trazo"/>' }: Rasgos) => `${atras}
  <path d="M18 138q0-40 32-42h20q32 2 32 42z" fill="${ropa}"/><path d="M48 96h24l-12 22z" fill="${cuello}"/><rect x="51" y="84" width="18" height="16" rx="7" fill="${piel}"/>
  <rect x="31" y="28" width="58" height="62" rx="28" fill="${piel}"/><circle cx="31" cy="62" r="6" fill="${piel}"/><circle cx="89" cy="62" r="6" fill="${piel}"/>
  <g class="ojos" style="transform-origin:60px 60px"><circle cx="48" cy="60" r="7" fill="#fff"/><circle cx="72" cy="60" r="7" fill="#fff"/><circle cx="49" cy="61" r="3.600" fill="${TINTA}"/><circle cx="71" cy="61" r="3.600" fill="${TINTA}"/></g>
  <path d="M42 49q6-4 12-1M66 48q6-3 12 1" stroke="${cejas}" stroke-width="3" stroke-linecap="round" fill="none"/><path d="M60 63q4 7-1 8" fill="none" stroke="#0003" stroke-width="2.500" stroke-linecap="round"/>
  <circle cx="40" cy="73" r="5" fill="#f0502f" opacity=".22"/><circle cx="80" cy="73" r="5" fill="#f0502f" opacity=".22"/>${boca}${cara}${pelo}`;
const rizos = (puntos: number[][], color: string) => `<g fill="${color}">${puntos.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>`;
const corbatin = (c: string) => `<path d="M60 102l-12-6v13zM60 102l12-6v13z" fill="${c}"/><circle cx="60" cy="102" r="3.500" fill="${c}"/>`;

export const COMPOSITORES: Record<string, Compositor> = {
  beethoven: {
    nombre: 'Ludwig van Beethoven', anos: '1770–1827', grande: true, dato: 'Siguió componiendo cuando ya casi no oía. La Novena la escribió así.',
    dibujo: persona({ ropa: '#3a2a56', cuello: '#d8315f', cejas: '#5d5668', atras: rizos([[26, 50, 16], [94, 50, 16], [24, 70, 13], [96, 70, 13], [32, 28, 16], [88, 28, 16]], '#8a8496'), pelo: rizos([[38, 28, 13], [54, 20, 14], [72, 20, 14], [84, 30, 12]], '#a29cae'), boca: '<path d="M52 82q8-4 16 0" class="trazo"/>', cara: '<path d="M41 47l13 5M79 47l-13 5" stroke="#5d5668" stroke-width="4" stroke-linecap="round"/><path d="M46 96q14 10 28 0l-6 18-8-8-8 8z" fill="#d8315f"/>' }),
  },
  mozart: {
    nombre: 'Wolfgang Amadeus Mozart', anos: '1756–1791', grande: true, dato: 'A los seis años ya salía de gira a tocar para reyes.',
    dibujo: persona({ ropa: '#c9302c', atras: '<path d="M44 86q16 30 32 0z" fill="#ddd6e6"/>', pelo: `<path d="M30 52Q26 14 60 14t30 38Q84 32 60 32T30 52z" fill="#f4f0fa"/>${rizos([[27, 58, 8], [27, 71, 8], [93, 58, 8], [93, 71, 8]], '#f4f0fa')}<path d="M36 36q24-16 48 0" fill="none" stroke="#d3cbe0" stroke-width="2.500"/>`, cara: '<path d="M52 98q8 16 16 0l4 18q-12 8-24 0z" fill="#fff"/><path d="M34 106v30M86 106v30" stroke="#ffc533" stroke-width="4"/>', boca: '<path d="M50 79h20a10 9 0 0 1-20 0z" fill="#2a1a3e"/>' }),
  },
  bach: {
    nombre: 'Johann Sebastian Bach', anos: '1685–1750', grande: true, dato: 'Tuvo veinte hijos, y varios fueron compositores famosos.',
    dibujo: persona({ ropa: '#22406e', cejas: '#7d7488', atras: rizos([[24, 46, 15], [96, 46, 15], [20, 66, 15], [100, 66, 15], [20, 88, 15], [100, 88, 15], [28, 104, 12], [92, 104, 12]], '#ddd6e6'), pelo: rizos([[36, 30, 14], [50, 20, 14], [70, 20, 14], [84, 30, 14]], '#f4f0fa'), cara: '<path d="M50 98h20l-4 18h-12z" fill="#fff"/><g fill="#ffc533"><circle cx="60" cy="122" r="3"/><circle cx="60" cy="132" r="3"/></g>' }),
  },
  chopin: {
    nombre: 'Frédéric Chopin', anos: '1810–1849', grande: true, dato: 'Casi todo lo que escribió es para piano. Daba pocos conciertos: prefería los salones.',
    dibujo: persona({ ropa: '#4a4170', cejas: '#6e4526', atras: '<path d="M26 74Q18 26 60 22t34 52l-8-6H34z" fill="#7d5230"/>', pelo: '<path d="M30 56Q26 12 64 14t28 42Q86 40 74 32 52 46 34 40z" fill="#94643c"/>', cara: corbatin('#2a1a3e') }),
  },
  clara: {
    nombre: 'Clara Schumann', anos: '1819–1896', dato: 'Dio conciertos durante más de sesenta años, y fue de las primeras en tocar de memoria.',
    dibujo: persona({ ropa: '#1f8a78', cejas: '#4a2f20', atras: '<circle cx="60" cy="16" r="13" fill="#4a2f20"/><path d="M26 70Q18 24 60 22t34 48l-6 8H32z" fill="#4a2f20"/>', pelo: '<path d="M29 58Q28 20 60 20t31 38Q86 38 60 28 34 38 29 58z" fill="#63412c"/><path d="M60 20v9" stroke="#4a2f20" stroke-width="2"/>', cuello: '#f6cfae', cara: '<path d="M40 100q20 18 40 0" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-dasharray="1 8"/><circle cx="60" cy="110" r="5" fill="#ffc533"/>', boca: '<path d="M53 79q7 8 14 0z" fill="#c23b4e"/>' }),
  },
  schubert: {
    nombre: 'Franz Schubert', anos: '1797–1828', dato: 'Vivió solo 31 años y alcanzó a escribir más de seiscientas canciones.',
    dibujo: persona({ ropa: '#6d4030', cejas: '#4a2f20', pelo: rizos([[33, 40, 11], [40, 27, 12], [54, 20, 12], [68, 20, 12], [81, 27, 12], [88, 40, 11]], '#5e3b26'), cara: `${corbatin('#fff')}<g fill="none" stroke="#a87a00" stroke-width="3"><circle cx="48" cy="60" r="11"/><circle cx="72" cy="60" r="11"/><path d="M59 60h2M37 58l-6-2M83 58l6-2"/></g>` }),
  },
  liszt: {
    nombre: 'Franz Liszt', anos: '1811–1886', dato: 'Ponía el piano de lado para que el público le viera las manos.',
    dibujo: persona({ ropa: '#2a1a3e', cejas: '#a08a5a', atras: '<path d="M24 100Q14 22 60 16t36 84H80V50H40v50z" fill="#c9ae74"/>', pelo: '<path d="M29 62Q24 16 60 16t31 46Q88 38 60 26 32 38 29 62z" fill="#dcc48e"/>', cara: '<path d="M52 98l8 6 8-6v12l-8-4-8 4z" fill="#fff"/>' }),
  },
  brahms: {
    nombre: 'Johannes Brahms', anos: '1833–1897', dato: 'Su Canción de cuna la escribió para el hijo de una amiga.',
    dibujo: persona({ ropa: '#4b4458', cejas: '#a29cae', atras: rizos([[28, 48, 13], [92, 48, 13], [32, 32, 13], [88, 32, 13]], '#b7b0c4'), pelo: `<path d="M30 48Q30 14 60 14t30 34Q78 30 60 30T30 48z" fill="#cfc9da"/><path d="M30 70Q28 116 60 122q32-6 30-52-8 6-16 2-14-6-28 0-8 4-16-2z" fill="#e6e1ee"/><path d="M53 85q7 5 14 0" class="trazo"/>`, boca: '' }),
  },
  chaikovski: {
    nombre: 'Piotr Ilich Chaikovski', anos: '1840–1893', dato: 'Escribió El lago de los cisnes y El cascanueces.',
    dibujo: persona({ ropa: '#22406e', cejas: '#8a8496', pelo: `<path d="M30 54Q28 18 60 17t30 37l-6-12Q74 28 60 28T36 42z" fill="#b7b0c4"/><path d="M32 72q2 32 28 32t28-32q-6 4-14 2-14-5-28 0-8 2-14-2z" fill="#cfc9da"/><path d="M52 85q8 6 16 0" class="trazo"/>`, boca: '' }),
  },
  debussy: {
    nombre: 'Claude Debussy', anos: '1862–1918', dato: 'Buscaba acordes que sonaran a agua, a luz y a niebla.',
    dibujo: persona({ ropa: '#7a5c3a', cejas: '#241a2e', pelo: `${rizos([[32, 40, 9], [38, 27, 11], [52, 19, 11], [68, 19, 11], [82, 27, 11], [88, 40, 9]], '#2b2036')}<path d="M44 78q8-7 16-2 8-5 16 2-8 3-16 1-8 2-16-1zM50 86q10 6 20 0l-10 16z" fill="#2b2036"/>`, cara: corbatin('#2f7fd6'), boca: '<path d="M55 82h10" class="trazo"/>' }),
  },
  joplin: {
    nombre: 'Scott Joplin', anos: 'hacia 1868–1917', dato: 'El rey del ragtime. En sus partituras pedía que no lo tocaran rápido.',
    dibujo: persona({ piel: '#8a5a3c', ropa: '#5b5470', cejas: '#1d1230', pelo: '<path d="M30 52Q26 18 60 18t30 34Q86 34 60 32T30 52z" fill="#1d1230"/>', cara: `<path d="M44 98l16 10 16-10 4 8-20 14-20-14z" fill="#fff"/>${corbatin('#ffc533')}` }),
  },
  carreno: {
    nombre: 'Teresa Carreño', anos: '1853–1917', dato: 'Pianista venezolana. A los nueve años tocó para el presidente Lincoln.',
    dibujo: persona({ piel: '#eab993', ropa: '#b3246b', cejas: '#2b2036', cuello: '#eab993', atras: rizos([[60, 12, 14], [44, 18, 13], [76, 18, 13], [30, 38, 12], [90, 38, 12]], '#2b2036'), pelo: `${rizos([[36, 34, 10], [47, 26, 10], [60, 23, 10], [73, 26, 10], [84, 34, 10]], '#3d2e4c')}<circle cx="82" cy="20" r="7" fill="#ff7ab0"/><circle cx="82" cy="20" r="3" fill="#ffc533"/>`, cara: '<circle cx="31" cy="73" r="3.500" fill="#ffc533"/><circle cx="89" cy="73" r="3.500" fill="#ffc533"/>', boca: '<path d="M52 79q8 9 16 0z" fill="#c23b4e"/>' }),
  },
};
