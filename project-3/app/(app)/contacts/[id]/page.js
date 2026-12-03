"use client";

import Link from "next/link";
import { use, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { api, useApi } from "@/lib/client";
import { todayLA, formatShort, formatWithDay, formatRelative } from "@/lib/dates";
import { INTERACTION_LABEL, STAGE_LABEL } from "@/lib/constants";
import { effectiveCadence } from "@/lib/followups";
import { Button, Card, ErrorState, FollowUpBadge, Pill, Skeleton, TrackPill, Warmth, EmptyState } from "@/components/ui";
import { ConfirmDialog, Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import ContactForm from "@/components/ContactForm";
import InteractionForm from "@/components/InteractionForm";
import SnoozeButton from "@/components/SnoozeButton";

export default function ContactPage({ params }) {
  const { id } = use(params);
  const router = useRouter();
  const toast = useToast();
  const { data: c, error, loading, reload } = useApi(`/api/contacts/${id}`);
  const firms = useApi("/api/firms");
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [editEntry, setEditEntry] = useState(null);
  const [deleteEntry, setDeleteEntry] = useState(null);
  const [highlight, setHighlight] = useState(null);
  const today = todayLA();

  // Arriving from "Log chat" (#log): focus the composer.
  useEffect(() => {
    if (c && window.location.hash === "#log") {
      document.getElementById("log")?.scrollIntoView({ block: "center" });
      document.getElementById("new-type")?.focus();
    }
  }, [c]);

  const recentTakeaways = useMemo(() => {
    if (!c) return [];
    return c.interactions.flatMap((i) => i.takeaways.map((t) => ({ t, date: i.occurred_on }))).slice(0, 3);
  }, [c]);

  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (loading && !c) return <Skeleton rows={8} />;
  if (!c) return null;

  const cadence = effectiveCadence(c.cadence_days, c.default_cadence_days);

  async function logInteraction(body) {
    const res = await api(`/api/contacts/${id}/interactions`, { method: "POST", body });
    setHighlight(res.interaction.id);
    toast(`Logged · next follow-up ${formatShort(res.contact.next_follow_up_on)}`);
    await reload();
  }

  async function saveEntry(body) {
    await api(`/api/interactions/${editEntry.id}`, { method: "PATCH", body });
    toast("Entry updated");
    setEditEntry(null);
    await reload();
  }

  async function removeEntry() {
    try {
      await api(`/api/interactions/${deleteEntry.id}`, { method: "DELETE" });
      toast("Entry deleted");
      setDeleteEntry(null);
      await reload();
    } catch (e) {
      toast(e.message, "error");
    }
  }

  async function removeContact() {
    setDeleting(true);
    try {
      await api(`/api/contacts/${id}`, { method: "DELETE" });
      toast(`Deleted ${c.full_name}`);
      router.replace("/contacts");
    } catch (e) {
      toast(e.message, "error");
      setDeleting(false);
    }
  }

  const n = c.interactions.length;

  return (
    <>
      <nav aria-label="Breadcrumb" className="mb-6">
        <Link href="/contacts" className="eyebrow hover:!text-ink">
          ← Contacts
        </Link>
      </nav>

      <header className="flex flex-wrap items-start justify-between gap-6 mb-8 pb-8 border-b border-hairline">
        <div>
          <div className="flex flex-wrap items-center gap-3 mb-3">
            <TrackPill track={c.track} />
            <Warmth value={c.warmth} showLabel />
            <FollowUpBadge date={c.next_follow_up_on} today={today} />
          </div>
          <h1 className="text-[46px] font-light leading-[1.05]">{c.full_name}</h1>
          <p className="mt-2 text-[15px] text-muted">
            {c.title}
            {c.title && c.firm && " · "}
            {c.firm ? (
              <Link href={`/firms/${c.firm.id}`} className="text-ink underline underline-offset-2">
                {c.firm.name}
              </Link>
            ) : (
              !c.title && "No firm"
            )}
          </p>
          <p className="mt-3 flex flex-wrap gap-4 text-[13px]">
            {c.email && (
              <a href={`mailto:${c.email}`} className="underline underline-offset-2">
                {c.email}
              </a>
            )}
            {c.linkedin_url && (
              <a href={c.linkedin_url} target="_blank" rel="noreferrer" className="underline underline-offset-2">
                LinkedIn ↗
              </a>
            )}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setEditing(true)}>
            Edit
          </Button>
          <Button variant="danger" onClick={() => setConfirmDelete(true)}>
            Delete
          </Button>
        </div>
      </header>

      <div className="grid xl:grid-cols-[1.5fr_1fr] gap-6">
        <div className="flex flex-col gap-6">
          <Card title={n ? "Log a chat" : "Log your first chat"} overline="New entry">
            <div id="log" className="scroll-mt-24">
              <InteractionForm idPrefix="new" onSubmit={logInteraction} />
            </div>
          </Card>

          <Card title="Timeline" overline={`${n} ${n === 1 ? "entry" : "entries"}`}>
            {n === 0 ? (
              <EmptyState title="No chats yet" body="Log your first chat above. That starts the follow-up clock." />
            ) : (
              <ol className="flex flex-col">
                {c.interactions.map((i, idx) => (
                  <li
                    key={i.id}
                    className={`relative pl-8 py-3 mb-3 last:mb-0 ${highlight === i.id ? "bg-sunk outline outline-1 outline-hairline" : ""}`}
                  >
                    <span className="absolute left-2 top-[15px] font-mono text-[10px] text-faint" aria-hidden="true">
                      {String(n - idx).padStart(2, "0")}
                    </span>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <Pill>{INTERACTION_LABEL[i.type]}</Pill>
                        <span className="font-mono text-[12px]">{formatWithDay(i.occurred_on)}</span>
                        <span className="text-[12px] text-muted">{formatRelative(i.occurred_on, today)}</span>
                      </div>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="sm" onClick={() => setEditEntry(i)} aria-label={`Edit entry from ${formatShort(i.occurred_on)}`}>
                          Edit
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => setDeleteEntry(i)} aria-label={`Delete entry from ${formatShort(i.occurred_on)}`}>
                          Delete
                        </Button>
                      </div>
                    </div>
                    {i.notes && <p className="mt-2 text-[14px] leading-relaxed whitespace-pre-line">{i.notes}</p>}
                    {i.takeaways.length > 0 && (
                      <ul className="mt-2 flex flex-col gap-1">
                        {i.takeaways.map((t, k) => (
                          <li key={k} className="text-[13px] flex gap-2">
                            <span className="text-faint" aria-hidden="true">–</span>
                            {t}
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          <Card title="Next follow-up" overline={`Every ${cadence} days${c.cadence_days ? "" : " (default)"}`}>
            {c.next_follow_up_on ? (
              <>
                <p className="text-[32px] font-light leading-none">{formatWithDay(c.next_follow_up_on)}</p>
                <p className="mt-2 text-[13px] text-muted">
                  {formatRelative(c.next_follow_up_on, today)} · last contact {formatShort(c.last_contact_on)}
                </p>
                <div className="mt-5 flex flex-wrap gap-2">
                  <Button href="#log" size="sm" onClick={() => document.getElementById("new-type")?.focus()}>
                    Log chat
                  </Button>
                  <SnoozeButton contactId={c.id} name={c.full_name} onSnoozed={reload} />
                  <Button href={`/api/contacts/${c.id}/followup.ics`} variant="secondary" size="sm" download>
                    Add to calendar
                  </Button>
                </div>
              </>
            ) : (
              <p className="text-[14px] text-muted">No follow-up yet. Logging a first chat schedules one {cadence} days later.</p>
            )}
          </Card>

          <Card title="Before your next chat" overline="Prep">
            <dl className="grid grid-cols-[110px_1fr] gap-y-3 text-[14px]">
              <dt className="eyebrow pt-[2px]">How you met</dt>
              <dd>{c.how_met || <span className="text-faint">Not recorded</span>}</dd>
              <dt className="eyebrow pt-[2px]">Warmth</dt>
              <dd>
                <Warmth value={c.warmth} showLabel />
              </dd>
              <dt className="eyebrow pt-[2px]">Firm</dt>
              <dd>{c.firm?.name || <span className="text-faint">No firm</span>}</dd>
              <dt className="eyebrow pt-[2px]">Takeaways</dt>
              <dd>
                {recentTakeaways.length ? (
                  <ul className="flex flex-col gap-1.5">
                    {recentTakeaways.map((r, k) => (
                      <li key={k} className="text-[13px]">
                        {r.t} <span className="font-mono text-[11px] text-faint">{formatShort(r.date)}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <span className="text-faint">None yet</span>
                )}
              </dd>
            </dl>
          </Card>

          <Card title={c.firm ? `Applications at ${c.firm.name}` : "Applications"} overline="Pipeline">
            {c.applications.length === 0 && c.referrals.length === 0 ? (
              <p className="text-[14px] text-muted">
                No applications linked yet.{" "}
                <Link href="/applications" className="text-ink underline underline-offset-2">
                  Add one
                </Link>
              </p>
            ) : (
              <ul className="flex flex-col divide-y divide-hairline">
                {c.applications.map((a) => (
                  <li key={a.id} className="py-2 flex items-center justify-between gap-3">
                    <span className="text-[14px]">
                      {a.role_title} <span className="text-muted">· {a.season}</span>
                    </span>
                    <Pill>{STAGE_LABEL[a.stage]}</Pill>
                  </li>
                ))}
                {c.referrals
                  .filter((r) => !c.applications.some((a) => a.id === r.id))
                  .map((r) => (
                    <li key={r.id} className="py-2 flex items-center justify-between gap-3">
                      <span className="text-[14px]">
                        Referral for {r.role_title} <span className="text-muted">· {r.firm?.name}</span>
                      </span>
                      <Pill>{STAGE_LABEL[r.stage]}</Pill>
                    </li>
                  ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      <Modal open={editing} onClose={() => setEditing(false)} title="Edit contact" overline={c.full_name}>
        <ContactForm
          contact={c}
          firms={firms.data ?? []}
          onCancel={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            reload();
          }}
        />
      </Modal>

      <Modal open={!!editEntry} onClose={() => setEditEntry(null)} title="Edit entry" overline={editEntry ? formatShort(editEntry.occurred_on) : ""}>
        {editEntry && (
          <InteractionForm idPrefix="edit" initial={editEntry} onSubmit={saveEntry} onCancel={() => setEditEntry(null)} submitLabel="Save entry" />
        )}
      </Modal>

      <ConfirmDialog
        open={!!deleteEntry}
        onClose={() => setDeleteEntry(null)}
        onConfirm={removeEntry}
        title="Delete this entry?"
        body={
          <>
            The {deleteEntry && INTERACTION_LABEL[deleteEntry.type].toLowerCase()} from {deleteEntry && formatShort(deleteEntry.occurred_on)} will be removed. The last-contact
            and next follow-up dates are recalculated from the remaining history.
          </>
        }
      />

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={removeContact}
        pending={deleting}
        title={`Delete ${c.full_name}?`}
        confirmLabel="Delete contact"
        body={
          <>
            This permanently deletes {c.full_name}
            {n > 0 && (
              <>
                {" "}
                and their{" "}
                <strong className="text-ink">
                  {n} logged {n === 1 ? "interaction" : "interactions"}
                </strong>
              </>
            )}
            .{c.referrals.length > 0 && ` ${c.referrals.length} application${c.referrals.length === 1 ? "" : "s"} will keep their row but lose this referral.`} This can&apos;t be undone.
          </>
        }
      />
    </>
  );
}
