//! Red de Kwon, Jeong y Nam (ISMIR 2020), cuadro por cuadro.
//!
//! Tres convoluciones, una capa densa y dos LSTM que reciben el estado anterior de las 88 teclas.
//! Cada cuadro (32 ms) sale con tres de atraso: es lo que las convoluciones miran hacia adelante.

pub const TECLAS: usize = 88;
pub const MELES: usize = 229;
const OCULTAS: usize = 512;
/// Los pesos van en 8 bits y la entrada se lleva a este rango: hasta 16 mil sumandos caben en 32 bits.
const RANGO: f32 = 1023.0;

pub struct Lector<'a>(pub &'a [u8]);
impl<'a> Lector<'a> {
    pub fn bytes(&mut self, n: usize) -> Option<&'a [u8]> {
        let (a, b) = self.0.split_at_checked(n)?;
        self.0 = b;
        Some(a)
    }
    pub fn f32s(&mut self, n: usize) -> Option<Vec<f32>> {
        Some(self.bytes(n * 4)?.chunks_exact(4).map(|c| f32::from_le_bytes(c.try_into().unwrap())).collect())
    }
    pub fn u16(&mut self) -> Option<usize> {
        self.bytes(2).map(|b| u16::from_le_bytes([b[0], b[1]]) as usize)
    }
}

/// Matriz de 8 bits con una escala por fila.
struct Densa {
    entradas: usize,
    escala: Vec<f32>,
    pesos: Vec<i8>,
    sesgo: Vec<f32>,
}

impl Densa {
    fn leer(l: &mut Lector, filas: usize, entradas: usize) -> Option<Densa> {
        let escala = l.f32s(filas)?;
        let pesos = l.bytes(filas * entradas)?.iter().map(|b| *b as i8).collect();
        Some(Densa { entradas, escala, pesos, sesgo: l.f32s(filas)? })
    }
    fn fila(&self, i: usize) -> &[i8] {
        &self.pesos[i * self.entradas..(i + 1) * self.entradas]
    }
    fn aplicar(&self, x: &[i16], paso: f32, y: &mut [f32]) {
        for (g, y) in y.chunks_exact_mut(4).enumerate() {
            let mut t = [0; 4];
            i8::sumar([0, 1, 2, 3].map(|k| self.fila(4 * g + k)), [x; 4], &mut t);
            for k in 0..4 {
                y[k] = t[k] as f32 * self.escala[4 * g + k] * paso + self.sesgo[4 * g + k];
            }
        }
    }
}

/// Suma a `s` cuatro productos punto de `n` números.
trait Cuatro: Copy {
    fn sumar(w: [&[Self]; 4], x: [&[i16]; 4], s: &mut [i32; 4]);
}

macro_rules! cuatro {
    ($tipo:ty, $cargar:expr) => {
        impl Cuatro for $tipo {
            #[cfg(not(target_arch = "wasm32"))]
            fn sumar(w: [&[Self]; 4], x: [&[i16]; 4], s: &mut [i32; 4]) {
                for k in 0..4 {
                    s[k] += w[k].iter().zip(x[k]).map(|(a, b)| *a as i32 * *b as i32).sum::<i32>();
                }
            }
            #[cfg(target_arch = "wasm32")]
            #[inline(always)]
            fn sumar(w: [&[Self]; 4], x: [&[i16]; 4], s: &mut [i32; 4]) {
                use core::arch::wasm32::*;
                let n = (0..4).map(|k| w[k].len().min(x[k].len())).min().unwrap();
                let m = n / 8 * 8;
                let mut t = [i32x4_splat(0); 4];
                for i in (0..m).step_by(8) {
                    for k in 0..4 {
                        // SAFETY: i + 8 <= n, dentro de los dos cortes.
                        t[k] = i32x4_add(t[k], unsafe { i32x4_dot_i16x8($cargar(w[k].as_ptr().add(i)), v128_load(x[k].as_ptr().add(i).cast())) });
                    }
                }
                for k in 0..4 {
                    s[k] += i32x4_extract_lane::<0>(t[k]) + i32x4_extract_lane::<1>(t[k]) + i32x4_extract_lane::<2>(t[k]) + i32x4_extract_lane::<3>(t[k]);
                    s[k] += (m..n).map(|i| w[k][i] as i32 * x[k][i] as i32).sum::<i32>();
                }
            }
        }
    };
}
cuatro!(i8, |p: *const i8| i16x8_load_extend_i8x8(p));
cuatro!(i16, |p: *const i16| v128_load(p.cast()));

