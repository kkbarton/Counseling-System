"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function ResetPasswordForm() {
  const supabase = useMemo(() => createClient(), []);

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    async function prepareRecoverySession() {
      const url = new URL(window.location.href);
      const code = url.searchParams.get("code");
      const tokenHash = url.searchParams.get("token_hash");
      const type = url.searchParams.get("type");
      const hashParams = new URLSearchParams(url.hash.replace(/^#/, ""));
      const accessToken = hashParams.get("access_token");
      const refreshToken = hashParams.get("refresh_token");
      const hashError =
        hashParams.get("error_description") || hashParams.get("error");

      if (hashError) {
        setMessage(hashError.replaceAll("+", " "));
        setReady(false);
        return;
      }

      let recoveryError = "";

      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);

        if (error) {
          recoveryError = error.message;
        } else {
          url.searchParams.delete("code");
          window.history.replaceState({}, "", url.toString());
        }
      }

      if (tokenHash && type === "recovery") {
        const { error } = await supabase.auth.verifyOtp({
          type: "recovery",
          token_hash: tokenHash,
        });

        if (error) {
          recoveryError = error.message;
        } else {
          url.searchParams.delete("token_hash");
          url.searchParams.delete("type");
          window.history.replaceState({}, "", url.toString());
        }
      }

      if (accessToken && refreshToken) {
        const { error } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });

        if (error) {
          recoveryError = error.message;
        } else {
          window.history.replaceState(
            {},
            "",
            `${url.pathname}${url.search}`
          );
        }
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        setMessage(
          recoveryError
            ? `This password reset link is invalid or expired: ${recoveryError}`
            : "Open the password reset link from your work email again."
        );
        setReady(false);
        return;
      }

      setMessage("");
      setReady(true);
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if ((event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") && session) {
        setMessage("");
        setReady(true);
      }
    });

    prepareRecoverySession();

    return () => {
      subscription.unsubscribe();
    };
  }, [supabase]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");

    if (password !== confirmPassword) {
      setMessage("Passwords do not match.");
      return;
    }

    setLoading(true);

    const { error } = await supabase.auth.updateUser({
      password,
    });

    if (error) {
      setMessage(error.message);
      setLoading(false);
      return;
    }

    setMessage("Password updated. You can now log in with your work email.");
    setPassword("");
    setConfirmPassword("");
    setLoading(false);

    window.setTimeout(() => {
      window.location.href = "/login";
    }, 1200);
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl border bg-white p-8 shadow-sm"
      >
        <h1 className="text-2xl font-semibold text-slate-900">
          Change Password
        </h1>

        <p className="mt-2 text-sm text-slate-600">
          Enter a new password. Your username will stay your work email.
        </p>

        <label className="mt-6 block text-sm font-medium text-slate-700">
          New Password
        </label>

        <input
          type="password"
          required
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mt-2 w-full rounded-lg border px-3 py-2"
          placeholder="Enter a new password"
        />

        <label className="mt-4 block text-sm font-medium text-slate-700">
          Confirm New Password
        </label>

        <input
          type="password"
          required
          minLength={6}
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          className="mt-2 w-full rounded-lg border px-3 py-2"
          placeholder="Re-enter the new password"
        />

        <button
          type="submit"
          disabled={loading || !ready}
          className="mt-6 w-full rounded-lg bg-blue-700 px-4 py-2 font-medium text-white disabled:opacity-60"
        >
          {loading ? "Saving..." : "Update Password"}
        </button>

        <button
          type="button"
          onClick={() => {
            window.location.href = "/login";
          }}
          className="mt-4 w-full text-sm text-blue-700"
        >
          Back to log in
        </button>

        {message && <p className="mt-4 text-sm text-slate-700">{message}</p>}
      </form>
    </main>
  );
}
