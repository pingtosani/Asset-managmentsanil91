import { useState, type FormEvent } from "react";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { AlertTriangle, CheckCircle2, Package } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { mustSetPassword } from "@/lib/access.shared";
import { PasswordInput } from "@/components/password-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/auth")({
  ssr: false,
  validateSearch: (search: Record<string, unknown>) => ({
    ...(search["passwordChanged"] === "1" || search["passwordChanged"] === true
      ? { passwordChanged: true as const }
      : {}),
  }),
  beforeLoad: async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) throw redirect({ to: mustSetPassword(user) ? "/set-password" : "/" });
  },
  head: () => ({
    meta: [
      { title: "Sign in — Asset Management System" },
      {
        name: "description",
        content: "Sign in to securely manage assets, tickets, reports and staff.",
      },
      { property: "og:title", content: "Sign in — Asset Management System" },
      { property: "og:description", content: "Secure access to your asset management workspace." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function signInErrorMessage(cause: unknown) {
  const message = cause instanceof Error ? cause.message : "";
  if (/invalid login credentials/i.test(message)) return "Invalid username or password.";
  if (/email not confirmed/i.test(message))
    return "This account is not confirmed. Ask your Super Admin to reset its password.";
  return message || "Couldn't sign in. Check your username and password.";
}

function AuthPage() {
  const navigate = useNavigate();
  const search = Route.useSearch();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const email = `${username.trim().toLowerCase()}@app.local`;
      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
      if (signInError) throw signInError;
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!user) throw new Error("Your session couldn't be started. Please try again.");
      await navigate({ to: mustSetPassword(user) ? "/set-password" : "/", replace: true });
    } catch (cause) {
      setError(signInErrorMessage(cause));
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <span className="mx-auto mb-4 flex size-12 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Package className="size-6" />
          </span>
          <h1 className="text-2xl font-semibold tracking-tight">Asset Management System</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Secure access to your branches, assets and service workflows.
          </p>
        </div>
        <section className="rounded-xl border bg-card p-6 shadow-sm">
          {search.passwordChanged ? (
            <div
              role="status"
              className="mb-4 flex gap-2 rounded-md bg-primary/10 p-3 text-sm font-medium text-primary"
            >
              <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
              Password changed successfully. Please sign in with your new password.
            </div>
          ) : null}
          <form className="space-y-4" onSubmit={submit}>
            <div className="space-y-2">
              <Label htmlFor="username">Username</Label>
              <Input
                id="username"
                autoComplete="username"
                autoCapitalize="none"
                required
                value={username}
                onChange={(event) => setUsername(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <PasswordInput
                id="password"
                value={password}
                onValueChange={setPassword}
                autoComplete="current-password"
              />
            </div>
            {error && (
              <div
                role="alert"
                className="flex gap-2 rounded-md bg-destructive/10 p-3 text-sm text-destructive"
              >
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                {error}
              </div>
            )}
            <Button className="w-full" disabled={busy}>
              {busy ? "Signing in…" : "Sign In"}
            </Button>
          </form>
          <p className="mt-4 text-center text-xs text-muted-foreground">
            Forgot password? Contact your Super Admin for a temporary password.
          </p>
        </section>
      </div>
    </main>
  );
}
