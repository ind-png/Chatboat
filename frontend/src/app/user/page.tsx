"use client";

import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, ShieldAlert, Lock, Shield, Zap, Calendar } from "lucide-react";
import BrandLogo from "@/components/BrandLogo";
import ChangePasswordDialog from "@/components/ChangePasswordDialog";
import FloatingChat from "@/components/FloatingChat";
import UserSupportDesk from "./components/UserSupportDesk";
import {
  clearAuthSession,
  getAuthSessionValue,
  setAuthSessionValue,
} from "@/lib/auth-session";

export default function UserPortalPage() {
  const router = useRouter();
  const [userName, setUserName] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [isAuthorized, setIsAuthorized] = useState<boolean | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    const verifyUserSession = async () => {
      const token = getAuthSessionValue("access_token");
      if (!token) {
        if (active) {
          setIsAuthorized(true);
          setIsLoggedIn(false);
        }
        return;
      }

      try {
        const response = await fetch("/api/users/me", {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
          signal: AbortSignal.timeout(5000),
        });
        const user = await response.json();
        if (!response.ok) {
          clearAuthSession();
          if (response.status >= 500) {
            if (active) {
              setIsLoggedIn(false);
              setIsAuthorized(true);
            }
            return;
          }
          if (active) setIsAuthorized(false);
          router.replace("/login");
          return;
        }

        if (active) {
          const verifiedEmail = user.email || "";
          const verifiedName = user.full_name || verifiedEmail.split("@")[0];
          setAuthSessionValue("userEmail", verifiedEmail);
          setAuthSessionValue("userName", verifiedName);
          setUserEmail(verifiedEmail);
          setUserName(verifiedName);
          setIsLoggedIn(true);
          setIsAuthorized(true);
        }
      } catch {
        clearAuthSession();
        if (active) {
          setIsLoggedIn(false);
          setIsAuthorized(true);
        }
      }
    };

    void verifyUserSession();

    const handleMouseMove = (e: MouseEvent) => setMousePos({ x: e.clientX, y: e.clientY });
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowProfileMenu(false);
      }
    };

    window.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      active = false;
      window.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [router]);

  const handleSignOut = () => {
    clearAuthSession();
    router.push("/login");
  };

  const currentDate = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  if (isAuthorized !== true) {
    return (
      <div className="company-background-page min-h-screen bg-sky-50 text-slate-900 flex items-center justify-center font-sans">
        <div className="text-cyan-400 text-sm font-bold animate-pulse flex items-center gap-2">
          <Zap className="w-5 h-5 text-cyan-300 animate-bounce" />
          Loading User Portal...
        </div>
      </div>
    );
  }

  const displayName = userName || userEmail.split("@")[0] || "User";
  const avatarLetter = displayName.charAt(0).toUpperCase();

  return (
    <div className="company-background-page min-h-screen bg-sky-50 text-slate-900 font-sans relative overflow-x-clip flex flex-col justify-between">
      {/* Dynamic Ambient Background Glow */}
      <div
        className="pointer-events-none fixed inset-0 z-0 transition-opacity duration-500"
        style={{
          background: `radial-gradient(900px circle at ${mousePos.x}px ${mousePos.y}px, rgba(6, 182, 212, 0.18), rgba(59, 130, 246, 0.08), transparent 80%)`,
        }}
      />

      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-blue-200 bg-white">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-white border-2 border-blue-500 rounded-2xl flex items-center justify-center shadow-sm">
              <ShieldCheck className="w-5 h-5 text-slate-900" />
            </div>
            
            {/* IND SPHINX + USER PORTAL */}
            <div className="flex items-center gap-2">
              <span className="text-sm font-black tracking-widest text-slate-900 uppercase">
                IND SPHINX
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-white border border-blue-500 text-sm font-black tracking-widest text-slate-900 uppercase shadow-sm">
                USER PORTAL
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <BrandLogo />

            {/* Profile Menu Dropdown */}
            <div className="relative" ref={menuRef}>
              {isLoggedIn ? (
                <button
                  onClick={() => setShowProfileMenu(!showProfileMenu)}
                  className="w-10 h-10 rounded-2xl flex items-center justify-center border-2 border-blue-500 bg-white font-black text-slate-900 shadow-sm transition-all hover:bg-blue-50 hover:scale-105 active:scale-95"
                >
                  {avatarLetter}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => router.push("/login")}
                  className="rounded-xl border border-cyan-300 bg-slate-950/70 px-4 py-2.5 text-xs font-extrabold text-cyan-200 shadow-sm transition-colors hover:bg-slate-900"
                >
                  Need Login
                </button>
              )}

              {isLoggedIn && showProfileMenu && (
                <div className="absolute right-0 z-50 mt-3 w-64 rounded-2xl border-2 border-blue-500 bg-white p-4 shadow-[0_10px_35px_rgba(0,0,0,0.25)]">
                  <div className="mb-3 border-b border-blue-200 pb-3">
                    <div className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                      LOGGED IN USER
                    </div>
                    <div className="mt-1 truncate text-sm font-extrabold capitalize text-slate-900">
                      {displayName}
                    </div>
                    <div className="mt-0.5 truncate text-xs font-bold text-blue-700">
                      {userEmail || "user@indsphinx.com"}
                    </div>
                  </div>
                  <button
                    onClick={() => { setShowChangePassword(true); setShowProfileMenu(false); }}
                    className="mb-2 w-full rounded-xl border border-blue-300 py-2 text-xs font-black text-slate-900 transition-all hover:bg-blue-50"
                  >
                    Change Password
                  </button>
                  <button
                    onClick={handleSignOut}
                    className="w-full rounded-xl border border-rose-300 bg-rose-50 py-2 text-xs font-black text-rose-700 transition-all hover:bg-rose-100 active:scale-95"
                  >
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Workspace */}
      <main className="relative z-10 mx-auto w-full max-w-[1480px] px-4 py-6 sm:px-6 sm:py-8">
        <div className="mx-auto w-full">
          {isLoggedIn ? (
            <UserSupportDesk userName={displayName} userEmail={userEmail} />
          ) : (
            <div className="mx-auto max-w-xl rounded-2xl border border-cyan-300/40 bg-slate-950/70 p-5 text-center text-sm font-semibold text-slate-200 shadow-lg">
              Saarthi Chatbot is ready to use. Sign in when you need to raise or track an IT support ticket.
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-20 border-t border-slate-800/80 bg-slate-950/60 py-4 text-center">
        <p className="text-[11px] text-slate-400 font-bold">
          © {new Date().getFullYear()} Ind Sphinx Precision Ltd. All security protocols enforced.
        </p>
      </footer>

      {/* Floating AI Support */}
      <FloatingChat
        role="user"
        title="Ind Sphinx IT Assistant"
        showProfileStatus
        isAuthenticated={isLoggedIn}
      />
      {showChangePassword && (
        <ChangePasswordDialog onClose={() => setShowChangePassword(false)} />
      )}
    </div>
  );
}