import { useEffect, useState } from "react";
import { getLoteDetailBySelection } from "./db/sharedDb";
import { subscribeLiveState } from "../../shared/liveSync.js";

const EMPTY_LOTE = { lote: null, lote_type: null, items: [], total_price: 0 };

function formatFecha(value) {
  if (!value) return "--";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "--";
  return date.toLocaleString("es-DO");
}

function App() {
  const [liveState, setLiveState] = useState(null);
  const [loteDetail, setLoteDetail] = useState(EMPTY_LOTE);

  useEffect(() => {
    return subscribeLiveState((state) => setLiveState(state));
  }, []);

  useEffect(() => {
    if (liveState?.loteDetail?.items?.length) {
      setLoteDetail(liveState.loteDetail);
      return;
    }

    if (liveState?.lote && liveState?.loteType) {
      let cancelled = false;
      getLoteDetailBySelection(liveState.lote, liveState.loteType).then(
        (detail) => {
          if (!cancelled) setLoteDetail(detail);
        }
      );
      return () => {
        cancelled = true;
      };
    }

    setLoteDetail(EMPTY_LOTE);
  }, [liveState]);

  const loteItems = loteDetail.items || [];
  const loteTotal = loteDetail.total_price || 0;
  const loteNum = loteDetail.lote ?? liveState?.lote;
  const loteType = loteDetail.lote_type ?? liveState?.loteType;
  const hasLote = Boolean(loteNum && loteType);

  return (
    <main className="screen">
      <header className="topbar">
        <img src="/logoDie.png" alt="Logo" className="logo" />
        <h1>Presentación del Sorteo</h1>
      </header>

      <section
        className={`loteDetailCard ${hasLote ? "sectionReveal" : ""}`}
      >
        <h2>Detalle del lote seleccionado</h2>

        {!hasLote && (
          <p className="status">
            Selecciona lote y tipo en cargaSorteo, luego pulsa Siguiente para
            mostrar el detalle aqui.
          </p>
        )}

        {hasLote && (
          <>
            <div className="loteHero">
              <p className="loteHeroNumero">Lote {loteNum}</p>
              <p className="loteHeroTipo">Tombola {loteType}</p>
            </div>

            <div className="loteSummary">
              <p>
                <span>Items:</span> <strong>{loteItems.length}</strong>
              </p>
              <p>
                <span>Total lote:</span>{" "}
                <strong>
                  RD$ {Number(loteTotal).toLocaleString("es-DO")}
                </strong>
              </p>
            </div>

            {!!loteItems.length && (
              <div className="tableWrap">
                <table className="resultsTable">
                  <thead>
                    <tr>
                      <th>Item</th>
                      <th>Nombre</th>
                      <th>Provincia</th>
                      <th>Precio</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loteItems.map((item) => (
                      <tr key={item.id}>
                        <td>{item.item}</td>
                        <td>{item.item_name}</td>
                        <td>{item.province}</td>
                        <td>
                          RD${" "}
                          {Number(item.item_price).toLocaleString("es-DO")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {!loteItems.length && (
              <p className="status">No hay items registrados para este lote.</p>
            )}
          </>
        )}
      </section>

      <section className="resultListCard">
        <h2>Oferentes seleccionados</h2>
        <div className="rolesGrid">
          <article
            className={`roleCard ${liveState?.step === 2 ? "roleCardActive" : ""}`}
          >
            <h3>Oferente ganador</h3>
            <p>{liveState?.encargado?.name || "Pendiente"}</p>
            <small>ID: {liveState?.encargado?.id || "--"}</small>
            {liveState?.encargado?.rpe && (
              <small>RPE: {liveState.encargado.rpe}</small>
            )}
          </article>
          <article
            className={`roleCard ${liveState?.step === 3 ? "roleCardActive" : ""}`}
          >
            <h3>Primer suplente</h3>
            <p>{liveState?.auxiliar1?.name || "Pendiente"}</p>
            <small>ID: {liveState?.auxiliar1?.id || "--"}</small>
          </article>
          <article
            className={`roleCard ${liveState?.step === 4 ? "roleCardActive" : ""}`}
          >
            <h3>Segundo suplente</h3>
            <p>{liveState?.auxiliar2?.name || "Pendiente"}</p>
            <small>ID: {liveState?.auxiliar2?.id || "--"}</small>
          </article>
        </div>
      </section>

      <footer className="footerText">
        Actualizado: {formatFecha(liveState?.updatedAt)}
      </footer>
    </main>
  );
}

export default App;
