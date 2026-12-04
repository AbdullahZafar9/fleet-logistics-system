import { notFound } from "next/navigation";
import { ShieldCheck, UserCog, Users, UserX } from "lucide-react";

import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PageHeader, StatCard } from "@/components/shared/page-header";
import { UsersClient } from "./users-client";

export const metadata = { title: "Users & roles" };

export default async function UsersPage() {
  const currentUser = await getCurrentUser();
  if (!currentUser) notFound();
  if (currentUser.role !== "ADMIN") notFound();

  const users = await prisma.user.findMany({
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      isActive: true,
      createdAt: true,
      lastLoginAt: true,
      driverProfile: {
        select: { id: true, licenseNumber: true, status: true },
      },
      _count: { select: { notifications: true } },
    },
  });

  const admins = users.filter((user) => user.role === "ADMIN").length;
  const dispatchers = users.filter((user) => user.role === "DISPATCHER").length;
  const drivers = users.filter((user) => user.role === "DRIVER").length;
  const inactive = users.filter((user) => !user.isActive).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Users & roles"
        description="Control who can access FleetFlow and what each role can do. Role changes take effect immediately."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Admins" value={`${admins}`} hint="Full system access" icon={ShieldCheck} tone="default" />
        <StatCard label="Dispatchers" value={`${dispatchers}`} hint="Fleet and dispatch operations" icon={UserCog} tone="sky" />
        <StatCard label="Drivers" value={`${drivers}`} hint="Trip-scoped mobile access" icon={Users} tone="emerald" />
        <StatCard label="Inactive accounts" value={`${inactive}`} hint="Access revoked" icon={UserX} tone="rose" />
      </div>

      <UsersClient users={users} currentUserId={currentUser.id} />
    </div>
  );
}
