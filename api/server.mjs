import cors from "cors";
import express from "express";

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());

let liveState = null;

app.get("/api/live-state", (_req, res) => {
  res.json(liveState || {});
});

app.put("/api/live-state", (req, res) => {
  liveState = req.body;
  res.json({ ok: true });
});

app.listen(PORT, () => {
  console.log(`Sorteo API local: http://localhost:${PORT}/api`);
});
