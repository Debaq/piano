//! Digitación sugerida: el camino de menor esfuerzo para cada mano.
//!
//! Los rangos entre dedos son los de Parncutt y otros (1997), en semitonos.

use crate::cancion::{IZQUIERDA, Nota};

/// Para cada par de dedos: mínimo posible, mínimo cómodo, mínimo relajado, máximo relajado, cómodo y posible.
/// Los negativos son el pulgar pasando por debajo.
const RANGOS: [[[i32; 6]; 5]; 5] = {
    let mut r = [[[0; 6]; 5]; 5];
    r[0][1] = [-5, -3, 1, 5, 8, 10];
    r[0][2] = [-4, -2, 3, 7, 10, 12];
    r[0][3] = [-3, -1, 5, 9, 12, 14];
    r[0][4] = [-1, 1, 7, 10, 13, 15];
    r[1][2] = [1, 1, 1, 2, 3, 5];
    r[1][3] = [1, 1, 3, 4, 5, 7];
    r[1][4] = [2, 2, 5, 6, 8, 10];
    r[2][3] = [1, 1, 1, 2, 2, 4];
    r[2][4] = [1, 1, 3, 4, 5, 7];
    r[3][4] = [1, 1, 1, 2, 3, 5];
    r
};
/// Cuánto pesa mantener la mano quieta en su posición.
const QUIETA: f64 = 0.2;
/// Notas que empiezan con menos diferencia que esta van juntas.
const JUNTAS: f64 = 0.05;

fn negra(tono: u8) -> bool {
    matches!(tono % 12, 1 | 3 | 6 | 8 | 10)
}

/// Esfuerzo de abrir la mano de `a` a `b` (dedo, distancia hacia el meñique).
fn apertura(a: u8, b: u8, distancia: i32) -> f64 {
    let (a, b, d) = if a < b { (a, b, distancia) } else { (b, a, -distancia) };
    let [mp, mc, mr, xr, xc, xp] = RANGOS[a as usize - 1][b as usize - 1];
    let falta = |limite: i32| (limite - d).max(0) as f64;
    let sobra = |limite: i32| (d - limite).max(0) as f64;
    let suave = if a == 1 { 1.0 } else { 2.0 };
    (falta(mr) + sobra(xr)) * suave * 0.5 + (falta(mc) + sobra(xc)) * 2.0 + (falta(mp) + sobra(xp)) * 10.0
}

/// Esfuerzo de llevar la mano entera a otra parte.
fn salto(distancia: i32) -> f64 {
    6.0 + 0.2 * distancia.abs() as f64
}

struct Grupo {
    /// Índices de las notas, del lado del pulgar al del meñique.
    notas: Vec<usize>,
    inicio: f64,
    fin: f64,
}

/// Todas las formas de repartir `n` notas en cinco dedos sin cruzarlos.
fn repartos(n: usize) -> Vec<Vec<u8>> {
    (0u8..32).filter(|m| m.count_ones() as usize == n).map(|m| (1..=5).filter(|d| m >> (d - 1) & 1 == 1).collect()).collect()
}

/// Escalón de tecla blanca; las negras cuentan como la blanca de su izquierda.
fn escalon(tono: u8) -> i32 {
    tono as i32 / 12 * 7 + [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6][tono as usize % 12]
}

/// Dedo de cada nota si la mano se queda quieta en cinco teclas vecinas; 0 donde el trozo no cabe.
fn posiciones(notas: &[Nota], grupos: &[Grupo], izquierda: bool) -> Vec<u8> {
    let mut dedo = vec![0; notas.len()];
    let mut desde = 0;
    while desde < grupos.len() {
        let (mut lo, mut hi, mut hasta) = (i32::MAX, i32::MIN, desde);
        while hasta < grupos.len() {
            let e = grupos[hasta].notas.iter().map(|i| escalon(notas[*i].tono));
            let (a, b) = (e.clone().min().unwrap().min(lo), e.max().unwrap().max(hi));
            if b - a > 4 {
                break;
            }
            (lo, hi, hasta) = (a, b, hasta + 1);
        }
        for i in grupos[desde..hasta].iter().flat_map(|g| &g.notas) {
            let k = (escalon(notas[*i].tono) - lo) as u8;
            dedo[*i] = if izquierda { 5 - k } else { k + 1 };
        }
        desde = hasta.max(desde + 1);
    }
    dedo
}

