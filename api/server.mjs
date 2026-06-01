import cors from "cors";
import express from "express";
import { lotes, oferentes as seedOferentes } from "./testData.mjs";

const app = express();
const PORT = 3000;

const CODE_PATTERN = /^DIE-2026-S01-[A-Z]-\d{3}$/;
const LAST_THREE_DIGITS_PATTERN = /^\d{3}$/;

let liveState = null;
let results = [];
let nextResultId = 1;

app.use(cors());
app.use(express.json());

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

function findOferenteByCode(code) {
  const normalized = normalizeCode(code);
  if (!normalized) return null;

  if (LAST_THREE_DIGITS_PATTERN.test(normalized)) {
    const match = seedOferentes.find((row) =>
      row.code.toUpperCase().endsWith(`-${normalized}`)
    );
    return mapOferente(match);
  }

  if (!CODE_PATTERN.test(normalized)) return null;

  const match = seedOferentes.find(
    (row) => row.code.toUpperCase() === normalized
  );
  return mapOferente(match);
}

function hasWonBefore(oferenteId) {
  return results.some((row) => row.encargado === String(oferenteId));
}

app.get("/api/live-state", (_req, res) => {
  res.json(liveState || {});
});

app.put("/api/live-state", (req, res) => {
  liveState = req.body;
  res.json({ ok: true });
});

app.get("/api/oferentes/search", (req, res) => {
  const oferente = findOferenteByCode(req.query.code);
  if (!oferente) {
    res.status(404).json({ message: "No encontrado" });
    return;
  }
  res.json(oferente);
});

app.get("/api/lotes", (req, res) => {
  const loteType = normalizeCode(req.query.lote_type);
  if (!loteType) {
    res.json([]);
    return;
  }

  const numbers = [
    ...new Set(
      lotes.filter((row) => row.lote_type === loteType).map((row) => row.lote)
    ),
  ].sort((a, b) => a - b);

  res.json(numbers);
});

app.get("/api/lotes/:lote/:loteType", (req, res) => {
  const loteNumber = Number(req.params.lote);
  const loteType = normalizeCode(req.params.loteType);

  if (!loteNumber || !loteType) {
    res.json({ lote: null, lote_type: null, items: [], total_price: 0 });
    return;
  }

  const items = lotes
    .filter((row) => row.lote === loteNumber && row.lote_type === loteType)
    .sort((a, b) => a.item - b.item);

  const total_price = items.reduce(
    (sum, item) => sum + Number(item.item_price || 0),
    0
  );

  res.json({
    lote: loteNumber,
    lote_type: loteType,
    items,
    total_price,
  });
});

app.get("/api/results/has-won/:oferenteId", (req, res) => {
  res.json({ won: hasWonBefore(req.params.oferenteId) });
});

app.get("/api/results", (_req, res) => {
  if (!results.length) {
    res.json([]);
    return;
  }

  const byId = new Map(seedOferentes.map((row) => [row.id, mapOferente(row)]));

  const rows = [...results]
    .sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    )
    .map((row) => {
      const encargado = byId.get(row.encargado);
      const auxiliar1 = row.auxiliar_1 ? byId.get(row.auxiliar_1) : null;
      const auxiliar2 = row.auxiliar_2 ? byId.get(row.auxiliar_2) : null;

      return {
        ...row,
        encargado_name: encargado?.name || "No encontrado",
        encargado_code: encargado?.code || "-",
        auxiliar_1_name:
          auxiliar1?.name || (row.auxiliar_1 ? "No encontrado" : "-"),
        auxiliar_2_name:
          auxiliar2?.name || (row.auxiliar_2 ? "No encontrado" : "-"),
      };
    });

  res.json(rows);
});

app.post("/api/results", (req, res) => {
  const payload = req.body || {};

  if (hasWonBefore(payload.encargado)) {
    res.status(409).json({
      ok: false,
      message: "Este oferente ya gano anteriormente",
    });
    return;
  }

  const row = {
    id: nextResultId++,
    lote: Number(payload.lote),
    lote_type: payload.lote_type,
    encargado: String(payload.encargado),
    auxiliar_1: payload.auxiliar_1 ? String(payload.auxiliar_1) : null,
    auxiliar_2: payload.auxiliar_2 ? String(payload.auxiliar_2) : null,
    created_at: new Date().toISOString(),
  };

  results.push(row);
  res.json({ ok: true, data: row });
});

app.listen(PORT, () => {
  console.log(`Sorteo API: http://localhost:${PORT}/api`);
});
