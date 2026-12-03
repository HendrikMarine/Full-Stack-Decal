"use client";

import Link from "next/link";
import { use, useState } from "react";
import { useRouter } from "next/navigation";
import { api, useApi } from "@/lib/client";
import { todayLA, formatShort } from "@/lib/dates";
import { INTERACTION_LABEL, STAGE_LABEL } from "@/lib/constants";
import { Card, ErrorState, FollowUpBadge, Pill, Skeleton, TrackPill, Warmth, Button } from "@/components/ui";
import { ConfirmDialog } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";

export default function FirmPage({ params }) {
  const { id } = use(params);
  const router = useRouter();
  const toast = useToast();
  const { data: firm, error, loading, reload } = useApi(`/api/firms/${id}`);
  const [confirm, setConfirm] = useState(false);
  const today = todayLA();

  async function remove() {
    try {
      await api(`/api/firms/${id}`, { method: "DELETE" });
      toast(`Deleted ${firm.name}`);
      router.replace("/firms");
    } catch (e) {
      toast(e.message, "error");
    }
  }

  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (loading && !firm) return <Skeleton rows={8} />;
  if (!firm) return null;

  const names = Object.fromEntries(firm.contacts.map((c) => [c.id, c.full_name]));

  return (
    <>
      <nav aria-label="Breadcrumb" className="mb-6">
        <Link href="/firms" className="eyebrow hover:!text-ink">
          ← Firms
        </Link>
      </nav>
      <header className="flex flex-wrap items-end justify-between gap-4 mb-8 pb-8 border-b border-hairline">
        <div>
          <p className="eyebrow mb-2">{firm.industry || "Firm"}</p>
          <h1 className="text-[46px] font-light leading-[1.05]">{firm.name}</h1>
          {firm.website && (
            <a href={firm.website} target="_blank" rel="noreferrer" className="mt-2 inline-block text-[13px] underline underline-offset-2">
              {firm.website.replace(/^https?:\/\//, "")} ↗
            </a>
          )}
        </div>
        <Button variant="danger" onClick={() => setConfirm(true)}>
          Delete firm
        </Button>
      </header>

      <div className="grid xl:grid-cols-[1.5fr_1fr] gap-6">
        <div className="flex flex-col gap-6">
          <Card title="People you know" overline={`${firm.contacts.length} contacts`} padded={false}>
            {firm.contacts.length === 0 ? (
              <p className="p-5 text-[14px] text-muted">No contacts here yet.</p>
            ) : (
              <ul className="divide-y divide-hairline">
                {firm.contacts.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center gap-4 px-5 py-3">
                    <div className="flex-1 min-w-0">
                      <Link href={`/contacts/${c.id}`} className="font-medium hover:underline">
                        {c.full_name}
                      </Link>
                      {c.title && <p className="text-[12px] text-muted">{c.title}</p>}
                    </div>
                    <TrackPill track={c.track} />
                    <Warmth value={c.warmth} />
                    <FollowUpBadge date={c.next_follow_up_on} today={today} />
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card title="Recent activity" overline="Chats and outreach">
            {firm.activity.length === 0 ? (
              <p className="text-[14px] text-muted">No logged activity yet.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-hairline">
                {firm.activity.map((a) => (
                  <li key={a.id} className="py-2.5 grid grid-cols-[64px_1fr] gap-3">
                    <span className="font-mono text-[11px] pt-[2px]">{formatShort(a.occurred_on)}</span>
                    <span className="text-[14px]">
                      <span className="eyebrow mr-2">{INTERACTION_LABEL[a.type]}</span>
                      {names[a.contact_id]}
                      {a.notes && <span className="text-muted"> · {a.notes.slice(0, 90)}{a.notes.length > 90 ? "…" : ""}</span>}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
        <div className="flex flex-col gap-6">
          <Card title="Applications" overline={`${firm.applications.length} total`}>
            {firm.applications.length === 0 ? (
              <p className="text-[14px] text-muted">
                None yet.{" "}
                <Link href="/applications" className="text-ink underline underline-offset-2">
                  Add one
                </Link>
              </p>
            ) : (
              <ul className="flex flex-col divide-y divide-hairline">
                {firm.applications.map((a) => (
                  <li key={a.id} className="py-2 flex items-center justify-between gap-2">
                    <span className="text-[14px]">
                      {a.role_title} <span className="text-muted">· {a.season}</span>
                    </span>
                    <Pill>{STAGE_LABEL[a.stage]}</Pill>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <FirmNotes key={firm.id} firm={firm} />
        </div>
      </div>

      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        onConfirm={remove}
        title={`Delete ${firm.name}?`}
        confirmLabel="Delete firm"
        body={`${firm.contacts.length} contacts and ${firm.applications.length} applications stay, but will show "No firm". Notes about the firm are deleted. This can't be undone.`}
      />
    </>
  );
}

// Notes autosave on blur.
function FirmNotes({ firm }) {
  const [notes, setNotes] = useState(firm.notes ?? "");
  const [saved, setSaved] = useState(firm.notes ?? "");
  const [saveState, setSaveState] = useState("");

  async function saveNotes() {
    if (notes === saved) return;
    setSaveState("Saving…");
    try {
      await api(`/api/firms/${firm.id}`, { method: "PATCH", body: { notes } });
      setSaved(notes);
      setSaveState("Saved");
    } catch (e) {
      setSaveState(`Not saved: ${e.message}`);
    }
  }

  return (
    <Card title="Notes" overline={saveState || "Saves when you click away"}>
      <label htmlFor="firm-notes" className="sr-only">
        Notes about {firm.name}
      </label>
      <textarea
        id="firm-notes"
        rows={8}
        className="field resize-y"
        value={notes}
        onChange={(e) => {
          setNotes(e.target.value);
          setSaveState("Unsaved changes");
        }}
        onBlur={saveNotes}
        placeholder="Culture, recruiting timeline, what people said about the group…"
      />
    </Card>
  );
}
