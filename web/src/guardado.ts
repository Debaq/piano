// Puntajes en localStorage; archivos MIDI del usuario en IndexedDB.
export interface Importada { id: string; nombre: string; bytes: Uint8Array }

export const mejor = (id: string) => Number(localStorage.getItem(`mejor:${id}`) ?? -1);
export function anotar(id: string, puntaje: number) {
  if (puntaje > mejor(id)) localStorage.setItem(`mejor:${id}`, String(puntaje));
}

function pedir<T>(modo: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((bien, mal) => {
    const abrir = indexedDB.open('piano', 1);
    abrir.onupgradeneeded = () => abrir.result.createObjectStore('midis', { keyPath: 'id' });
    abrir.onerror = () => mal(abrir.error);
    abrir.onsuccess = () => {
      const tx = abrir.result.transaction('midis', modo);
      const r = f(tx.objectStore('midis'));
      tx.oncomplete = () => { abrir.result.close(); bien(r.result); };
      tx.onerror = tx.onabort = () => { abrir.result.close(); mal(tx.error); };
    };
  });
}

export const importadas = () => pedir<Importada[]>('readonly', s => s.getAll());
export const importar = (c: Importada) => pedir('readwrite', s => s.put(c));
export async function quitar(id: string) {
  await pedir('readwrite', s => s.delete(id));
  localStorage.removeItem(`mejor:${id}`);
}
