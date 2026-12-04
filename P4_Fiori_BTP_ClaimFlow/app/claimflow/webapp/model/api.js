// All HTTP calls to the CAP OData V4 service live here (one place to read for the request/response flow).
sap.ui.define([], function () {
  "use strict";
  const root = "/odata/v4/claims";
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  let csrf = null;

  function claimPath(id) {
    if (!uuid.test(id || "")) { const e = new Error("Invalid claim ID."); e.status = 404; throw e; }
    return "/Claims(" + id + ")";
  }
  async function token() {
    // On BTP the application router requires an X-CSRF-Token for writes. Locally CAP does not send one.
    if (csrf) return csrf;
    const r = await fetch(root + "/$metadata", { headers: { "X-CSRF-Token": "Fetch" }, credentials: "same-origin" });
    csrf = r.headers.get("X-CSRF-Token");
    return csrf;
  }
  async function request(path, method = "GET", data, retried) {
    const headers = { Accept: "application/json" };
    const options = { method, headers, credentials: "same-origin" };
    if (data !== undefined) { headers["Content-Type"] = "application/json"; options.body = JSON.stringify(data); }
    if (method !== "GET") { const t = await token(); if (t) headers["X-CSRF-Token"] = t; }
    const response = await fetch(root + path, options);
    if (response.status === 403 && method !== "GET" && !retried && response.headers.get("X-CSRF-Token") === "Required") {
      csrf = null; return request(path, method, data, true); // token expired: fetch a new one once
    }
    const raw = response.status === 204 ? "" : await response.text();
    let body; try { body = raw ? JSON.parse(raw) : undefined; } catch (_) { body = undefined; }
    if (!response.ok) {
      const e = new Error(body?.error?.message || "Request failed (HTTP " + response.status + ").");
      e.status = response.status; throw e;
    }
    return body;
  }
  return {
    me: () => request("/me()"),
    listClaims: async () => (await request("/Claims?$expand=items&$orderby=createdAt%20desc&$top=200")).value,
    getClaim: id => request(claimPath(id) + "?$expand=items"),
    createClaim: data => request("/Claims", "POST", data),
    updateClaim: (id, data) => request(claimPath(id), "PATCH", data),
    deleteClaim: id => request(claimPath(id), "DELETE"),
    submitClaim: id => request("/submitClaim", "POST", { ID: id }),
    decideClaim: (id, decision, reason) => request("/decideClaim", "POST", { ID: id, decision, reason })
  };
});
