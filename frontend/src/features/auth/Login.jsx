import { useMutation } from "@tanstack/react-query";
import { ArrowRight, Eye, EyeOff, LockKeyhole } from "lucide-react";
import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Brand } from "../../app/layout.jsx";
import { useAuth } from "../../app/providers.jsx";
import { Button, ErrorNote, Field } from "../../components/ui.jsx";
import { api } from "../../lib/api.js";
export function Login() {
  const { setUser } = useAuth();
  const { state } = useLocation();
  const navigate = useNavigate();
  const [show, setShow] = useState(false);
  const mutation = useMutation({
    mutationFn: (body) => api("/auth/login", { method: "POST", body }),
    onSuccess: ({ data }) => {
      setUser(data.user);
      navigate(state?.from ?? "/", { replace: true });
    },
  });
  return (
    <main className="login-page">
      <div className="login-card">
        <Brand />
        <div className="login-heading">
          <h1>Sign in</h1>
          <p>Access your club’s equipment and loans.</p>
        </div>
        <form
          className="form"
          onSubmit={(event) => {
            event.preventDefault();
            mutation.mutate(
              Object.fromEntries(new FormData(event.currentTarget)),
            );
          }}
        >
          <Field label="Email address">
            <input
              type="email"
              name="email"
              autoComplete="username"
              placeholder="you@example.com"
              required
              maxLength={254}
            />
          </Field>
          <Field label="Password">
            <span className="password-control">
              <input
                type={show ? "text" : "password"}
                name="password"
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                aria-label={show ? "Hide password" : "Show password"}
                onClick={() => setShow(!show)}
              >
                {show ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </span>
          </Field>
          <ErrorNote error={mutation.error} />
          <Button
            tone="primary"
            type="submit"
            icon={ArrowRight}
            disabled={mutation.isPending}
          >
            {mutation.isPending ? "Signing in…" : "Sign in"}
          </Button>
        </form>
        <p className="login-foot">
          <LockKeyhole size={14} /> Accounts are issued by your club
          administrator.
        </p>
      </div>
    </main>
  );
}
