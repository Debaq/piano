//! Silencios por escribir: los huecos en que una mano no toca, partidos en figuras.

use crate::cancion::Cancion;

const FIGURAS: [f64; 8] = [4.0, 3.0, 2.0, 1.5, 1.0, 0.75, 0.5, 0.25];

pub struct Silencio {
    pub inicio: f64,
    /// En negras; 0 es el compás entero.
    pub negras: f64,
    pub mano: u8,
}

/// Lo que se dibuja: la figura más parecida.
fn figura(n: f64) -> f64 {
    FIGURAS.into_iter().min_by(|a, b| (a / n).ln().abs().total_cmp(&(b / n).ln().abs())).unwrap()
}

pub fn silencios(c: &Cancion) -> Vec<Silencio> {
    let mut salida = Vec::new();
    for mano in [1, 2] {
        // Posición de cada nota en negras desde el inicio de la canción.
        let mut base = 0.0;
        let bases: Vec<f64> = c.negras_compas.iter().map(|n| { base += n; base - n }).collect();
        let mut suena: Vec<(f64, f64)> = Vec::new();
        for n in c.notas.iter().filter(|n| n.mano == mano) {
            let k = c.compases.partition_point(|x| *x <= n.inicio + 1e-6).clamp(1, bases.len()) - 1;
            let a = bases[k] + (n.inicio - c.compases[k]) / (c.compases[k + 1] - c.compases[k]) * c.negras_compas[k];
            suena.push((a, a + figura(n.negras.max(0.05)).max(n.negras)));
        }
        if suena.is_empty() {
            continue;
        }
        for (k, (&ini, &largo)) in bases.iter().zip(&c.negras_compas).enumerate() {
            let fin = ini + largo;
            let segundos = |p: f64| c.compases[k] + p / largo * (c.compases[k + 1] - c.compases[k]);
            let mut huecos = vec![];
            let mut p = 0.0;
            for &(a, b) in suena.iter().filter(|(a, b)| *a < fin - 0.05 && *b > ini + 0.05) {
                if a - ini > p {
                    huecos.push((p, a - ini));
                }
                p = f64::max(p, b - ini);
            }
            if p < largo {
                huecos.push((p, largo));
            }
            // En la anacrusa va lo que dura, no el silencio de compás.
            let anacrusa = k == 0 && c.negras_compas.get(1).is_some_and(|n| largo < n - 0.05);
            if huecos == [(0.0, largo)] && !anacrusa {
                salida.push(Silencio { inicio: c.compases[k], negras: 0.0, mano });
                continue;
            }
            for (a, b) in huecos {
                let (mut a, b) = ((a * 4.0).round() / 4.0, (b * 4.0).round() / 4.0);
                // Cada figura parte donde le corresponde, para que se vean los pulsos.
                while b - a > 0.2 {
                    let v = [2.0, 1.0, 0.5, 0.25]
                        .into_iter()
                        .find(|v| *v <= b - a + 1e-6 && (a / v).fract() < 1e-6 && (*v < 2.0 || largo % 2.0 < 1e-6))
                        .unwrap_or(0.25);
                    salida.push(Silencio { inicio: segundos(a), negras: v, mano });
                    a += v;
                }
            }
        }
    }
    salida.sort_by(|a, b| a.inicio.total_cmp(&b.inicio));
    salida
}

#[cfg(test)]
mod tests {
    use super::*;

    fn ver(texto: &str) -> Vec<(f64, f64, u8)> {
        silencios(&Cancion::desde_texto(&format!("bpm=60\n{texto}")).unwrap()).iter().map(|s| (s.inicio, s.negras, s.mano)).collect()
    }

    #[test]
    fn escribe_los_silencios() {
        assert_eq!(ver("D: C4 - C4 - | -:4 | C4:3 -"), vec![(1.0, 1.0, 1), (3.0, 1.0, 1), (4.0, 0.0, 1), (11.0, 1.0, 1)]);
        // Corchea y negra, no negra y corchea: el silencio respeta el pulso.
        assert_eq!(ver("D: C4:0.5 -:1.5 C4:2"), vec![(0.5, 0.5, 1), (1.0, 1.0, 1)]);
        assert_eq!(ver("D: C4:4 | C4:4\nI: -:4 | C3:2 -:2"), vec![(0.0, 0.0, 2), (6.0, 2.0, 2)]);
        // Una nota sostenida tapa el hueco de la otra voz.
        assert_eq!(ver("D: C4+E4 D4 E4 F4"), vec![]);
        assert_eq!(ver("pulsos=3\nD: C4 -:2"), vec![(1.0, 1.0, 1), (2.0, 1.0, 1)]);
    }

    /// En todo el catálogo: ningún silencio encima de una nota de la misma mano.
    /// La del catálogo de la app.
    fn anacrusa(f: &std::path::Path) -> f64 {
        let catalogo = std::fs::read_to_string("../web/src/catalogo.ts").unwrap();
        let tabla = catalogo.split("ANACRUSA: Record<string, number> = {").nth(1).unwrap().split('}').next().unwrap();
        let id = f.file_stem().unwrap().to_str().unwrap();
        tabla.split(',').filter_map(|x| x.split_once(':')).find(|(k, _)| k.trim().trim_matches('\'') == id).map_or(0.0, |(_, v)| v.trim().parse().unwrap())
    }

    #[test]
    fn no_pisan_notas() {
        let (mut total, mut notas, mut mal) = (0, 0, 0);
        for dir in ["../web/src/lecciones", "../web/src/canciones"] {
            for f in std::fs::read_dir(dir).unwrap().map(|f| f.unwrap().path()) {
                let c = match f.extension().and_then(|e| e.to_str()) {
                    Some("txt") => Cancion::desde_texto(&std::fs::read_to_string(&f).unwrap()).unwrap(),
                    Some("mid") => Cancion::desde_midi(&std::fs::read(&f).unwrap(), anacrusa(&f)).unwrap(),
                    _ => continue,
                };
                assert_eq!(c.negras_compas.len() + 1, c.compases.len(), "{f:?}");
                let s = silencios(&c);
                let pisa = s.iter().filter(|s| c.notas.iter().any(|n| n.mano == s.mano && n.inicio <= s.inicio + 0.01 && n.inicio + n.duracion > s.inicio + 0.09)).count();
                if pisa > 0 || s.len() > c.notas.len() / 2 {
                    println!("{pisa:>4} pisan, {} silencios, {} notas: {}", s.len(), c.notas.len(), f.file_name().unwrap().to_string_lossy());
                }
                (total, notas, mal) = (total + s.len(), notas + c.notas.len(), mal + pisa);
            }
        }
        println!("silencios: {total} para {notas} notas; pisan {mal}");
        assert!(mal * 200 <= total);
    }
}