/// Lleva a enteros y devuelve cuánto vale cada paso.
fn a_enteros(x: &[f32], y: &mut Vec<i16>) -> f32 {
    let tope = x.iter().fold(1e-9f32, |m, v| m.max(v.abs()));
    let k = RANGO / tope;
    y.clear();
    y.extend(x.iter().map(|v| (v * k).round() as i16));
    1.0 / k
}

/// Convolución de 3×3 sobre los tres últimos cuadros. Datos por frecuencia y luego por canal, con un borde de ceros.
struct Conv {
    escala: Vec<f32>,
    /// En 16 bits: son pocos y así no hay que estirarlos en cada uso.
    pesos: Vec<i16>,
    sesgo: Vec<f32>,
    canales: usize,
    ancho: usize,
    /// Cuadros de entrada, del más viejo al más nuevo.
    cuadros: [Vec<f32>; 3],
}

impl Conv {
    fn leer(l: &mut Lector, canales: usize, salidas: usize, ancho: usize) -> Option<Conv> {
        let vacio = || vec![0.0; (ancho + 2) * canales];
        let d = Densa::leer(l, salidas, 9 * canales)?;
        Some(Conv { escala: d.escala, pesos: d.pesos.iter().map(|p| *p as i16).collect(), sesgo: d.sesgo, canales, ancho, cuadros: [vacio(), vacio(), vacio()] })
    }
    /// Recibe un cuadro y calcula el anterior, que ya tiene sus dos vecinos.
    fn paso(&mut self, x: &[f32], y: &mut [f32]) {
        let (c, salidas) = (self.canales, self.escala.len());
        self.cuadros.rotate_left(1);
        self.cuadros[2][c..c * (self.ancho + 1)].copy_from_slice(x);
        let mut enteros: [Vec<i16>; 3] = Default::default();
        let mut pasos = [0.0; 3];
        for k in 0..3 {
            pasos[k] = a_enteros(&self.cuadros[k], &mut enteros[k]);
        }
        for s in 0..salidas {
            let fila = &self.pesos[s * 9 * c..(s + 1) * 9 * c];
            for f0 in (0..self.ancho).step_by(4) {
                // El último grupo puede venir incompleto: repite la última frecuencia.
                let fs = [0, 1, 2, 3].map(|i| (f0 + i).min(self.ancho - 1));
                let mut v = [0.0; 4];
                for k in 0..3 {
                    let w = &fila[k * 3 * c..(k + 1) * 3 * c];
                    let mut t = [0; 4];
                    i16::sumar([w; 4], fs.map(|f| &enteros[k][f * c..(f + 3) * c]), &mut t);
                    for i in 0..4 {
                        v[i] += t[i] as f32 * pasos[k];
                    }
                }
                for i in 0..4 {
                    y[fs[i] * salidas + s] = (v[i] * self.escala[s] + self.sesgo[s]).max(0.0);
                }
            }
        }
    }
}

/// Mitad de frecuencias, quedándose con el mayor de cada par.
fn achicar(x: &[f32], canales: usize, y: &mut [f32]) {
    for (f, y) in y.chunks_exact_mut(canales).enumerate() {
        for (c, y) in y.iter_mut().enumerate() {
            *y = x[2 * f * canales + c].max(x[(2 * f + 1) * canales + c]);
        }
    }
}

struct Lstm {
    densa: Densa,
    h: Vec<f32>,
    c: Vec<f32>,
}

