let csrf;
export class ApiError extends Error {
  constructor(status, value) {
    super(value?.message ?? "The request failed. Please try again.");
    this.status = status;
    this.code = value?.code;
    this.details = value?.details ?? [];
  }
}
export async function api(path, { method = "GET", body, signal } = {}) {
  if (method !== "GET" && !csrf) {
    csrf = (await api("/auth/csrf", { signal })).data.csrfToken;
  }
  const response = await fetch("/api/v1" + path, {
    method,
    signal,
    credentials: "same-origin",
    headers: {
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(method !== "GET" ? { "X-CSRF-Token": csrf } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (response.status === 204) {
    if (path === "/auth/logout") csrf = undefined;
    return;
  }
  const value = await response.json().catch(() => null);
  if (!response.ok) {
    if (
      response.status === 401 &&
      path !== "/auth/login" &&
      path !== "/auth/me"
    ) {
      csrf = undefined;
      window.dispatchEvent(new Event("gearloan:expired"));
    }
    if (value?.error?.code === "CSRF_INVALID") csrf = undefined;
    throw new ApiError(response.status, value?.error);
  }
  if (path === "/auth/login") csrf = value.data.csrfToken;
  return value;
}
export const withQuery = (path, params) => {
  const query = new URLSearchParams(
    Object.entries(params).filter(
      ([, value]) => value !== "" && value !== undefined && value !== null,
    ),
  );
  return query.size ? path + "?" + query : path;
};
