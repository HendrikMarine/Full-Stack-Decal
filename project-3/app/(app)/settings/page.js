"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, useApi } from "@/lib/client";
import { TRACKS } from "@/lib/constants";
import { Button, Card, ErrorState, Field, PageHeader, Skeleton } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";

export default function SettingsPage() {
  const { data, error, loading, reload } = useApi("/api/profile");
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (loading || !data) return <Skeleton rows={4} />;
  return <SettingsForm data={data} />;
}

function SettingsForm({ data }) {
  const [form, setForm] = useState({ full_name: data.full_name ?? "", tracks: data.tracks ?? [], default_cadence_days: data.default_cadence_days, reminder_email_enabled: data.reminder_email_enabled ?? true, reminder_frequency: data.reminder_frequency ?? "daily", timezone: data.timezone ?? "America/Los_Angeles" });
  const [errors, setErrors] = useState({});
  const [pending, setPending] = useState(false);
  const toast = useToast();

  function toggle(track) {
    setForm((f) => ({ ...f, tracks: f.tracks.includes(track) ? f.tracks.filter((t) => t !== track) : [...f.tracks, track] }));
  }

  async function submit(e) {
    e.preventDefault();
    setPending(true);
    setErrors({});
    try {
      await api("/api/profile", { method: "PATCH", body: { ...form, default_cadence_days: Number(form.default_cadence_days) } });
      toast("Settings saved");
    } catch (err) {
      setErrors(err.fields ?? {});
      toast(err.message, "error");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <PageHeader overline={data.email} title="Settings" />
      <form onSubmit={submit} noValidate className="max-w-[640px] flex flex-col gap-6">
        <Card title="Profile" overline="01">
          <Field label="Name" id="s-name" error={errors.full_name}>
            {(p) => <input {...p} className="field" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />}
          </Field>
        </Card>
        <Card title="Recruiting tracks" overline="02">
          <fieldset>
            <legend className="text-[14px] text-muted mb-3">Which tracks are you recruiting for?</legend>
            <div className="flex flex-wrap gap-2">
              {TRACKS.map((t) => {
                const on = form.tracks.includes(t.value);
                return (
                  <label
                    key={t.value}
                    className={`cursor-pointer border px-3 h-9 inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] ${
                      on ? "bg-ink text-paper border-ink" : "border-ink"
                    }`}
                  >
                    <input type="checkbox" className="sr-only" checked={on} onChange={() => toggle(t.value)} />
                    {t.label}
                  </label>
                );
              })}
            </div>
          </fieldset>
        </Card>
        <Card title="Follow-up cadence" overline="03">
          <Field
            label="Default days between follow-ups"
            id="s-cadence"
            error={errors.default_cadence_days}
            hint="Used for contacts without their own cadence. Existing follow-up dates update the next time you log a chat."
          >
            {(p) => (
              <input
                {...p}
                type="number"
                min="1"
                max="365"
                className="field !w-32"
                value={form.default_cadence_days}
                onChange={(e) => setForm({ ...form, default_cadence_days: e.target.value })}
              />
            )}
          </Field>
        </Card>
        <Card title="Reminders" overline="04">
          <label className="flex items-center gap-3 text-sm"><input type="checkbox" checked={form.reminder_email_enabled} onChange={(e) => setForm({ ...form, reminder_email_enabled: e.target.checked })} />Email me when follow-ups are due</label>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field label="Digest frequency" id="s-frequency">{(p) => <select {...p} className="field" value={form.reminder_frequency} onChange={(e) => setForm({ ...form, reminder_frequency: e.target.value })}><option value="daily">Daily</option><option value="weekly">Weekly</option></select>}</Field>
            <Field label="Time zone" id="s-timezone" hint="Digest dates use your local calendar day.">{(p) => <input {...p} className="field" value={form.timezone} placeholder="America/Los_Angeles" onChange={(e) => setForm({ ...form, timezone: e.target.value })} />}</Field>
          </div>
        </Card>
        <div>
          <Button type="submit" pending={pending}>
            Save settings
          </Button>
        </div>
      </form>
      <AccountActions email={data.email} />
    </>
  );
}

function AccountActions({ email }) {
  const router = useRouter();
  const [newEmail, setNewEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const toast = useToast();
  async function changeEmail(e) {
    e.preventDefault(); setBusy(true); setMessage("");
    try {
      const { createClient } = await import("@/lib/supabase/client");
      const { error } = await createClient().auth.updateUser({ email: newEmail });
      if (error) throw error;
      setMessage("Check your new email address to confirm the change."); setNewEmail("");
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }
  async function changePassword(e) {
    e.preventDefault(); setBusy(true); setMessage("");
    try {
      const { createClient } = await import("@/lib/supabase/client");
      const { error } = await createClient().auth.updateUser({ password: e.currentTarget.password.value });
      if (error) throw error;
      e.currentTarget.reset(); setMessage("Password updated.");
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }
  async function deleteAccount() {
    if (window.prompt('This permanently deletes your account and CRM data. Type DELETE to continue.') !== "DELETE") return;
    setBusy(true);
    try {
      await api("/api/account", { method: "DELETE", body: { confirm: "DELETE" } });
      const { createClient } = await import("@/lib/supabase/client");
      await createClient().auth.signOut();
      router.replace("/login"); router.refresh();
    }
    catch (error) { toast(error.message, "error"); setBusy(false); }
  }
  return <section className="mt-10 max-w-[640px]"><h2 className="eyebrow mb-4">Account</h2><Card title="Account access">
    <p className="text-sm text-muted">Signed in as {email}</p>
    <div className="mt-5 grid gap-6 sm:grid-cols-2"><form onSubmit={changeEmail} className="flex flex-col gap-3"><Field label="Change email" id="account-email">{(p) => <input {...p} className="field" type="email" required value={newEmail} onChange={(e) => setNewEmail(e.target.value)} />}</Field><Button variant="secondary" pending={busy}>Update email</Button></form><form onSubmit={changePassword} className="flex flex-col gap-3"><Field label="New password" id="account-password">{(p) => <input {...p} name="password" className="field" type="password" minLength={8} required />}</Field><Button variant="secondary" pending={busy}>Update password</Button></form></div>
    {message && <p role="status" className="mt-4 text-sm">{message}</p>}
    <div className="mt-6 flex flex-wrap items-center gap-4 border-t border-hairline pt-5"><a className="text-sm underline" href="/api/account/export">Download my data as CSV</a><button disabled={busy} onClick={deleteAccount} className="text-sm text-red-700 underline disabled:opacity-50">Delete account</button></div>
  </Card></section>;
}
