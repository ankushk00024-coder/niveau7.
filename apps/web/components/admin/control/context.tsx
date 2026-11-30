"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { Lock } from "lucide-react";
import { data } from "@/lib/data";
import type { AdminMe, AdminPerm } from "@/lib/admin/types";
import { Card, ErrorBox, Skeleton } from "./ui";

type Ctx = { me: AdminMe | null; error: string | null; reload: () => void; can: (p: AdminPerm) => boolean };
const AdminCtx = createContext<Ctx>({ me: null, error: null, reload: () => {}, can: () => false });

/** Loads the signed-in staff member's role + permissions once (the database re-checks every call anyway). */
export function AdminProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<AdminMe | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(() => {
    data.admin
      .me()
      .then((m) => {
        setMe(m);
        setError(null);
      })
      .catch((e: Error) => setError(e.message));
  }, []);
  useEffect(() => reload(), [reload]);
  const can = useCallback((p: AdminPerm) => !!me?.perms.includes(p), [me]);
  return <AdminCtx.Provider value={{ me, error, reload, can }}>{children}</AdminCtx.Provider>;
}
export const useAdmin = () => useContext(AdminCtx);

/** Renders children only for staff holding `perm`; explains why otherwise. */
export function RequirePerm({ perm, children }: { perm: AdminPerm; children: ReactNode }) {
  const { me, error, reload, can } = useAdmin();
  if (error) return <ErrorBox code={error} onRetry={reload} />;
  if (!me) return <Skeleton className="h-64" />;
  if (!can(perm))
    return (
      <Card className="mx-auto max-w-lg p-8 text-center" data-testid="no-permission">
        <span className="mx-auto grid h-11 w-11 place-items-center rounded-2xl bg-light text-slate-ink">
          <Lock size={20} />
        </span>
        <h1 className="mt-3 text-[17px] font-semibold text-navy">Not available for your role</h1>
        <p className="mt-1 text-[14px] text-slate-ink">This page needs a higher staff role. A super admin can change roles in Administrators.</p>
      </Card>
    );
  return <>{children}</>;
}
