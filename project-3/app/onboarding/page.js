"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { TRACKS } from "@/lib/constants";
import { api, useApi } from "@/lib/client";
import { Button, Card, ErrorState, Field, PageHeader, Skeleton } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";

export default function OnboardingPage() {
  const { data, error, loading, reload } = useApi("/api/profile");
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (loading || !data) return <Skeleton rows={4} />;
  return <OnboardingForm profile={data} />;
}

function OnboardingForm({ profile }) {
  const router = useRouter();
  const toast = useToast();
  const [tracks, setTracks] = useState(profile.tracks ?? []);
  const [cadence, setCadence] = useState(profile.default_cadence_days ?? 14);
  const [pending, setPending] = useState(false);
  async function finish(nextPath = "/dashboard") {
    setPending(true);
    try { await api("/api/profile", { method: "PATCH", body: { tracks, default_cadence_days: Number(cadence), onboarding_completed: true } }); router.replace(nextPath); router.refresh(); }
    catch (error) { toast(error.message, "error"); }
    finally { setPending(false); }
  }
  return <main className="min-h-screen bg-paper px-6 py-12"><div className="mx-auto max-w-2xl"><PageHeader overline="FIRST RUN" title="Set up your recruiting workspace" description="Choose your tracks and follow-up rhythm. You can change these any time in Settings."/><form onSubmit={(e) => { e.preventDefault(); finish(); }} className="flex flex-col gap-6"><Card title="Your recruiting tracks"><div className="flex flex-wrap gap-2">{TRACKS.map((track) => { const checked = tracks.includes(track.value); return <label key={track.value} className={`cursor-pointer border px-3 py-2 font-mono text-xs uppercase ${checked ? "bg-ink text-paper border-ink" : "border-ink"}`}><input className="sr-only" type="checkbox" checked={checked} onChange={() => setTracks((old) => checked ? old.filter((t) => t !== track.value) : [...old, track.value])}/>{track.label}</label>; })}</div></Card><Card title="Follow-up cadence"><Field label="Default days between follow-ups" id="cadence">{(p) => <input {...p} className="field !w-32" type="number" min="1" max="365" value={cadence} onChange={(e) => setCadence(e.target.value)}/>}</Field></Card><div className="flex flex-wrap items-center gap-5"><Button pending={pending}>Finish setup</Button><button type="button" disabled={pending} className="text-sm underline disabled:opacity-50" onClick={() => finish("/contacts")}>Save setup and import CSV</button></div></form></div></main>;
}
