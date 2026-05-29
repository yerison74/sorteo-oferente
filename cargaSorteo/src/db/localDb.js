const DB_KEY = "sorteo_mock_db_v2";
const CODE_PATTERN = /^DIE-2026-S01-[A-Z]-\d{3}$/;
const LAST_THREE_DIGITS_PATTERN = /^\d{3}$/;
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

function pad(value, size) {
  return String(value).padStart(size, "0");
}

function buildSeedOferentes() {
  return Array.from({ length: 30 }, (_, index) => {
    const n = index + 1;
    const codeLetter = String.fromCharCode(65 + (index % 26));
    const sequence = pad(index, 3);
    return {
      id: `100000${pad(n, 3)}`,
      name: `OFERENTE DE PRUEBA ${pad(n, 2)}`,
      rpe: `${50000 + n}`,
      lote_a: n % 3 !== 0,
      lote_b: n % 2 === 0 || n % 5 === 0,
      code: `DIE-2026-S01-${codeLetter}-${sequence}`,
    };
  });
}

function buildSeedLotes() {
  const rows = [];
  for (let lote = 1; lote <= 15; lote += 1) {
    const loteType = lote <= 8 ? "A" : "B";
    const itemPrice = 100000 + lote * 17000;
    const totalPrice = itemPrice * 2;
    rows.push({
      id: rows.length + 1,
      lote,
      lote_type: loteType,
      item: 1,
      item_name: `Item ${loteType}-${lote}-1`,
      province: PROVINCES[(lote - 1) % PROVINCES.length],
      item_price: itemPrice,
      total_price: totalPrice,
    });
    rows.push({
      id: rows.length + 1,
      lote,
      lote_type: loteType,
      item: 2,
      item_name: `Item ${loteType}-${lote}-2`,
      province: PROVINCES[lote % PROVINCES.length],
      item_price: itemPrice,
      total_price: totalPrice,
    });
  }
  return rows;
}

const seedDb = {
  oferente: buildSeedOferentes(),
  lote: buildSeedLotes(),
  result: [],
};

function normalizeCode(value) {
  return String(value || "").trim().toUpperCase();
}

function loadDb() {
  const raw = localStorage.getItem(DB_KEY);
  if (!raw) {
    localStorage.setItem(DB_KEY, JSON.stringify(seedDb));
    return structuredClone(seedDb);
  }

  try {
    return JSON.parse(raw);
  } catch {
    localStorage.setItem(DB_KEY, JSON.stringify(seedDb));
    return structuredClone(seedDb);
  }
}

function saveDb(db) {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
}

function nextId(rows) {
  if (!rows.length) return 1;
  return Math.max(...rows.map((row) => Number(row.id) || 0)) + 1;
}

export function findOferenteByCode(code) {
  const db = loadDb();
  const normalized = normalizeCode(code);
  if (!normalized) return null;

  if (LAST_THREE_DIGITS_PATTERN.test(normalized)) {
    return (
      db.oferente.find((item) => normalizeCode(item.code).endsWith(`-${normalized}`)) ||
      null
    );
  }

  if (!CODE_PATTERN.test(normalized)) return null;

  return (
    db.oferente.find((item) => normalizeCode(item.code) === normalized) || null
  );
}

export function getLotesFromOferente(oferente) {
  if (!oferente) return [];
  const options = [];
  if (oferente.lote_a) options.push("A");
  if (oferente.lote_b) options.push("B");
  return options;
}

export function getLoteNumbersByType(loteType) {
  const db = loadDb();
  const normalizedType = normalizeCode(loteType);
  const lotes = db.lote.filter((item) => item.lote_type === normalizedType);
  return [...new Set(lotes.map((item) => item.lote))];
}

export function getLoteDetailBySelection(lote, loteType) {
  const db = loadDb();
  const normalizedType = normalizeCode(loteType);
  const loteNumber = Number(lote);
  if (!loteNumber || !normalizedType) {
    return { lote: null, lote_type: null, items: [], total_price: 0 };
  }

  const items = db.lote.filter(
    (item) => Number(item.lote) === loteNumber && item.lote_type === normalizedType
  );
  const total = items.reduce((sum, item) => sum + Number(item.item_price || 0), 0);

  return {
    lote: loteNumber,
    lote_type: normalizedType,
    items,
    total_price: total,
  };
}

export function hasWonBefore(oferenteId) {
  const db = loadDb();
  return db.result.some((row) => row.encargado === String(oferenteId));
}

export function registerResult(payload) {
  const db = loadDb();

  if (hasWonBefore(payload.encargado)) {
    return {
      ok: false,
      message: "Este oferente ya gano anteriormente",
    };
  }

  const row = {
    id: nextId(db.result),
    lote: Number(payload.lote),
    lote_type: payload.lote_type,
    encargado: String(payload.encargado),
    auxiliar_1: payload.auxiliar_1 ? String(payload.auxiliar_1) : null,
    auxiliar_2: payload.auxiliar_2 ? String(payload.auxiliar_2) : null,
    created_at: new Date().toISOString(),
  };

  db.result.push(row);
  saveDb(db);
  return { ok: true, data: row };
}

export function getResultRows() {
  return loadDb().result;
}

export function getResultDetails() {
  const db = loadDb();
  const oferenteById = new Map(db.oferente.map((item) => [item.id, item]));

  return db.result
    .map((row) => {
      const encargado = oferenteById.get(row.encargado) || null;
      const auxiliar1 = row.auxiliar_1 ? oferenteById.get(row.auxiliar_1) || null : null;
      const auxiliar2 = row.auxiliar_2 ? oferenteById.get(row.auxiliar_2) || null : null;
      return {
        ...row,
        encargado_name: encargado?.name || "No encontrado",
        encargado_code: encargado?.code || "-",
        auxiliar_1_name: auxiliar1?.name || (row.auxiliar_1 ? "No encontrado" : "-"),
        auxiliar_2_name: auxiliar2?.name || (row.auxiliar_2 ? "No encontrado" : "-"),
      };
    })
    .sort((a, b) => b.id - a.id);
}
