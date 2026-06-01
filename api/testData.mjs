const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const PROVINCES = [
  "Santo Domingo",
  "Santiago",
  "San Cristobal",
  "La Vega",
  "La Romana",
  "Puerto Plata",
  "San Pedro de Macoris",
  "Duarte",
];

export const oferentes = Array.from({ length: 30 }, (_, i) => {
  const n = i + 1;
  const suffix = String(i).padStart(3, "0");
  const letter = LETTERS[i % LETTERS.length];
  return {
    id: String(100000000 + n),
    name: `OFERENTE DE PRUEBA ${String(n).padStart(2, "0")}`,
    rpe: String(50000 + n),
    lote_a: n % 3 !== 0,
    lote_b: n % 2 === 0 || n % 3 === 0,
    code: `DIE-2026-S01-${letter}-${suffix}`,
  };
});

export const lotes = [];
for (let lote = 1; lote <= 15; lote += 1) {
  const loteType = lote <= 8 ? "A" : "B";
  const basePrice = lote <= 8 ? 100000 + lote * 17000 : 236000 + (lote - 8) * 17000;
  const totalPrice = basePrice * 2;
  for (let item = 1; item <= 2; item += 1) {
    lotes.push({
      id: lotes.length + 1,
      lote,
      lote_type: loteType,
      item,
      item_name: `Item ${loteType}-${lote}-${item}`,
      province: PROVINCES[(lote + item) % PROVINCES.length],
      item_price: basePrice,
      total_price: totalPrice,
    });
  }
}
