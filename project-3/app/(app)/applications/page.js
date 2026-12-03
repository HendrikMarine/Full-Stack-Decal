"use client";

import { useMemo, useState } from "react";
import { api, useApi } from "@/lib/client";
import { SEASONS, STAGE_META, STAGE_LABEL } from "@/lib/constants";
import { todayLA, formatShort, daysBetween } from "@/lib/dates";
import { DEFAULT_SEASON } from "@/lib/stats";
import { Button, EmptyState, ErrorState, PageHeader, Skeleton } from "@/components/ui";
import { ConfirmDialog, Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import ApplicationForm from "@/components/ApplicationForm";

function DeadlineLabel({ date, stage, today }) {
  if (!date) return null;
  const n = daysBetween(today, date);
  const closed = stage === "offer" || stage === "rejected";
  const soon = !closed && n >= 0 && n <= 7;
  const past = !closed && n < 0 && stage === "wishlist";
  return (
    <span className={`font-mono text-[11px] ${past ? "text-overdue" : soon ? "text-ink" : "text-muted"}`}>
      {past ? "Missed " : "Due "}
      {formatShort(date)}
      {soon && ` · ${n === 0 ? "today" : `${n}d`}`}
    </span>
  );
}

export default function ApplicationsPage() {
  const [season, setSeason] = useState(DEFAULT_SEASON);
  const apps = useApi(`/api/applications?season=${encodeURIComponent(season)}`);
  const contacts = useApi("/api/contacts");
  const firms = useApi("/api/firms");
  const [modal, setModal] = useState(null); // "add" | application
  const [confirm, setConfirm] = useState(null);
  const [dragOver, setDragOver] = useState(null);
  const toast = useToast();
  const today = todayLA();

  const columns = useMemo(() => {
    const cols = Object.fromEntries(STAGE_META.map((s) => [s.value, []]));
    for (const a of apps.data ?? []) cols[a.stage].push(a);
    return cols;
  }, [apps.data]);

  async function move(app, stage) {
    if (app.stage === stage) return;
    const previous = app.stage;
    // Optimistic: move now, roll back if the save fails.
    apps.setData((list) => list.map((a) => (a.id === app.id ? { ...a, stage } : a)));
    try {
      await api(`/api/applications/${app.id}`, { method: "PATCH", body: { stage } });
      toast(`${app.firm?.name ?? app.role_title} moved to ${STAGE_LABEL[stage]}`);
    } catch (e) {
      apps.setData((list) => list.map((a) => (a.id === app.id ? { ...a, stage: previous } : a)));
      toast(`Couldn't move it: ${e.message}`, "error");
    }
  }

  async function remove() {
    try {
      await api(`/api/applications/${confirm.id}`, { method: "DELETE" });
      toast("Application deleted");
      setConfirm(null);
      setModal(null);
      apps.reload();
    } catch (e) {
      toast(e.message, "error");
    }
  }

  const total = apps.data?.length ?? 0;

  return (
    <>
      <PageHeader overline={`${total} applications`} title="Applications">
        <label className="sr-only" htmlFor="season">
          Season
        </label>
        <select id="season" className="field !w-auto" value={season} onChange={(e) => setSeason(e.target.value)}>
          {SEASONS.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <Button onClick={() => setModal("add")}>Add application</Button>
      </PageHeader>

      {apps.error ? (
        <ErrorState message={apps.error} onRetry={apps.reload} />
      ) : apps.loading && !apps.data ? (
        <Skeleton rows={5} />
      ) : total === 0 ? (
        <EmptyState title={`No applications for ${season}`} body="Track every role from wishlist to offer, and link the contact who referred you.">
          <Button onClick={() => setModal("add")}>Add your first application</Button>
        </EmptyState>
      ) : (
        <div className="grid grid-flow-col auto-cols-[minmax(190px,1fr)] gap-4 overflow-x-auto pb-4">
          {STAGE_META.map((stage, idx) => (
            <section
              key={stage.value}
              aria-label={`${stage.label} column`}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(stage.value);
              }}
              onDragLeave={() => setDragOver((d) => (d === stage.value ? null : d))}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(null);
                const app = apps.data.find((a) => a.id === e.dataTransfer.getData("text/plain"));
                if (app) move(app, stage.value);
              }}
              className={`flex flex-col border ${dragOver === stage.value ? "border-ink bg-sunk" : "border-hairline bg-sunk/50"} min-h-[420px]`}
            >
              <header className="flex items-center justify-between px-4 h-12 border-b border-hairline bg-paper">
                <span className="flex items-center gap-2">
                  <span className="font-mono text-[10px] text-faint">{String(idx + 1).padStart(2, "0")}</span>
                  <span className="eyebrow !text-ink">{stage.label}</span>
                </span>
                <span className="font-mono text-[12px] text-muted">{columns[stage.value].length}</span>
              </header>
              <ul className="flex flex-col gap-2 p-2">
                {columns[stage.value].map((a) => (
                  <li
                    key={a.id}
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData("text/plain", a.id)}
                    className={`bg-paper border border-hairline hover:border-ink p-3 cursor-grab active:cursor-grabbing ${a.stage === "rejected" ? "opacity-60" : ""}`}
                  >
                    <button onClick={() => setModal(a)} className="text-left w-full cursor-pointer" aria-label={`Edit ${a.role_title} at ${a.firm?.name ?? "no firm"}`}>
                      <p className="text-[15px] font-medium leading-tight">{a.firm?.name ?? "No firm"}</p>
                      <p className="text-[13px] text-muted mt-0.5">{a.role_title}</p>
                    </button>
                    <div className="mt-2 flex flex-col gap-1">
                      <DeadlineLabel date={a.deadline} stage={a.stage} today={today} />
                      {a.referral && (
                        <span className="text-[12px] text-muted">
                          Referred by {a.referral.full_name}
                          {a.referral.firm?.name && a.referral.firm.name !== a.firm?.name ? ` (${a.referral.firm.name})` : ""}
                        </span>
                      )}
                    </div>
                    <label className="sr-only" htmlFor={`stage-${a.id}`}>
                      Stage for {a.role_title} at {a.firm?.name}
                    </label>
                    <select
                      id={`stage-${a.id}`}
                      value={a.stage}
                      onChange={(e) => move(a, e.target.value)}
                      className="mt-3 w-full border border-hairline bg-paper px-2 h-8 font-mono text-[11px] uppercase tracking-[0.1em] cursor-pointer"
                    >
                      {STAGE_META.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </li>
                ))}
                {columns[stage.value].length === 0 && <li className="text-center text-[12px] text-faint py-6">Drop here</li>}
              </ul>
            </section>
          ))}
        </div>
      )}

      <Modal
        open={!!modal}
        onClose={() => setModal(null)}
        title={modal === "add" ? "Add application" : "Edit application"}
        overline={modal && modal !== "add" ? modal.firm?.name : season}
        width={620}
      >
        {modal && (
          <ApplicationForm
            key={modal === "add" ? "add" : modal.id}
            application={modal === "add" ? null : modal}
            defaultSeason={season}
            contacts={contacts.data ?? []}
            firms={firms.data ?? []}
            onCancel={() => setModal(null)}
            onDelete={modal !== "add" ? () => setConfirm(modal) : undefined}
            onSaved={(saved) => {
              setModal(null);
              if (saved.season !== season) setSeason(saved.season);
              else apps.reload();
              firms.reload();
            }}
          />
        )}
      </Modal>
      <ConfirmDialog
        open={!!confirm}
        onClose={() => setConfirm(null)}
        onConfirm={remove}
        title="Delete this application?"
        body={confirm ? `${confirm.role_title} at ${confirm.firm?.name ?? "no firm"} will be removed from your board. This can't be undone.` : ""}
      />
    </>
  );
}
