export const LIVE_STATE_KEY = "sorteo_live_state_v1";
const CHANNEL_NAME = "sorteo_live_channel_v1";

const API_BASE =
  typeof import.meta !== "undefined" && import.meta.env?.VITE_API_BASE_URL
    ? import.meta.env.VITE_API_BASE_URL
    : "http://localhost:3000/api";

function parseJson(value) {
  if (!value) return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

/** Guarda estado en localStorage + notifica otras pestañas + API local */
export function publishLiveState(payload) {
  const json = JSON.stringify(payload);
  localStorage.setItem(LIVE_STATE_KEY, json);

  try {
    const channel = new BroadcastChannel(CHANNEL_NAME);
    channel.postMessage(payload);
    channel.close();
  } catch {
    // BroadcastChannel no disponible
  }

  fetch(`${API_BASE}/live-state`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: json,
  }).catch(() => {
    // API opcional en desarrollo
  });
}

export function getLiveState() {
  return parseJson(localStorage.getItem(LIVE_STATE_KEY));
}

export async function fetchLiveStateFromApi() {
  try {
    const response = await fetch(`${API_BASE}/live-state`);
    if (!response.ok) return null;
    const data = await response.json();
    if (data && Object.keys(data).length > 0) {
      localStorage.setItem(LIVE_STATE_KEY, JSON.stringify(data));
      return data;
    }
    return null;
  } catch {
    return null;
  }
}

/** Escucha cambios: storage (otra pestaña mismo origen), BroadcastChannel y polling API */
export function subscribeLiveState(onUpdate, intervalMs = 1000) {
  const notify = (data) => {
    if (data) onUpdate(data);
  };

  const onStorage = (event) => {
    if (event.key === LIVE_STATE_KEY) notify(getLiveState());
  };
  window.addEventListener("storage", onStorage);

  let channel;
  try {
    channel = new BroadcastChannel(CHANNEL_NAME);
    channel.onmessage = (event) => notify(event.data);
  } catch {
    channel = null;
  }

  const poll = async () => {
    const fromApi = await fetchLiveStateFromApi();
    if (fromApi) {
      notify(fromApi);
      return;
    }
    notify(getLiveState());
  };

  poll();
  const intervalId = setInterval(poll, intervalMs);

  return () => {
    window.removeEventListener("storage", onStorage);
    if (channel) channel.close();
    clearInterval(intervalId);
  };
}
