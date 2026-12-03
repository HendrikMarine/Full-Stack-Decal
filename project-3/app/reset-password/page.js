"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Button, Field, Logo } from "@/components/ui";

export default function ResetPasswordPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const recovery = useSyncExternalStore(
    (notify) => { window.addEventListener("hashchange", notify); return () => window.removeEventListener("hashchange", notify); },
    () => window.location.hash.includes("type=recovery"),
    () => false,
  );

  async function submit(event) {
    event.preventDefault(); setLoading(true); setError(""); setMessage("");
    const supabase = createClient();
    const result = recovery
      ? await supabase.auth.updateUser({ password })
      : await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
    if (result.error) setError(result.error.message);
    else setMessage(recovery ? "Password updated. You can now log in." : "If an account exists for that email, a reset link is on its way.");
    setLoading(false);
  }

  return <main className="min-h-screen grid place-items-center px-6"><section className="w-full max-w-[400px]"><div className="mb-10"><Logo /></div><h1 className="text-3xl mb-6">{recovery ? "Choose a new password" : "Reset your password"}</h1><form onSubmit={submit} className="flex flex-col gap-5">
    {!recovery && <Field label="Email" id="email">{(p) => <input {...p} className="field" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>}
    {recovery && <Field label="New password" id="password">{(p) => <input {...p} className="field" type="password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} />}</Field>}
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}{message && <p role="status" className="text-sm">{message}</p>}
    <Button pending={loading}>{recovery ? "Update password" : "Send reset link"}</Button></form><Link href="/login" className="inline-block mt-6 underline text-sm">Back to login</Link></section></main>;
}
