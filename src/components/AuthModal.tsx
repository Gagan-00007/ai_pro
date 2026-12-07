"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Loader2, LogIn, UserPlus, X } from "lucide-react";
import { useChatStore } from "@/store/chatStore";
import { getSupabaseClient } from "@/lib/supabase";

export function AuthModal() {
  const open = useChatStore((s) => s.authModalOpen);
  const setOpen = useChatStore((s) => s.setAuthModalOpen);

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = getSupabaseClient();
    if (!supabase) {
      setError("Supabase is not configured in .env.local.");
      return;
    }

    setLoading(true);
    setError(null);
    setInfo(null);

    try {
      if (mode === "signin") {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInErr) throw signInErr;
        setOpen(false);
        setPassword("");
      } else {
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });
        if (signUpErr) throw signUpErr;
        if (data.session) {
          setOpen(false);
          setPassword("");
        } else {
          setInfo(
            "Account created! Check your email inbox to confirm your address, then sign in."
          );
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
        >
          <motion.div
            initial={{ scale: 0.98, opacity: 0, y: 6 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.98, opacity: 0, y: 6 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-sm border border-[var(--border-strong)] shadow-[0_12px_36px_rgba(0,0,0,0.35)] bg-[var(--bg-primary)] text-[var(--text-primary)] overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)] film-leak">
              <div>
                <h2 className="text-lg font-normal tracking-tight text-[var(--text-primary)]">
                  {mode === "signin" ? "Sign In" : "Create Account"}
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Sync your conversations securely to Supabase.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close login modal"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-sm border border-[var(--border-subtle)] bg-[#E8B4B8] text-[#4E342E] hover:border-[var(--border-strong)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Mode Switcher */}
            <div className="flex gap-2 px-5 py-3 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
              <button
                type="button"
                onClick={() => {
                  setMode("signin");
                  setError(null);
                  setInfo(null);
                }}
                className={`flex-1 py-1.5 text-xs uppercase tracking-wider rounded-sm border transition-colors duration-200 cursor-pointer ${
                  mode === "signin"
                    ? "border-[#4A7B7C] bg-[#4A7B7C] text-white"
                    : "border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--text-primary)] hover:border-[var(--border-strong)]"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("signup");
                  setError(null);
                  setInfo(null);
                }}
                className={`flex-1 py-1.5 text-xs uppercase tracking-wider rounded-sm border transition-colors duration-200 cursor-pointer ${
                  mode === "signup"
                    ? "border-[#4A7B7C] bg-[#4A7B7C] text-white"
                    : "border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--text-primary)] hover:border-[var(--border-strong)]"
                }`}
              >
                Sign Up
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div>
                <label className="block text-xs uppercase tracking-wider mb-1.5 text-[var(--text-secondary)]">
                  Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3 py-2.5 rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-elevated)] font-mono text-xs text-[var(--text-primary)] focus:outline-none focus:border-[#4A7B7C]"
                />
              </div>

              <div>
                <label className="block text-xs uppercase tracking-wider mb-1.5 text-[var(--text-secondary)]">
                  Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full px-3 py-2.5 rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-elevated)] font-mono text-xs text-[var(--text-primary)] focus:outline-none focus:border-[#4A7B7C]"
                />
              </div>

              {error && (
                <div className="p-3 rounded-sm border border-[#8B4513] bg-[#E8B4B8] text-[#4E342E] text-xs">
                  {error}
                </div>
              )}

              {info && (
                <div className="p-3 rounded-sm border border-[#4A7B7C] bg-[#D4A574] text-[#4E342E] text-xs">
                  {info}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-sm film-button text-xs uppercase tracking-wider flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : mode === "signin" ? (
                  <LogIn className="w-4 h-4" />
                ) : (
                  <UserPlus className="w-4 h-4" />
                )}
                <span>
                  {mode === "signin" ? "Sign In" : "Create Account"}
                </span>
              </button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
