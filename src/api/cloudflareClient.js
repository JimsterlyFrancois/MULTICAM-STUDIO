import { localApiBaseUrl, localApiHeaders } from "@/lib/localHost";
import { isAndroidApp } from "@/lib/nativeApp";

const deviceId = () => {
  try {
    let id = localStorage.getItem("multicam.device-id");
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem("multicam.device-id", id);
    }
    return id;
  } catch {
    return "";
  }
};

async function request(url, options = {}) {
  const base = localApiBaseUrl();
  const response = await fetch(`${base}${url}`, {
    credentials: base ? "omit" : "include",
    ...options,
    headers: {
      "x-device-id": deviceId(),
      ...(options.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...(base ? await localApiHeaders() : {}),
      ...options.headers,
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || "Erreur réseau.");
    error.status = response.status;
    throw error;
  }
  return data;
}

const localAuthDisabled = () =>
  new Error("Aucun compte n’est nécessaire pour utiliser MULTICAM STUDIO en mode local.");

const auth = {
  me: () => (localApiBaseUrl() || isAndroidApp() ? Promise.resolve(null) : request("/api/auth?action=me")),
  hasToken: () => !localApiBaseUrl() && !isAndroidApp(),
  setToken: () => {},
  register: async () => { if (localApiBaseUrl() || isAndroidApp()) throw localAuthDisabled(); return request("/api/auth?action=register", { method: "POST", body: "{}" }); },
  loginViaEmailPassword: async () => { if (localApiBaseUrl() || isAndroidApp()) throw localAuthDisabled(); return request("/api/auth?action=login", { method: "POST", body: "{}" }); },
  logout: () => (localApiBaseUrl() || isAndroidApp() ? Promise.resolve({ ok: true }) : request("/api/auth?action=logout", { method: "POST", body: "{}" })),
  redirectToLogin: (url) => { location.href = "/login?returnTo=" + encodeURIComponent(url || "/"); },
  resetPasswordRequest: async () => { if (localApiBaseUrl() || isAndroidApp()) throw localAuthDisabled(); return request("/api/auth?action=reset-request", { method: "POST", body: "{}" }); },
  resetPassword: async () => { if (localApiBaseUrl() || isAndroidApp()) throw localAuthDisabled(); return request("/api/auth?action=reset", { method: "POST", body: "{}" }); },
  verifyOtp: async () => { throw new Error("La vérification par code n’est pas activée."); },
  resendOtp: async () => { throw new Error("La vérification par code n’est pas activée."); },
  loginWithProvider: async () => { throw new Error("La connexion Google n’est pas configurée."); },
};

const entities = new Proxy({}, {
  get: (_, entity) => {
    const call = (operation, payload = {}) =>
      request("/api/data", {
        method: "POST",
        body: JSON.stringify({ entity: String(entity), operation, ...payload }),
      });
    return {
      filter: (filter = {}, sort = "-created_date", limit = 100) =>
        sort && typeof sort === "object"
          ? call("filter", { filter, sort: sort.sort, limit: sort.limit })
          : call("filter", { filter, sort, limit }),
      list: (options) => call("filter", { filter: {}, sort: options?.sort, limit: options?.limit }),
      count: (filter) => call("count", { filter }).then((result) => result.count),
      get: (id) => call("get", { id }),
      create: (data) => call("create", { data }),
      update: (id, data) => call("update", { id, data }),
      delete: (id) => call("delete", { id }),
      deleteMany: (filter) => call("deleteMany", { filter }),
      aggregate: (options) =>
        call("aggregate", { field: options.sum?.[0], filter: options.query }).then((result) => ({
          rows: [{ ["sum_" + options.sum[0]]: result.value }],
        })),
    };
  },
});

const integrations = {
  Core: {
    UploadPrivateFile: async () => {
      throw new Error("L’envoi cloud est indisponible hors ligne. La production doit être conservée dans la bibliothèque locale.");
    },
    CreateFileSignedUrl: async ({ file_uri }) => ({
      signed_url: "/api/files?key=" + encodeURIComponent(String(file_uri || "").replace("r2://", "")),
    }),
  },
};

export const cloudflare = { auth, entities, integrations };
