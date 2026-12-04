/*
  Thin wrapper over the JSON API in server.py. The page must be opened through
  that server (python3 server.py), not straight from the file system.
*/
const api = {
  async request(method, url, body) {
    const res = await fetch(url, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `${method} ${url} failed (${res.status})`);
    return data;
  },
  get: (url) => api.request("GET", url),
  put: (url, body) => api.request("PUT", url, body),
  post: (url, body) => api.request("POST", url, body || {}),
  del: (url) => api.request("DELETE", url),
};
