export const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

type Hijo = Node | string | false | undefined;

export function h<K extends keyof HTMLElementTagNameMap>(
  etiqueta: K, props: Record<string, unknown> = {}, ...hijos: Hijo[]
): HTMLElementTagNameMap[K] {
  const e = document.createElement(etiqueta);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === false) continue;
    if (k.startsWith('on')) (e as unknown as Record<string, unknown>)[k] = v;
    else if (k === 'class') e.className = String(v);
    else e.setAttribute(k, v === true ? '' : String(v));
  }
  e.append(...hijos.filter((x): x is Node | string => x !== undefined && x !== false));
  return e;
}

/** Grupo de opciones excluyentes. */
export function opciones<T>(
  nombre: string, lista: { valor: T; texto: string; detalle?: string; clase?: string; inactiva?: boolean }[],
  actual: T | undefined, alElegir: (v: T) => void, clase = 'segmentos',
) {
  const botones = lista.map(o => h('button', {
    class: o.clase, type: 'button', 'aria-pressed': String(o.valor === actual), disabled: o.inactiva,
    onclick: () => {
      botones.forEach((b, i) => b.setAttribute('aria-pressed', String(lista[i].valor === o.valor)));
      alElegir(o.valor);
    },
  }, h('b', {}, o.texto), o.detalle ? h('small', {}, o.detalle) : undefined));
  return h('div', { class: clase, role: 'group', 'aria-label': nombre }, ...botones);
}
