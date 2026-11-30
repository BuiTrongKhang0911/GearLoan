import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api, withQuery } from "./api.js";
export function useApi(path, options = {}) {
  return useQuery({
    queryKey: [path],
    queryFn: ({ signal }) => api(path, { signal }),
    ...options,
  });
}
export function useFilters(path, options) {
  const [params, setParams] = useSearchParams();
  const urlSearch = params.get("q") ?? "";
  const [draft, setDraft] = useState(null);
  const search = draft ?? urlSearch;
  useEffect(() => {
    if (draft === null) return;
    const timer = setTimeout(() => {
      if (draft === urlSearch) {
        setDraft(null);
        return;
      }
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          next.delete("page");
          if (draft.trim()) next.set("q", draft.trim());
          else next.delete("q");
          return next;
        },
        { replace: true },
      );
      setDraft(null);
    }, 300);
    return () => clearTimeout(timer);
  }, [draft, urlSearch, setParams]);
  function set(key, value) {
    setParams((current) => {
      const next = new URLSearchParams(current);
      if (key !== "page") next.delete("page");
      if (value) next.set(key, value);
      else next.delete(key);
      return next;
    });
  }
  function clear() {
    setDraft(null);
    setParams({});
  }
  return {
    params,
    search,
    setSearch: setDraft,
    set,
    clear,
    result: useApi(withQuery(path, Object.fromEntries(params)), options),
  };
}
