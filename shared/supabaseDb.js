import { supabase } from "./supabaseClient.js";

const CODE_PATTERN = /^DIE-2026-S01-[A-Z]-\d{3}$/;
const LAST_THREE_DIGITS_PATTERN = /^\d{3}$/;

function normalizeCode(value) {
  return String(value || "").trim().toUpperCase();
}

function mapOferente(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    rpe: row.rpe,
    lote_a: row.lote_a,
    lote_b: row.lote_b,
    code: row.code,
  };
}

export async function findOferenteByCode(code) {
  const normalized = normalizeCode(code);
  if (!normalized) return null;

  if (LAST_THREE_DIGITS_PATTERN.test(normalized)) {
    const { data, error } = await supabase
      .from("oferente")
      .select("*")
      .ilike("code", `%-${normalized}`)
      .limit(1)
      .maybeSingle();

    if (error) {
      console.error("findOferenteByCode:", error);
      return null;
    }
    return mapOferente(data);
  }

  if (!CODE_PATTERN.test(normalized)) return null;

  const { data, error } = await supabase
    .from("oferente")
    .select("*")
    .eq("code", normalized)
    .maybeSingle();

  if (error) {
    console.error("findOferenteByCode:", error);
    return null;
  }
  return mapOferente(data);
}

export function getLotesFromOferente(oferente) {
  if (!oferente) return [];
  const options = [];
  if (oferente.lote_a) options.push("A");
  if (oferente.lote_b) options.push("B");
  return options;
}

export async function getLoteNumbersByType(loteType) {
  const normalizedType = normalizeCode(loteType);
  if (!normalizedType) return [];

  const { data, error } = await supabase
    .from("lote")
    .select("lote")
    .eq("lote_type", normalizedType);

  if (error) {
    console.error("getLoteNumbersByType:", error);
    return [];
  }

  return [...new Set((data || []).map((row) => row.lote))].sort(
    (a, b) => a - b
  );
}

export async function getLoteDetailBySelection(lote, loteType) {
  const normalizedType = normalizeCode(loteType);
  const loteNumber = Number(lote);
  if (!loteNumber || !normalizedType) {
    return { lote: null, lote_type: null, items: [], total_price: 0 };
  }

  const { data, error } = await supabase
    .from("lote")
    .select("*")
    .eq("lote", loteNumber)
    .eq("lote_type", normalizedType)
    .order("item", { ascending: true });

  if (error) {
    console.error("getLoteDetailBySelection:", error);
    return { lote: loteNumber, lote_type: normalizedType, items: [], total_price: 0 };
  }

  const items = data || [];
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

/** true solo si ya fue Ganador (columna encargado); suplentes pueden volver a salir */
export async function hasBeenGanadorBefore(oferenteId) {
  const { data, error } = await supabase
    .from("result")
    .select("id")
    .eq("encargado", String(oferenteId))
    .limit(1);

  if (error) {
    console.error("hasBeenGanadorBefore:", error);
    return false;
  }
  return (data || []).length > 0;
}

export const hasWonBefore = hasBeenGanadorBefore;

export async function registerResult(payload) {
  if (await hasBeenGanadorBefore(payload.encargado)) {
    return {
      ok: false,
      message: "Esta persona ya fue ganador y no puede salir de nuevo como ganador",
    };
  }

  const { data, error } = await supabase
    .from("result")
    .insert({
      lote: Number(payload.lote),
      lote_type: payload.lote_type,
      encargado: String(payload.encargado),
      auxiliar_1: payload.auxiliar_1 ? String(payload.auxiliar_1) : null,
      auxiliar_2: payload.auxiliar_2 ? String(payload.auxiliar_2) : null,
    })
    .select()
    .single();

  if (error) {
    if (error.code === "23505") {
      return {
        ok: false,
        message: "Esta persona ya fue ganador y no puede salir de nuevo como ganador",
      };
    }
    console.error("registerResult:", error);
    return { ok: false, message: error.message || "Error al guardar en Supabase" };
  }

  return { ok: true, data };
}

export async function getResultDetails() {
  const { data: results, error: resultError } = await supabase
    .from("result")
    .select("*")
    .order("created_at", { ascending: false });

  if (resultError) {
    console.error("getResultDetails:", resultError);
    return [];
  }

  if (!results?.length) return [];

  const ids = new Set();
  results.forEach((r) => {
    ids.add(r.encargado);
    if (r.auxiliar_1) ids.add(r.auxiliar_1);
    if (r.auxiliar_2) ids.add(r.auxiliar_2);
  });

  const { data: oferentes, error: ofError } = await supabase
    .from("oferente")
    .select("*")
    .in("id", [...ids]);

  if (ofError) {
    console.error("getResultDetails oferentes:", ofError);
  }

  const byId = new Map((oferentes || []).map((o) => [o.id, mapOferente(o)]));

  return results.map((row) => {
    const encargado = byId.get(row.encargado);
    const auxiliar1 = row.auxiliar_1 ? byId.get(row.auxiliar_1) : null;
    const auxiliar2 = row.auxiliar_2 ? byId.get(row.auxiliar_2) : null;
    return {
      ...row,
      encargado_name: encargado?.name || "No encontrado",
      encargado_code: encargado?.code || "-",
      auxiliar_1_name: auxiliar1?.name || (row.auxiliar_1 ? "No encontrado" : "-"),
      auxiliar_2_name: auxiliar2?.name || (row.auxiliar_2 ? "No encontrado" : "-"),
    };
  });
}
