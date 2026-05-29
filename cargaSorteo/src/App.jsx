import { useEffect, useMemo, useState } from "react";
import {
  findOferenteByCode,
  getLoteDetailBySelection,
  getLoteNumbersByType,
  getResultDetails,
  hasWonBefore,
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
  const [resultRows, setResultRows] = useState(() => getResultDetails());
  const [currentStep, setCurrentStep] = useState(1);

  const lotesDisponibles = useMemo(
    () => (loteType ? getLoteNumbersByType(loteType) : []),
    [loteType]
  );
  const pasoLoteCompleto = Boolean(loteType && lote);
  const paso2Completo = Boolean(encargado) || stepClicks.encargado;
  const paso3Completo = Boolean(auxiliar1) || stepClicks.auxiliar1;
  const paso4Completo = Boolean(auxiliar2) || stepClicks.auxiliar2;
  const targetLabel =
    searchTarget === "encargado"
      ? "encargado"
      : searchTarget === "auxiliar1"
        ? "auxiliar 1"
        : "auxiliar 2";
  const previewRow = {
    lote: lote || "-",
    lote_type: loteType || "-",
    encargado_name: encargado?.name || "-",
    auxiliar_1_name: auxiliar1?.name || "-",
    auxiliar_2_name: auxiliar2?.name || "-",
  };
  const loteDetail = useMemo(
    () => getLoteDetailBySelection(lote, loteType),
    [lote, loteType]
  );

  function buildLivePayload(overrides = {}) {
    return {
      updatedAt: new Date().toISOString(),
      step: currentStep,
      lote,
      loteType,
      encargado: encargado
        ? { id: encargado.id, name: encargado.name, code: encargado.code, rpe: encargado.rpe }
        : null,
      auxiliar1: auxiliar1 ? { id: auxiliar1.id, name: auxiliar1.name } : null,
      auxiliar2: auxiliar2 ? { id: auxiliar2.id, name: auxiliar2.name } : null,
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

  function handleBuscarPorPaso(event) {
    event.preventDefault();
    if (!pasoLoteCompleto) {
      setError("Primero debes definir el lote y tipo de lote.");
      return;
    }

    const data = findOferenteByCode(searchCode);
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

    if (currentStep === 2 && hasWonBefore(data.id)) {
      setEncargado(null);
      setMensaje("");
      setError("Este oferente ya gano anteriormente");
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

  function goToNextStep() {
    if (currentStep === 1 && !pasoLoteCompleto) return;
    if (currentStep === 2 && !encargado) return;
    if (currentStep === 3 && !auxiliar1) return;
    if (currentStep >= 4) return;

    const next = currentStep + 1;

    // Al salir del paso 1, enviar de inmediato el detalle del lote a presentacionSorteo
    if (currentStep === 1) {
      const detail = getLoteDetailBySelection(lote, loteType);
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

  function handleRegistrar() {
    if (!encargado) return;
    if (!loteType || !lote) {
      setError("Debes seleccionar lote y tipo de lote.");
      setMensaje("");
      return;
    }
    if (!auxiliar1 || !auxiliar2) {
      setError("Debes seleccionar auxiliar 1 y auxiliar 2.");
      setMensaje("");
      return;
    }

    const response = registerResult({
      lote,
      lote_type: loteType,
      encargado: encargado.id,
      auxiliar_1: auxiliar1?.id || null,
      auxiliar_2: auxiliar2?.id || null,
    });

    if (!response.ok) {
      setError(response.message);
      setMensaje("");
      return;
    }

    setMensaje("Registro guardado correctamente en la tabla result.");
    setError("");
    setResultRows(getResultDetails());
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
        <img src="../public/logo512.png" alt="Logo" className="logo" />
        <div>
          <h1>Carga de Sorteo</h1>
          <p>Consulta por codigo en base local de pruebas.</p>
        </div>
      </header>

      <section className="card">
        <h2>Buscar adjudicado</h2>
        <ol className="timelineHorizontal">
          <li className={currentStep >= 1 ? "active" : ""}>1. Lote</li>
          <li className={currentStep >= 2 ? "active" : ""}>2. Encargado</li>
          <li className={currentStep >= 3 ? "active" : ""}>3. Auxiliar 1</li>
          <li className={currentStep >= 4 ? "active" : ""}>4. Auxiliar 2</li>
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
            <h3>Paso 2: Seleccionar encargado</h3>
            <form onSubmit={handleBuscarPorPaso} className="searchForm">
              <label htmlFor="codigoEncargado">Codigo de encargado (3 digitos)</label>
              <input
                id="codigoEncargado"
                type="text"
                value={searchCode}
                onChange={(event) => setSearchCode(event.target.value)}
                placeholder="Ejemplo: 000"
                required
              />
              <button type="submit">Buscar encargado</button>
            </form>
            {encargado && (
              <p className="auxInfo">
                Encargado: {encargado.name} (ID: {encargado.id})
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
            <h3>Paso 3: Seleccionar auxiliar 1</h3>
            <form onSubmit={handleBuscarPorPaso} className="searchForm">
              <label htmlFor="codigoAux1">Codigo de auxiliar 1 (3 digitos)</label>
              <input
                id="codigoAux1"
                type="text"
                value={searchCode}
                onChange={(event) => setSearchCode(event.target.value)}
                placeholder="Ejemplo: 001"
                required
              />
              <button type="submit">Buscar auxiliar 1</button>
            </form>
            {auxiliar1 && (
              <p className="auxInfo">
                Auxiliar 1: {auxiliar1.name} (ID: {auxiliar1.id})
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
            <h3>Paso 4: Seleccionar auxiliar 2</h3>
            <form onSubmit={handleBuscarPorPaso} className="searchForm">
              <label htmlFor="codigoAux2">Codigo de auxiliar 2 (3 digitos)</label>
              <input
                id="codigoAux2"
                type="text"
                value={searchCode}
                onChange={(event) => setSearchCode(event.target.value)}
                placeholder="Ejemplo: 002"
                required
              />
              <button type="submit">Buscar auxiliar 2</button>
            </form>
            {auxiliar2 && (
              <p className="auxInfo">
                Auxiliar 2: {auxiliar2.name} (ID: {auxiliar2.id})
              </p>
            )}
            <div className="stepActions">
              <button type="button" className="ghost" onClick={goToPreviousStep}>
                Anterior
              </button>
              <button type="button" onClick={handleRegistrar} disabled={!auxiliar2}>
                Registrar resultado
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
          Registro en curso: Lote {previewRow.lote} ({previewRow.lote_type}) | Encargado:{" "}
          {previewRow.encargado_name} | Aux1: {previewRow.auxiliar_1_name} | Aux2:{" "}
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
                  <th>ID</th>
                  <th>Lote</th>
                  <th>Tipo</th>
                  <th>Encargado</th>
                  <th>Auxiliar 1</th>
                  <th>Auxiliar 2</th>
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
