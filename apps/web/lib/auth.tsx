"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Session } from "@/lib/data/source";
import { loadData } from "@/lib/data/lazy";
import { hasAuthReturn, hasStoredSession } from "@/lib/auth-hint";
import { routeForPath } from "@/lib/routes";
import type { Entitlement, Profile } from "@/lib/types";

type AuthState = {
  status: "loading" | "signed_out" | "signed_in";
  session: Session | null;
  profile: Profile | null;
  entitlement: Entitlement | null;
  /** true while a saved sign-in can't be confirmed because the network didn't answer (we keep retrying, never sign out) */
  reconnecting: boolean;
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
  const [reconnecting, setReconnecting] = useState(false);
  const retry = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tries = useRef(0);
  const self = useRef<() => Promise<void>>(async () => {});

  const refresh = useCallback(async () => {
    if (retry.current) clearTimeout(retry.current);
    let s: Session | null;
    // public pages (landing, pricing, guides, /fr…) with no saved sign-in on this device: signed out, and the ~450 KB data
    // layer never loads. The app itself always asks the data layer (it may restore a sign-in from the backup cookie).
    if (typeof window !== "undefined" && routeForPath(window.location.pathname) && !hasStoredSession() && !hasAuthReturn()) {
      setSession(null);
      setProfile(null);
      setEntitlement(null);
      setStatus("signed_out");
      return;
    }
    try {
      s = await (await loadData()).getSession();
    } catch (e) {
      if (e instanceof Error && e.message === "AUTH_NETWORK") {
        // a saved sign-in exists but the network is down: keep it, show "Reconnecting…", try again
        setReconnecting(true);
        const wait = [2000, 4000, 8000, 15000][Math.min(tries.current++, 3)];
        retry.current = setTimeout(() => void self.current(), wait);
        return;
      }
      throw e;
    }
    tries.current = 0;
    setReconnecting(false);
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
        const me = await (await loadData()).getMe();
        setProfile(me.profile);
        setEntitlement(me.entitlement);
        setStatus("signed_in");
        return;
      } catch (e) {
        const unauth = e instanceof Error && /UNAUTHENTICATED|JWT|not signed in/i.test(e.message);
        if (unauth) {
          setProfile(null);
          setEntitlement(null);
          setStatus("signed_out");
          return;
        }
        if (attempt >= 3) {
          // still signed in, the network just isn't answering: never send a signed-in learner back to Google
          setReconnecting(true);
          retry.current = setTimeout(() => void self.current(), 8000);
          return;
        }
        await new Promise((r) => setTimeout(r, [600, 1500, 3000][attempt]));
      }
    }
  }, []);

  self.current = refresh;

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // phone back online / tab back in front: retry at once instead of waiting
  useEffect(() => {
    if (!reconnecting) return;
    const again = () => {
      if (document.visibilityState === "visible") void self.current();
    };
    window.addEventListener("online", again);
    document.addEventListener("visibilitychange", again);
    return () => {
      window.removeEventListener("online", again);
      document.removeEventListener("visibilitychange", again);
    };
  }, [reconnecting]);

  const signOut = useCallback(async () => {
    try {
      sessionStorage.removeItem("p7.push.synced"); // the next account to sign in re-registers this device for itself
    } catch {}
    await (await loadData()).signOut();
    setSession(null);
    setProfile(null);
    setStatus("signed_out");
  }, []);

  return (
    <AuthContext.Provider value={{ status, session, profile, entitlement, reconnecting, refresh, setProfile, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
