"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button, Field, Logo } from "@/components/ui";
import Link from "next/link";

// Label tag "0 1 2 ... 23" with 3 circled ("Line 3")
function LineTag() {
  return (
    <div className="inline-flex flex-wrap items-center gap-x-[6px] gap-y-1 border border-ink bg-paper px-3 py-2 font-mono text-[10px] text-ink" aria-hidden="true">
      {Array.from({ length: 24 }).map((_, n) => (
        <span key={n} className={n === 3 ? "round inline-flex size-[18px] items-center justify-center border border-ink" : ""}>
          {n}
        </span>
      ))}
    </div>
  );
}

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(params.get("error") ? "Sign-in didn't complete. Please try again." : "");
  const [pending, setPending] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  function validate() {
    const e = {};
    if (mode === "signup" && !form.name.trim()) e.name = "Name is required";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = "Enter a valid email";
    if (form.password.length < 6) e.password = "Use at least 6 characters";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function submit(e) {
    e.preventDefault();
    setMessage("");
    if (!validate()) return;
    setPending(true);
    const supabase = createClient();
    try {
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email: form.email, password: form.password });
        if (error) throw error;
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: form.email,
          password: form.password,
          options: { data: { full_name: form.name.trim() }, emailRedirectTo: `${window.location.origin}/auth/callback` },
        });
        if (error) throw error;
        if (!data.session) {
          setMessage("Check your email to confirm your account, then log in.");
          setMode("login");
          return;
        }
      }
      router.replace("/dashboard");
      router.refresh();
    } catch (err) {
      setMessage(err.message === "Invalid login credentials" ? "That email and password don't match." : err.message);
    } finally {
      setPending(false);
    }
  }

  async function google() {
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) setMessage(error.message);
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      <section className="hidden lg:flex flex-col justify-between bg-sunk border-r border-hairline p-12">
        <Logo />
        <div>
          <p className="eyebrow mb-4">Recruiting CRM</p>
          <h1 className="text-[46px] font-light leading-[1.05] max-w-[440px]">Know who needs attention. Log what happened. Trust the next step.</h1>
          <p className="mt-5 text-[15px] text-muted max-w-[420px]">Contacts, coffee chats, follow-ups and applications for PE, consulting, IB and data science recruiting, in one place.</p>
        </div>
        <LineTag />
      </section>

      <section className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-[400px]">
          <div className="lg:hidden mb-10">
            <Logo />
          </div>
          <div role="tablist" aria-label="Account" className="flex border-b border-hairline mb-8">
            {[
              ["login", "Log in"],
              ["signup", "Sign up"],
            ].map(([value, label]) => (
              <button
                key={value}
                role="tab"
                aria-selected={mode === value}
                onClick={() => {
                  setMode(value);
                  setErrors({});
                  setMessage("");
                }}
                className={`-mb-px flex-1 h-11 font-mono text-[12px] uppercase tracking-[0.14em] border-b-2 cursor-pointer ${
                  mode === value ? "border-ink text-ink" : "border-transparent text-muted"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <form onSubmit={submit} noValidate className="flex flex-col gap-5">
            {mode === "signup" && (
              <Field label="Full name" id="name" error={errors.name}>
                {(p) => <input {...p} className="field" autoComplete="name" value={form.name} onChange={set("name")} />}
              </Field>
            )}
            <Field label="Email" id="email" error={errors.email}>
              {(p) => <input {...p} type="email" className="field" autoComplete="email" value={form.email} onChange={set("email")} />}
            </Field>
            <Field label="Password" id="password" error={errors.password}>
              {(p) => (
                <input
                  {...p}
                  type="password"
                  className="field"
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  value={form.password}
                  onChange={set("password")}
                />
              )}
            </Field>
            {message && (
              <p role="alert" className="text-[13px] border border-hairline bg-sunk px-3 py-2">
                {message}
              </p>
            )}
            <Button type="submit" pending={pending} className="w-full">
              {mode === "login" ? "Log in" : "Create account"}
            </Button>
          </form>

          {mode === "login" && <Link href="/reset-password" className="mt-4 inline-block text-sm underline">Forgot password?</Link>}

          <div className="my-6 flex items-center gap-3">
            <span className="h-px flex-1 bg-hairline" />
            <span className="eyebrow">or</span>
            <span className="h-px flex-1 bg-hairline" />
          </div>
          <Button variant="secondary" className="w-full" onClick={google}>
            Continue with Google
          </Button>
        </div>
      </section>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
