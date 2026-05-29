import { supabase } from "./supabaseClient.js";

const LIVE_STATE_ROW_ID = "current";

export async function fetchLiveState() {
  const { data, error } = await supabase
    .from("live_state")
    .select("payload")
    .eq("id", LIVE_STATE_ROW_ID)
    .maybeSingle();

  if (error) {
    console.error("fetchLiveState:", error);
    return null;
  }

  return data?.payload ?? null;
}

/** Publica estado en Supabase para sincronizar presentacionSorteo en tiempo real */
export async function publishLiveState(payload) {
  const { error } = await supabase.from("live_state").upsert({
    id: LIVE_STATE_ROW_ID,
    payload,
    updated_at: new Date().toISOString(),
  });

  if (error) {
    console.error("publishLiveState:", error);
  }
}

/** Escucha cambios vía Realtime de Supabase (con polling de respaldo) */
export function subscribeLiveState(onUpdate, intervalMs = 2000) {
  let cancelled = false;
  let lastUpdatedAt = null;

  const notifyIfNew = (data) => {
    if (cancelled || !data) return;
    if (data.updatedAt && data.updatedAt === lastUpdatedAt) return;
    if (data.updatedAt) lastUpdatedAt = data.updatedAt;
    onUpdate(data);
  };

  fetchLiveState().then(notifyIfNew);

  const channel = supabase
    .channel("sorteo-live-state")
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "live_state",
        filter: `id=eq.${LIVE_STATE_ROW_ID}`,
      },
      (event) => {
        notifyIfNew(event.new?.payload);
      }
    )
    .subscribe();

  const intervalId = setInterval(() => {
    fetchLiveState().then(notifyIfNew);
  }, intervalMs);

  return () => {
    cancelled = true;
    clearInterval(intervalId);
    supabase.removeChannel(channel);
  };
}
