import { useEffect, useState } from "react";
import {
  findOferenteByCode,
  getLoteDetailBySelection,
  getLoteNumbersByType,
  getResultDetails,
  hasBeenGanadorBefore,
  registerResult,
} from "./db/localDb";
import { publishLiveState } from "../../shared/liveSync.js";

function App() {
  const [searchCode, setSearchCode] = useState("");
  const [encargado, setEncargado] = useState(null);
  const [buscado, setBuscado] = useState(false);
  const [loteType, setLoteType] = useState("");
  const [lote, setLote] = useState("");
  const [auxiliar1, setAuxiliar1] = useState(null);
  const [auxiliar2, setAuxiliar2] = useState(null);
  const [searchTarget, setSearchTarget] = useState("encargado");
  const [stepClicks, setStepClicks] = useState({
    encargado: false,
    auxiliar1: false,
    auxiliar2: false,
  });
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");
  const [resultRows, setResultRows] = useState([]);
  const [lotesDisponibles, setLotesDisponibles] = useState([]);
  const [loteDetail, setLoteDetail] = useState({
    lote: null,
    lote_type: null,
    items: [],
    total_price: 0,
  });
  const [loading, setLoading] = useState(false);
  const [currentStep, setCurrentStep] = useState(1);

  useEffect(() => {
    getResultDetails().then(setResultRows);
  }, []);

  useEffect(() => {
    if (!loteType) {
      setLotesDisponibles([]);
      return;
    }
    getLoteNumbersByType(loteType).then(setLotesDisponibles);
  }, [loteType]);

  useEffect(() => {
    if (!lote || !loteType) {
      setLoteDetail({ lote: null, lote_type: null, items: [], total_price: 0 });
      return;
    }
    getLoteDetailBySelection(lote, loteType).then(setLoteDetail);
  }, [lote, loteType]);
  const pasoLoteCompleto = Boolean(loteType && lote);
  const paso2Completo = Boolean(encargado) || stepClicks.encargado;
  const paso3Completo = Boolean(auxiliar1) || stepClicks.auxiliar1;
  const paso4Completo = Boolean(auxiliar2) || stepClicks.auxiliar2;
  const targetLabel =
    searchTarget === "encargado"
      ? "ganador"
      : searchTarget === "auxiliar1"
        ? "primer suplente"
        : "segundo suplente";
  const previewRow = {
    lote: lote || "-",
    lote_type: loteType || "-",
    encargado_name: encargado?.name || "-",
    auxiliar_1_name: auxiliar1?.name || "-",
    auxiliar_2_name: auxiliar2?.name || "-",
  };

  function buildLivePayload(overrides = {}) {
    return {
      updatedAt: new Date().toISOString(),
      step: currentStep,
      lote,
      loteType,
      encargado: encargado
        ? { id: encargado.id, name: encargado.name, code: encargado.code, rpe: encargado.rpe }
        : null,
      auxiliar1: auxiliar1
        ? { id: auxiliar1.id, name: auxiliar1.name, code: auxiliar1.code }
        : null,
      auxiliar2: auxiliar2
        ? { id: auxiliar2.id, name: auxiliar2.name, code: auxiliar2.code }
        : null,
      previewRow,
      loteDetail,
      message: mensaje,
      error,
      results: resultRows,
      ...overrides,
    };
  }

  useEffect(() => {
    publishLiveState(buildLivePayload());
  }, [
    currentStep,
    lote,
    loteType,
    encargado,
    auxiliar1,
    auxiliar2,
    previewRow,
    loteDetail,
    mensaje,
    error,
    resultRows,
  ]);

  async function handleBuscarPorPaso(event) {
    event.preventDefault();
    if (!pasoLoteCompleto) {
      setError("Primero debes definir el lote y tipo de lote.");
      return;
    }

    setLoading(true);
    const data = await findOferenteByCode(searchCode);
    setLoading(false);
    setBuscado(true);
    if (currentStep === 2) {
      setStepClicks((prev) => ({ ...prev, encargado: true }));
    } else if (currentStep === 3) {
      setStepClicks((prev) => ({ ...prev, auxiliar1: true }));
    } else if (currentStep === 4) {
      setStepClicks((prev) => ({ ...prev, auxiliar2: true }));
    }

    if (!data) {
      if (currentStep === 2) setEncargado(null);
      if (currentStep === 3) setAuxiliar1(null);
      if (currentStep === 4) setAuxiliar2(null);
      setMensaje("");
      setError("No se encontro un registro para el codigo ingresado.");
      return;
    }

    if (currentStep === 2 && (await hasBeenGanadorBefore(data.id))) {
      setEncargado(null);
      setMensaje("");
      setError("Esta persona ya fue ganador y no puede salir de nuevo como ganador");
      return;
    }

    if (currentStep === 2) {
      setEncargado(data);
    } else if (currentStep === 3) {
      setAuxiliar1(data);
    } else if (currentStep === 4) {
      setAuxiliar2(data);
    }

    setSearchCode("");
    setMensaje("");
    setError("");
  }

  async function goToNextStep() {
    if (currentStep === 1 && !pasoLoteCompleto) return;
    if (currentStep === 2 && !encargado) return;
    if (currentStep === 3 && !auxiliar1) return;
    if (currentStep >= 4) return;

    const next = currentStep + 1;

    if (currentStep === 1) {
      const detail = await getLoteDetailBySelection(lote, loteType);
      setLoteDetail(detail);
      publishLiveState(
        buildLivePayload({
          step: 2,
          lote,
          loteType,
          loteDetail: detail,
          updatedAt: new Date().toISOString(),
        })
      );
    }

    setCurrentStep(next);
    setSearchTarget(next === 2 ? "encargado" : next === 3 ? "auxiliar1" : "auxiliar2");
    setSearchCode("");
    setError("");
    setMensaje("");
  }

  function goToPreviousStep() {
    if (currentStep <= 1) return;
    const prev = currentStep - 1;
    setCurrentStep(prev);
    setSearchTarget(prev === 2 ? "encargado" : prev === 3 ? "auxiliar1" : "auxiliar2");
    setSearchCode("");
    setError("");
    setMensaje("");
  }

  async function handleRegistrar() {
    if (!encargado) return;
    if (!loteType || !lote) {
      setError("Debes seleccionar lote y tipo de lote.");
      setMensaje("");
      return;
    }
    if (!auxiliar1 || !auxiliar2) {
      setError("Debes seleccionar primer suplente y segundo suplente.");
      setMensaje("");
      return;
    }

    setLoading(true);
    const response = await registerResult({
      lote,
      lote_type: loteType,
      encargado: encargado.id,
      auxiliar_1: auxiliar1?.id || null,
      auxiliar_2: auxiliar2?.id || null,
    });
    setLoading(false);

    if (!response.ok) {
      setError(response.message);
      setMensaje("");
      return;
    }

    setMensaje("Registro guardado correctamente en Supabase.");
    setError("");
    const rows = await getResultDetails();
    setResultRows(rows);
    setCurrentStep(1);
    setLoteType("");
    setLote("");
    setEncargado(null);
    setAuxiliar1(null);
    setAuxiliar2(null);
    setSearchCode("");
    setSearchTarget("encargado");
    setStepClicks({ encargado: false, auxiliar1: false, auxiliar2: false });
    setBuscado(false);
  }

  return (
    <main className="container">
      <header className="header">
        <img src="/logoDie.png" alt="Logo" className="logo" />
        <div>
          <h1>Carga de Sorteo</h1>
          <p>Conectado a Supabase</p>
        </div>
      </header>

      <section className="card">
        <h2>Buscar adjudicado</h2>
        <ol className="timelineHorizontal">
          <li className={currentStep >= 1 ? "active" : ""}>1. Lote</li>
          <li className={currentStep >= 2 ? "active" : ""}>2. Ganador</li>
          <li className={currentStep >= 3 ? "active" : ""}>3. Primer suplente</li>
          <li className={currentStep >= 4 ? "active" : ""}>4. Segundo suplente</li>
        </ol>

        <div className="wizardShell">
          <section className={`stepPanel ${currentStep === 1 ? "active" : "inactive"}`}>
            <h3>Paso 1: Definir lote en concurso</h3>
            <label htmlFor="loteType">Tipo de lote</label>
            <select
              id="loteType"
              value={loteType}
              onChange={(event) => {
                setLoteType(event.target.value);
                setLote("");
                setEncargado(null);
                setAuxiliar1(null);
                setAuxiliar2(null);
                setSearchCode("");
                setSearchTarget("encargado");
                setStepClicks({ encargado: false, auxiliar1: false, auxiliar2: false });
                setBuscado(false);
                setError("");
                setMensaje("");
              }}
            >
              <option value="">Selecciona</option>
              <option value="A">A</option>
              <option value="B">B</option>
            </select>

            <label htmlFor="lote">Numero de lote</label>
            <select
              id="lote"
              value={lote}
              onChange={(event) => {
                setLote(event.target.value);
                setEncargado(null);
                setAuxiliar1(null);
                setAuxiliar2(null);
                setSearchCode("");
                setSearchTarget("encargado");
                setStepClicks({ encargado: false, auxiliar1: false, auxiliar2: false });
                setBuscado(false);
                setError("");
                setMensaje("");
              }}
              disabled={!loteType}
            >
              <option value="">Selecciona</option>
              {lotesDisponibles.map((num) => (
                <option key={num} value={num}>
                  {num}
                </option>
              ))}
            </select>

            <div className="stepActions">
              <button type="button" onClick={goToNextStep} disabled={!pasoLoteCompleto}>
                Siguiente
              </button>
            </div>
          </section>

          <section className={`stepPanel ${currentStep === 2 ? "active" : "inactive"}`}>
            <h3>Paso 2: Seleccionar ganador</h3>
            <form onSubmit={handleBuscarPorPaso} className="searchForm">
              <label htmlFor="codigoEncargado">Codigo de ganador (3 digitos)</label>
              <input
                id="codigoEncargado"
                type="text"
                value={searchCode}
                onChange={(event) => setSearchCode(event.target.value)}
                placeholder="Ejemplo: 000"
                required
              />
              <button type="submit" disabled={loading}>
                {loading ? "Buscando..." : "Buscar ganador"}
              </button>
            </form>
            {encargado && (
              <p className="auxInfo">
                Ganador: {encargado.name} (RNC: {encargado.id})
              </p>
            )}
            <div className="stepActions">
              <button type="button" className="ghost" onClick={goToPreviousStep}>
                Anterior
              </button>
              <button type="button" onClick={goToNextStep} disabled={!encargado}>
                Siguiente
              </button>
            </div>
          </section>

          <section className={`stepPanel ${currentStep === 3 ? "active" : "inactive"}`}>
            <h3>Paso 3: Seleccionar primer suplente</h3>
            <form onSubmit={handleBuscarPorPaso} className="searchForm">
              <label htmlFor="codigoAux1">Codigo de primer suplente (3 digitos)</label>
              <input
                id="codigoAux1"
                type="text"
                value={searchCode}
                onChange={(event) => setSearchCode(event.target.value)}
                placeholder="Ejemplo: 001"
                required
              />
              <button type="submit" disabled={loading}>
                {loading ? "Buscando..." : "Buscar primer suplente"}
              </button>
            </form>
            {auxiliar1 && (
              <p className="auxInfo">
                Primer suplente: {auxiliar1.name} (RNC: {auxiliar1.id})
              </p>
            )}
            <div className="stepActions">
              <button type="button" className="ghost" onClick={goToPreviousStep}>
                Anterior
              </button>
              <button type="button" onClick={goToNextStep} disabled={!auxiliar1}>
                Siguiente
              </button>
            </div>
          </section>

          <section className={`stepPanel ${currentStep === 4 ? "active" : "inactive"}`}>
            <h3>Paso 4: Seleccionar segundo suplente</h3>
            <form onSubmit={handleBuscarPorPaso} className="searchForm">
              <label htmlFor="codigoAux2">Codigo de segundo suplente (3 digitos)</label>
              <input
                id="codigoAux2"
                type="text"
                value={searchCode}
                onChange={(event) => setSearchCode(event.target.value)}
                placeholder="Ejemplo: 002"
                required
              />
              <button type="submit" disabled={loading}>
                {loading ? "Buscando..." : "Buscar segundo suplente"}
              </button>
            </form>
            {auxiliar2 && (
              <p className="auxInfo">
                Segundo suplente: {auxiliar2.name} (RNC: {auxiliar2.id})
              </p>
            )}
            <div className="stepActions">
              <button type="button" className="ghost" onClick={goToPreviousStep}>
                Anterior
              </button>
              <button type="button" onClick={handleRegistrar} disabled={!auxiliar2 || loading}>
                {loading ? "Guardando..." : "Registrar resultado"}
              </button>
            </div>
          </section>
        </div>

        {buscado && !encargado && error && <p className="status error">{error}</p>}
        {mensaje && <p className="status ok">{mensaje}</p>}
      </section>

      <section className="card resultsListCard">
        <h2>Listado de result</h2>
        <p className="status">
          Registro en curso: Lote {previewRow.lote} ({previewRow.lote_type}) | Ganador:{" "}
          {previewRow.encargado_name} | 1er suplente: {previewRow.auxiliar_1_name} | 2do suplente:{" "}
          {previewRow.auxiliar_2_name}
        </p>
        {!resultRows.length && (
          <p className="status">Aun no hay registros en la tabla result.</p>
        )}

        {!!resultRows.length && (
          <div className="tableWrap">
            <table className="resultsTable">
              <thead>
                <tr>
                  <th>RNC</th>
                  <th>Lote</th>
                  <th>Tipo</th>
                  <th>Ganador</th>
                  <th>Primer suplente</th>
                  <th>Segundo suplente</th>
                  <th>Fecha</th>
                </tr>
              </thead>
              <tbody>
                {resultRows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.id}</td>
                    <td>{row.lote}</td>
                    <td>{row.lote_type}</td>
                    <td>
                      {row.encargado_name}
                      <br />
                      <small>{row.encargado_code}</small>
                    </td>
                    <td>{row.auxiliar_1_name}</td>
                    <td>{row.auxiliar_2_name}</td>
                    <td>{new Date(row.created_at).toLocaleString("es-DO")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}

export default App;