impl Lstm {
    fn leer(l: &mut Lector, entradas: usize) -> Option<Lstm> {
        Some(Lstm { densa: Densa::leer(l, 4 * OCULTAS, entradas + OCULTAS)?, h: vec![0.0; OCULTAS], c: vec![0.0; OCULTAS] })
    }
    fn paso(&mut self, x: &[f32]) {
        // Entrada y memoria tienen tamaños muy distintos: cada una con su propio rango.
        let (mut a, mut b) = (Vec::new(), Vec::new());
        let (pa, pb) = (a_enteros(x, &mut a), a_enteros(&self.h, &mut b));
        let sig = |v: f32| 1.0 / (1.0 + (-v).exp());
        let d = &self.densa;
        for i in 0..OCULTAS {
            let filas = [i, OCULTAS + i, 2 * OCULTAS + i, 3 * OCULTAS + i];
            let (mut ta, mut tb) = ([0; 4], [0; 4]);
            i8::sumar(filas.map(|f| &d.fila(f)[..x.len()]), [&a; 4], &mut ta);
            i8::sumar(filas.map(|f| &d.fila(f)[x.len()..]), [&b; 4], &mut tb);
            let [e, o, g, s] = [0, 1, 2, 3].map(|k| (ta[k] as f32 * pa + tb[k] as f32 * pb) * d.escala[filas[k]] + d.sesgo[filas[k]]);
            self.c[i] = sig(o) * self.c[i] + sig(e) * g.tanh();
            self.h[i] = sig(s) * self.c[i].tanh();
        }
    }
}

pub struct Red {
    convs: [Conv; 3],
    densa: Densa,
    lstm: [Lstm; 2],
    salida: Densa,
    /// Dos números por estado: apagada, soltada, sostenida, tocada y vuelta a tocar.
    marcas: Vec<f32>,
    previo: [u8; TECLAS],
    cuadros: usize,
}

impl Red {
    pub fn leer(l: &mut Lector) -> Option<Red> {
        let convs = [Conv::leer(l, 1, 64, MELES)?, Conv::leer(l, 64, 64, MELES)?, Conv::leer(l, 64, 128, MELES / 2)?];
        let densa = Densa::leer(l, 1024, MELES / 4 * 128)?;
        let lstm = [Lstm::leer(l, 1024 + 2 * TECLAS)?, Lstm::leer(l, OCULTAS)?];
        Some(Red { convs, densa, lstm, salida: Densa::leer(l, 5 * TECLAS, OCULTAS)?, marcas: l.f32s(10)?, previo: [0; TECLAS], cuadros: 0 })
    }

    /// Un cuadro de energía por banda. Devuelve el estado de cada tecla hace tres cuadros y la probabilidad de que la hayan tocado.
    pub fn paso(&mut self, mel: &[f32]) -> Option<([u8; TECLAS], [f32; TECLAS])> {
        self.cuadros += 1;
        let mut a = vec![0.0; MELES * 64];
        let mut b = vec![0.0; MELES * 64];
        self.convs[0].paso(mel, &mut a);
        if self.cuadros < 2 {
            return None;
        }
        self.convs[1].paso(&a, &mut b);
        if self.cuadros < 3 {
            return None;
        }
        let mut c = vec![0.0; MELES / 2 * 64];
        achicar(&b, 64, &mut c);
        let mut d = vec![0.0; MELES / 2 * 128];
        self.convs[2].paso(&c, &mut d);
        if self.cuadros < 4 {
            return None;
        }
        let mut e = vec![0.0; MELES / 4 * 128];
        achicar(&d, 128, &mut e);
        let mut x = vec![0.0; 1024];
        let mut enteros = Vec::new();
        let paso = a_enteros(&e, &mut enteros);
        self.densa.aplicar(&enteros, paso, &mut x);
        x.extend(self.previo.iter().flat_map(|s| [self.marcas[2 * *s as usize], self.marcas[2 * *s as usize + 1]]));
        let [uno, dos] = &mut self.lstm;
        uno.paso(&x);
        dos.paso(&uno.h);
        let mut y = vec![0.0; 5 * TECLAS];
        let paso = a_enteros(&dos.h, &mut enteros);
        self.salida.aplicar(&enteros, paso, &mut y);
        let mut tocada = [0.0; TECLAS];
        for (t, v) in y.chunks_exact(5).enumerate() {
            let tope = v.iter().cloned().fold(f32::MIN, f32::max);
            let mut p: Vec<f32> = v.iter().map(|x| (x - tope).exp()).collect();
            let suma: f32 = p.iter().sum();
            p.iter_mut().for_each(|x| *x /= suma);
            tocada[t] = p[3] + p[4];
            // Los autores le dan el doble de peso a los comienzos de nota.
            p[3] *= 2.0;
            p[4] *= 2.0;
            self.previo[t] = (0..5).fold(0, |m, i| if p[i] > p[m] { i } else { m }) as u8;
        }
        Some((self.previo, tocada))
    }
}
