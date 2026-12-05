import { redirect } from "next/navigation";
import { Truck, ShieldCheck, MapPinned, Fuel, Wrench, ArrowUpRight } from "lucide-react";

import { getCurrentUser, getSession } from "@/lib/auth";
import { LoginForm } from "./login-form";

export const metadata = {
  title: "Sign in",
};

const HIGHLIGHTS = [
  { icon: MapPinned, label: "Live trip tracking", value: "GPS positions on a live map" },
  { icon: Fuel, label: "Fuel intelligence", value: "Cost per litre, per km, per vehicle" },
  { icon: Wrench, label: "Maintenance alerts", value: "Never miss a service window" },
  { icon: ShieldCheck, label: "Role-based access", value: "Admin, dispatcher and driver scopes" },
];

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";

  const session = await getSession();
  if (session) {
    const user = await getCurrentUser();
    if (user) redirect(safeNext);
    redirect("/api/auth/logout");
  }

  return (
    <main className="grid min-h-screen bg-slate-950 lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden overflow-hidden border-r border-white/5 lg:flex lg:flex-col lg:justify-between">
        <div
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 20%, rgba(245,158,11,0.22), transparent 45%), radial-gradient(circle at 80% 70%, rgba(14,165,233,0.16), transparent 40%)",
          }}
        />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              "linear-gradient(rgba(255,255,255,0.6) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.6) 1px, transparent 1px)",
            backgroundSize: "42px 42px",
          }}
        />

        <div className="relative z-10 p-12">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/20">
              <Truck className="h-6 w-6" />
            </span>
            <div>
              <p className="text-xl font-semibold tracking-tight text-white">
                FleetFlow
              </p>
              <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-amber-400/90">
                Logistics control room
              </p>
            </div>
          </div>

          <div className="mt-20 max-w-lg">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium text-slate-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Built for Pakistan&apos;s road freight
            </p>
            <h1 className="mt-6 text-4xl font-semibold leading-[1.15] tracking-tight text-white">
              Every vehicle, driver and delivery —
              <span className="text-amber-400"> one clear picture.</span>
            </h1>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-400">
              Dispatch trips, watch them move in real time, and keep fuel and
              maintenance costs under control from a single operations desk.
            </p>
          </div>

          <div className="mt-12 grid max-w-lg grid-cols-2 gap-3">
            {HIGHLIGHTS.map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-sm"
              >
                <item.icon className="h-4 w-4 text-amber-400" />
                <p className="mt-3 text-xs font-semibold text-white">{item.label}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{item.value}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between border-t border-white/5 px-12 py-6 text-[11px] text-slate-500">
          <span>© {new Date().getFullYear()} FleetFlow. Devloria internship project.</span>
          <span className="inline-flex items-center gap-1 text-slate-400">
            Karachi · Lahore · Islamabad <ArrowUpRight className="h-3 w-3" />
          </span>
        </div>
      </section>

      <section className="flex items-center justify-center bg-slate-50 px-5 py-12 sm:px-10">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="grid h-10 w-10 place-items-center rounded-lg bg-slate-900 text-amber-400">
              <Truck className="h-5 w-5" />
            </span>
            <div>
              <p className="text-lg font-semibold tracking-tight">FleetFlow</p>
              <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-slate-500">
                Logistics control room
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-200/50 sm:p-8">
            <div className="mb-6">
              <h2 className="text-2xl font-semibold tracking-tight text-slate-950">
                Welcome back
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Sign in to your operations workspace.
              </p>
            </div>

            <LoginForm next={safeNext} />
          </div>

          <p className="mt-6 text-center text-xs text-slate-500">
            FleetFlow v1.0 · Session secured with httpOnly JWT cookies
          </p>
        </div>
      </section>
    </main>
  );
}
