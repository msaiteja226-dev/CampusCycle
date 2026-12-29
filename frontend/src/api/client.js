const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");

export function getStoredToken() {
  return localStorage.getItem("campuscycle_token") || "";
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem("campuscycle_token", token);
  } else {
    localStorage.removeItem("campuscycle_token");
  }
}

export async function apiRequest(path, options = {}) {
  const { method = "GET", body, isFormData = false, token = getStoredToken() } = options;

  const headers = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (!isFormData && body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: isFormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
  });

  const contentType = res.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    const json = await res.json();
    if (!res.ok || json.success === false) {
      const err = new Error(json.message || `Request failed (${res.status})`);
      err.status = res.status;
      err.data = json.data;
      throw err;
    }
    return json;
  }

  if (!res.ok) {
    const err = new Error(`Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }

  return res;
}

export async function fetchAuthenticatedBlob(path) {
  const token = getStoredToken();
  const res = await fetch(`${API_BASE}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    throw new Error(`Failed to load resource (${res.status})`);
  }
  return res.blob();
}
