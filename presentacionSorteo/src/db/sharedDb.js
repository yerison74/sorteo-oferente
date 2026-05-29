export const LIVE_STATE_KEY = "sorteo_live_state_v1";
export const DB_KEY = "sorteo_mock_db_v2";

function parseJson(value) {
  if (!value) return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

export function getLiveState() {
  return parseJson(localStorage.getItem(LIVE_STATE_KEY));
}

export function getDb() {
  const db = parseJson(localStorage.getItem(DB_KEY));
  if (!db) return { oferente: [], lote: [], result: [] };
  return db;
}

export function getLoteDetailBySelection(lote, loteType) {
  const db = getDb();
  const normalizedType = String(loteType || "").trim().toUpperCase();
  const loteNumber = Number(lote);
  if (!loteNumber || !normalizedType) {
    return { lote: null, lote_type: null, items: [], total_price: 0 };
  }

  const items = (db.lote || []).filter(
    (item) =>
      Number(item.lote) === loteNumber && item.lote_type === normalizedType
  );
  const total = items.reduce(
    (sum, item) => sum + Number(item.item_price || 0),
    0
  );

  return {
    lote: loteNumber,
    lote_type: normalizedType,
    items,
    total_price: total,
  };
}

export function getResultDetailsFromDb() {
  const db = getDb();
  const oferenteById = new Map((db.oferente || []).map((o) => [o.id, o]));
  return (db.result || [])
    .map((row) => {
      const encargado = oferenteById.get(row.encargado);
      const auxiliar1 = row.auxiliar_1 ? oferenteById.get(row.auxiliar_1) : null;
      const auxiliar2 = row.auxiliar_2 ? oferenteById.get(row.auxiliar_2) : null;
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
