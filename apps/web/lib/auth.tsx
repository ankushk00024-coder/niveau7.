"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { data, type Session } from "@/lib/data";
import type { Entitlement, Profile } from "@/lib/types";

type AuthState = {
  status: "loading" | "signed_out" | "signed_in";
  session: Session | null;
  profile: Profile | null;
  entitlement: Entitlement | null;
  refresh: () => Promise<void>;
  setProfile: (p: Profile) => void;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthState["status"]>("loading");
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [entitlement, setEntitlement] = useState<Entitlement | null>(null);

  const refresh = useCallback(async () => {
    const s = await data.getSession();
    setSession(s);
    if (!s) {
      setProfile(null);
      setEntitlement(null);
      setStatus("signed_out");
      return;
    }
    // A saved sign-in stays signed in: only a real "not signed in" answer sends the learner back to sign-in.
    // Network hiccups are retried (0.6 s, 1.5 s, 3 s) instead of asking for Google again.
    for (let attempt = 0; ; attempt++) {
      try {
        const me = await data.getMe();
        setProfile(me.profile);
        setEntitlement(me.entitlement);
        setStatus("signed_in");
        return;
      } catch (e) {
        const unauth = e instanceof Error && /UNAUTHENTICATED|JWT|not signed in/i.test(e.message);
        if (unauth || attempt >= 3) {
          setProfile(null);
          setEntitlement(null);
          setStatus("signed_out");
          return;
        }
        await new Promise((r) => setTimeout(r, [600, 1500, 3000][attempt]));
      }
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const signOut = useCallback(async () => {
    await data.signOut();
    setSession(null);
    setProfile(null);
    setStatus("signed_out");
  }, []);

  return (
    <AuthContext.Provider value={{ status, session, profile, entitlement, refresh, setProfile, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