/// Devuelve un dedo por nota. Los de `dados` que no sean 0 se respetan.
pub fn sugerir(notas: &[Nota], dados: &[u8]) -> Vec<u8> {
    let mut salida = dados.to_vec();
    for mano in [1, 2] {
        // En la izquierda el pulgar va hacia los agudos: se mira en un espejo.
        let espejo = if mano == IZQUIERDA { -1 } else { 1 };
        let altura = |i: usize| notas[i].tono as i32 * espejo;
        let mut grupos: Vec<Grupo> = Vec::new();
        for (i, n) in notas.iter().enumerate().filter(|(_, n)| n.mano == mano) {
            match grupos.last_mut() {
                Some(g) if n.inicio - g.inicio < JUNTAS => {
                    g.notas.push(i);
                    g.fin = g.fin.max(n.inicio + n.duracion);
                }
                _ => grupos.push(Grupo { notas: vec![i], inicio: n.inicio, fin: n.inicio + n.duracion }),
            }
        }
        // Más de cinco notas no caben en una mano: quedan sin dedo.
        grupos.retain(|g| g.notas.len() <= 5);
        grupos.iter_mut().for_each(|g| g.notas.sort_by_key(|i| altura(*i)));

        let quieta = posiciones(notas, &grupos, mano == IZQUIERDA);
        let propio = |g: &Grupo, r: &[u8]| -> f64 {
            let mut c = 0.0;
            for (k, (&i, &d)) in g.notas.iter().zip(r).enumerate() {
                if quieta[i] > 0 {
                    c += QUIETA * (quieta[i] as f64 - d as f64).abs();
                }
                c += [0.0, 0.0, 0.0, 0.8, 0.3][d as usize - 1];
                if negra(notas[i].tono) {
                    c += [1.5, 0.0, 0.0, 0.0, 0.8][d as usize - 1];
                }
                for (&j, &e) in g.notas.iter().zip(r).skip(k + 1) {
                    c += 1.5 * apertura(d, e, altura(j) - altura(i));
                }
            }
            c
        };
        let paso = |a: &Grupo, ra: &[u8], b: &Grupo, rb: &[u8]| -> f64 {
            let mut c = 0.0;
            for (&i, &d) in a.notas.iter().zip(ra) {
                for (&j, &e) in b.notas.iter().zip(rb) {
                    let dist = altura(j) - altura(i);
                    c += if d == e {
                        // Repetir la tecla es gratis; llevar el mismo dedo a otra corta el sonido.
                        if dist == 0 { 0.0 } else { salto(dist) }
                    } else if dist == 0 {
                        3.0
                    } else {
                        let cruza = (dist > 0) != (e > d);
                        let mut x = apertura(d, e, dist);
                        if cruza {
                            // Pasar el pulgar: mejor hacia una tecla blanca.
                            let pulgar = if d == 1 { i } else { j };
                            x += if d != 1 && e != 1 { 12.0 } else if negra(notas[pulgar].tono) { 3.0 } else { 1.0 };
                        }
                        // Lo que no se alcanza estirando se alcanza saltando.
                        x.min(salto(dist))
                    };
                }
            }
            c /= (ra.len() * rb.len()) as f64;
            // Con un silencio entremedio la mano se muda sin apuro.
            if b.inicio - a.fin > 0.2 { (c * 0.3).min(1.0) } else { c }
        };

        let mut tabla: Vec<(Vec<Vec<u8>>, Vec<f64>, Vec<usize>)> = Vec::with_capacity(grupos.len());
        for (k, g) in grupos.iter().enumerate() {
            let todos = repartos(g.notas.len());
            let fijos: Vec<Vec<u8>> =
                todos.iter().filter(|r| g.notas.iter().zip(*r).all(|(i, d)| dados[*i] == 0 || dados[*i] == *d)).cloned().collect();
            let formas = if fijos.is_empty() { todos } else { fijos };
            let (mut costos, mut desde) = (Vec::new(), Vec::new());
            for r in &formas {
                let (antes, costo) = match k.checked_sub(1).map(|p| &tabla[p]) {
                    None => (0, 0.0),
                    Some((fa, ca, _)) => (0..fa.len())
                        .map(|q| (q, ca[q] + paso(&grupos[k - 1], &fa[q], g, r)))
                        .min_by(|a, b| a.1.total_cmp(&b.1))
                        .unwrap(),
                };
                costos.push(costo + propio(g, r));
                desde.push(antes);
            }
            tabla.push((formas, costos, desde));
        }
        let Some((_, costos, _)) = tabla.last() else { continue };
        let mut q = (0..costos.len()).min_by(|a, b| costos[*a].total_cmp(&costos[*b])).unwrap();
        for (g, (formas, _, desde)) in grupos.iter().zip(&tabla).rev() {
            for (&i, &d) in g.notas.iter().zip(&formas[q]) {
                if salida[i] == 0 {
                    salida[i] = d;
                }
            }
            q = desde[q];
        }
    }
    salida
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::cancion::Cancion;

    fn dedos(texto: &str) -> String {
        let c = Cancion::desde_texto(texto).unwrap();
        sugerir(&c.notas, &vec![0; c.notas.len()]).iter().map(|d| d.to_string()).collect()
    }

    #[test]
    fn digita_como_un_profesor() {
        assert_eq!(dedos("D: C4 D4 E4 F4 G4 A4 B4 C5"), "12312345");
        assert_eq!(dedos("I: C3 D3 E3 F3 G3 A3 B3 C4"), "54321321");
        assert_eq!(dedos("D: C4 D4 E4 F4 G4 F4 E4 D4 C4"), "123454321");
        assert_eq!(dedos("D: C4+E4+G4 C4+E4+G4"), "135135");
        assert_eq!(dedos("I: C3+E3+G3"), "531");
        assert_eq!(dedos("D: C4+C5"), "15");
        // Para Elisa: de Mi a Mi hay una octava, que solo alcanzan el 5 y el 1.
        assert_eq!(dedos("I: A2:0.25 E3:0.25 A3:0.25 -:0.75 E2:0.25 E3:0.25 G#3:0.25 -:0.75 A2:0.25 E3:0.25 A3:0.25"), "521512521");
    }

    #[test]
    fn respeta_los_dedos_dados() {
        let c = Cancion::desde_texto("D: C4@2 D4 E4 F4").unwrap();
        let dados: Vec<u8> = c.notas.iter().map(|n| n.dedo).collect();
        assert_eq!(sugerir(&c.notas, &dados)[0], 2);
    }

    /// Contra la digitación escrita a mano de lecciones y canciones.
    #[test]
    fn se_parece_a_la_digitacion_a_mano() {
        let (mut igual, mut total) = (0, 0);
        for dir in ["../web/src/lecciones", "../web/src/canciones"] {
            for f in std::fs::read_dir(dir).unwrap().map(|f| f.unwrap().path()).filter(|f| f.extension().is_some_and(|e| e == "txt")) {
                let c = Cancion::desde_texto(&std::fs::read_to_string(&f).unwrap()).unwrap();
                let s = sugerir(&c.notas, &vec![0; c.notas.len()]);
                let r: Vec<bool> = c.notas.iter().zip(&s).filter(|(n, _)| n.dedo > 0).map(|(n, d)| n.dedo == *d).collect();
                let bien = r.iter().filter(|x| **x).count();
                if !r.is_empty() && bien * 10 < r.len() * 6 {
                    println!("{:>5.0}% {} notas {}", 100.0 * bien as f64 / r.len() as f64, r.len(), f.file_stem().unwrap().to_string_lossy());
                }
                (igual, total) = (igual + bien, total + r.len());
            }
        }
        println!("dedos iguales a los escritos a mano: {igual}/{total} = {:.0}%", 100.0 * igual as f64 / total as f64);
        assert!(igual * 100 > total * 80);
    }
}
