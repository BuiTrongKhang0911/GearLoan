import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  QueryClient,
  QueryClientProvider,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { CheckCircle2, AlertCircle } from "lucide-react";
import { api } from "../lib/api.js";
const Auth = createContext(null);
const Toast = createContext(null);
export const useAuth = () => useContext(Auth);
const useToast = () => useContext(Toast);
const client = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: false, refetchOnWindowFocus: true },
  },
});
export function Providers({ children }) {
  return (
    <QueryClientProvider client={client}>
      <Session>{children}</Session>
    </QueryClientProvider>
  );
}
function Session({ children }) {
  const cache = useQueryClient();
  const [session, setSession] = useState({
    loading: true,
    user: null,
    error: null,
  });
  const [attempt, refresh] = useState(0);
  const [notice, setNotice] = useState(null);
  const timer = useRef();
  useEffect(() => {
    const controller = new AbortController();
    api("/auth/me", { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted)
          setSession({ loading: false, user: data, error: null });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setSession({
            loading: false,
            user: null,
            error: error.status === 401 ? null : error,
          });
      });
    return () => controller.abort();
  }, [attempt]);
  const setUser = useCallback(
    (user) => {
      cache.clear();
      setSession({ user, loading: false, error: null });
    },
    [cache],
  );
  useEffect(() => {
    const expired = () => setUser(null);
    window.addEventListener("gearloan:expired", expired);
    return () => {
      window.removeEventListener("gearloan:expired", expired);
      clearTimeout(timer.current);
    };
  }, [setUser]);
  const notify = useCallback((text, error = false) => {
    clearTimeout(timer.current);
    setNotice({ text, error });
    timer.current = setTimeout(() => setNotice(null), 4500);
  }, []);
  const retry = () => {
    setSession({ user: null, loading: true, error: null });
    refresh((value) => value + 1);
  };
  return (
    <Auth.Provider value={{ ...session, setUser, retry }}>
      <Toast.Provider value={notify}>
        {children}
        <div className="toast-region" role="status">
          {notice && (
            <div className={"toast " + (notice.error ? "toast-error" : "")}>
              {notice.error ? (
                <AlertCircle size={18} />
              ) : (
                <CheckCircle2 size={18} />
              )}{" "}
              {notice.text}
            </div>
          )}
        </div>
      </Toast.Provider>
    </Auth.Provider>
  );
}
export function useWrite(path, { method = "POST", message } = {}) {
  const cache = useQueryClient();
  const notify = useToast();
  return useMutation({
    mutationFn: (body) => api(path, { method, body }),
    onSuccess: () => {
      void cache.invalidateQueries();
      if (message) notify(message);
    },
    onError: (error) => {
      if (error.status === 409) {
        void cache.invalidateQueries();
        notify(error.message, true);
      }
    },
  });
}
