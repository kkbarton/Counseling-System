"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { safeNextPath } from "@/lib/auth/safe-next-path";

type Mode = "login" | "signup" | "forgot";

const DEFAULT_PUBLIC_APP_ORIGIN = "https://counseling-system-inky.vercel.app";

function getPublicAppOrigin() {
  const configuredOrigin = process.env.NEXT_PUBLIC_SITE_URL?.trim();

  if (configuredOrigin) {
    return configuredOrigin.replace(/\/$/, "");
  }

  return DEFAULT_PUBLIC_APP_ORIGIN;
}

export default function LoginForm() {
  const supabase = createClient();

  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    const normalizedEmail = email.trim().toLowerCase();

    if (mode === "forgot") {
      const { error } = await supabase.auth.resetPasswordForEmail(
        normalizedEmail,
        {
          redirectTo: `${getPublicAppOrigin()}/reset-password`,
        }
      );

      if (error) {
        setMessage(error.message);
      } else {
        setMessage(
          "Check your work email for a password reset link. Your username will stay the same."
        );
      }

      setLoading(false);
      return;
    }

    if (mode === "signup") {
      const { error } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
        options: {
          emailRedirectTo: `${getPublicAppOrigin()}/login`,
        },
      });

      if (error) {
        setMessage(error.message);
      } else {
        setMessage("Check your email to confirm your account. After confirming, come back here and log in.");
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });

      if (error) {
        setMessage(error.message);
      } else {
        const next = new URLSearchParams(window.location.search).get("next");
        window.location.href = safeNextPath(next);
      }
    }

    setLoading(false);
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-100 px-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl bg-white p-8 shadow-sm border"
      >
        <h1 className="text-2xl font-semibold text-slate-900">
          ANC Counseling Login
        </h1>

        <p className="mt-2 text-sm text-slate-600">
          {mode === "login"
            ? "Log in with your confirmed account."
            : mode === "signup"
              ? "Create your account using your work email and password."
              : "Enter your work email and we will send a password reset link."}
        </p>

        <label className="mt-6 block text-sm font-medium text-slate-700">
          Email
        </label>

        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="mt-2 w-full rounded-lg border px-3 py-2"
          placeholder="name@anc.edu"
        />

        {mode !== "forgot" && (
          <>
            <label className="mt-4 block text-sm font-medium text-slate-700">
              Password
            </label>

            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-2 w-full rounded-lg border px-3 py-2"
              placeholder="Enter your password"
            />
          </>
        )}

        <button
          type="submit"
          disabled={loading}
          className="mt-6 w-full rounded-lg bg-blue-700 px-4 py-2 text-white font-medium disabled:opacity-60"
        >
          {loading
            ? "Please wait..."
            : mode === "login"
              ? "Log In"
              : mode === "signup"
                ? "Create Account"
                : "Send Reset Link"}
        </button>

        {mode === "login" && (
          <button
            type="button"
            onClick={() => {
              setMode("forgot");
              setPassword("");
              setMessage("");
            }}
            className="mt-4 w-full text-sm text-blue-700"
          >
            Forgot password?
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            setMode(mode === "login" ? "signup" : "login");
            setPassword("");
            setMessage("");
          }}
          className="mt-4 w-full text-sm text-blue-700"
        >
          {mode === "login"
            ? "Need an account? Sign up"
            : "Back to log in"}
        </button>

        {message && <p className="mt-4 text-sm text-slate-700">{message}</p>}
      </form>
    </main>
  );
}
