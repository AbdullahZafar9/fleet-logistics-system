"use client";

import { useState } from "react";
import { Eye, EyeOff, Loader2, LogIn, ShieldCheck, Truck } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const DEMO_ACCOUNTS = [
  { label: "Admin", email: "admin@fleetflow.pk", password: "Admin@123" },
  { label: "Dispatcher", email: "dispatcher@fleetflow.pk", password: "Dispatcher@123" },
  { label: "Driver", email: "driver1@fleetflow.pk", password: "Driver@123" },
];

export function LoginForm({ next }: { next: string }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const payload = (await response.json()) as {
        error?: string;
        data?: { name: string; role: string };
      };

      if (!response.ok) {
        setError(payload.error ?? "Unable to sign in. Please try again.");
        return;
      }

      toast.success(`Welcome back, ${payload.data?.name?.split(" ")[0] ?? "there"}!`, {
        description: "Opening your workspace…",
      });
      // A full navigation guarantees the new httpOnly session cookie is sent
      // before the protected layout renders.
      window.location.assign(next);
    } catch {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(account: (typeof DEMO_ACCOUNTS)[number]) {
    setEmail(account.email);
    setPassword(account.password);
    setError(null);
  }

  return (
    <div className="space-y-5">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="email">Work email</Label>
          <Input
            id="email"
            type="email"
            name="email"
            autoComplete="email"
            placeholder="you@fleetflow.pk"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              name="password"
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="pr-10"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 transition-colors hover:text-slate-600"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {error ? (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-700">
            {error}
          </div>
        ) : null}

        <Button type="submit" size="lg" className="w-full" disabled={loading}>
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Signing in…
            </>
          ) : (
            <>
              <LogIn className="h-4 w-4" /> Sign in
            </>
          )}
        </Button>
      </form>

      <div className="relative">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t border-slate-200" />
        </div>
        <div className="relative flex justify-center">
          <span className="bg-white px-3 text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Demo accounts
          </span>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {DEMO_ACCOUNTS.map((account) => (
          <button
            key={account.label}
            type="button"
            onClick={() => fillDemo(account)}
            className="group rounded-lg border border-slate-200 bg-slate-50 px-2 py-2.5 text-center transition-colors hover:border-amber-300 hover:bg-amber-50"
          >
            <ShieldCheck className="mx-auto h-4 w-4 text-slate-400 transition-colors group-hover:text-amber-600" />
            <span className="mt-1.5 block text-[11px] font-semibold text-slate-700">
              {account.label}
            </span>
            <span className="mt-0.5 block truncate text-[9px] text-slate-400">
              tap to autofill
            </span>
          </button>
        ))}
      </div>

      <div className="flex items-start gap-2.5 rounded-lg bg-slate-50 px-3 py-2.5 text-[11px] leading-relaxed text-slate-500">
        <Truck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
        <p>
          Demo data is seeded for a Karachi-based logistics company. Use the role
          buttons above to explore each permission level.
        </p>
      </div>
    </div>
  );
}
