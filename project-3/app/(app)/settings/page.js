"use client";

import { useState } from "react";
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
  const [form, setForm] = useState({ full_name: data.full_name ?? "", tracks: data.tracks ?? [], default_cadence_days: data.default_cadence_days });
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
        <div>
          <Button type="submit" pending={pending}>
            Save settings
          </Button>
        </div>
      </form>
    </>
  );
}
