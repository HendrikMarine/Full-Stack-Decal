"use client";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useApi } from "@/lib/client";
import { todayLA, formatShort } from "@/lib/dates";
import { TRACKS, WARMTH } from "@/lib/constants";
import { compareByFollowUp } from "@/lib/followups";
import { Button, EmptyState, ErrorState, FollowUpBadge, PageHeader, Skeleton, TrackPill, Warmth } from "@/components/ui";
import { Modal } from "@/components/ui/Modal";
import ContactForm from "@/components/ContactForm";
import ImportCsv from "@/components/ImportCsv";

const SORTS = {
  followup: { label: "Next follow-up", fn: compareByFollowUp },
  name: { label: "Name", fn: (a, b) => a.full_name.localeCompare(b.full_name) },
  firm: { label: "Firm", fn: (a, b) => (a.firm?.name || "~").localeCompare(b.firm?.name || "~") || a.full_name.localeCompare(b.full_name) },
  last: {
    label: "Last contact",
    fn: (a, b) => (b.last_contact_on || "").localeCompare(a.last_contact_on || "") || a.full_name.localeCompare(b.full_name),
  },
};

function ContactsPage() {
  const router = useRouter();
  const params = useSearchParams();
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const [track, setTrack] = useState(params.get("track") || "");
  const [warmth, setWarmth] = useState("");
  const [due, setDue] = useState(params.get("due") || "");
  const [sort, setSort] = useState({ key: "followup", dir: 1 });
  const [modal, setModal] = useState(params.get("new") ? "add" : null);
  const today = todayLA();

  useEffect(() => {
    const t = setTimeout(() => setDebounced(q), 250);
    return () => clearTimeout(t);
  }, [q]);

  const path = useMemo(() => {
    const sp = new URLSearchParams();
    if (debounced.trim()) sp.set("q", debounced.trim());
    if (track) sp.set("track", track);
    if (warmth) sp.set("warmth", warmth);
    if (due) sp.set("due", due);
    return `/api/contacts?${sp}`;
  }, [debounced, track, warmth, due]);

  const contacts = useApi(path);
  const firms = useApi("/api/firms");
  const rows = useMemo(() => {
    if (!contacts.data) return [];
    const fn = SORTS[sort.key].fn;
    return [...contacts.data].sort((a, b) => fn(a, b) * sort.dir);
  }, [contacts.data, sort]);

  const filtered = q || track || warmth || due;

  function header(key) {
    const active = sort.key === key;
    return (
      <th scope="col" aria-sort={active ? (sort.dir === 1 ? "ascending" : "descending") : "none"} className="text-left font-normal px-4 py-3">
        <button
          onClick={() => setSort((s) => ({ key, dir: s.key === key ? -s.dir : 1 }))}
          className={`eyebrow inline-flex items-center gap-1 cursor-pointer hover:!text-ink ${active ? "!text-ink" : ""}`}
        >
          {SORTS[key].label}
          <span aria-hidden="true">{active ? (sort.dir === 1 ? "↑" : "↓") : ""}</span>
        </button>
      </th>
    );
  }

  function closeModal() {
    setModal(null);
    if (params.get("new")) router.replace("/contacts");
  }

  return (
    <>
      <PageHeader overline={contacts.data ? `${contacts.data.length} ${filtered ? "matching" : "total"}` : "People"} title="Contacts">
        <Button variant="secondary" onClick={() => setModal("import")}>
          Import CSV
        </Button>
        <Button onClick={() => setModal("add")}>Add contact</Button>
      </PageHeader>

      <div className="flex flex-wrap gap-3 mb-5" role="search">
        <label className="sr-only" htmlFor="search">
          Search contacts by name or firm
        </label>
        <input id="search" className="field !w-[280px]" placeholder="Search name or firm" value={q} onChange={(e) => setQ(e.target.value)} />
        <label className="sr-only" htmlFor="f-track">
          Track
        </label>
        <select id="f-track" className="field !w-auto" value={track} onChange={(e) => setTrack(e.target.value)}>
          <option value="">All tracks</option>
          {TRACKS.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="f-warmth">
          Warmth
        </label>
        <select id="f-warmth" className="field !w-auto" value={warmth} onChange={(e) => setWarmth(e.target.value)}>
          <option value="">Any warmth</option>
          {WARMTH.map((w) => (
            <option key={w.value} value={w.value}>
              {w.label}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="f-due">
          Follow-up
        </label>
        <select id="f-due" className="field !w-auto" value={due} onChange={(e) => setDue(e.target.value)}>
          <option value="">Any follow-up</option>
          <option value="overdue">Overdue</option>
          <option value="week">Due this week</option>
          <option value="later">Later</option>
          <option value="none">No chats yet</option>
        </select>
        {filtered && (
          <Button
            variant="ghost"
            onClick={() => {
              setQ("");
              setTrack("");
              setWarmth("");
              setDue("");
            }}
          >
            Clear
          </Button>
        )}
      </div>

      {contacts.error ? (
        <ErrorState message={contacts.error} onRetry={contacts.reload} />
      ) : contacts.loading && !contacts.data ? (
        <Skeleton rows={6} />
      ) : rows.length === 0 ? (
        filtered ? (
          <EmptyState title="No contacts match" body="Try a different search or clear the filters." />
        ) : (
          <EmptyState title="No contacts yet" body="Add the people you're networking with, or import a list you already keep.">
            <Button onClick={() => setModal("add")}>Add your first contact</Button>
            <Button variant="secondary" onClick={() => setModal("import")}>
              Import a CSV
            </Button>
          </EmptyState>
        )
      ) : (
        <div className="overflow-x-auto border border-hairline" aria-busy={contacts.loading}>
          <table className="w-full text-[14px]">
            <thead className="bg-sunk border-b border-hairline">
              <tr>
                {header("name")}
                {header("firm")}
                <th scope="col" className="text-left font-normal px-4 py-3">
                  <span className="eyebrow">Track</span>
                </th>
                <th scope="col" className="text-left font-normal px-4 py-3">
                  <span className="eyebrow">Warmth</span>
                </th>
                {header("last")}
                {header("followup")}
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id} className="border-b border-hairline last:border-0 hover:bg-sunk/60">
                  <td className="px-4 py-3">
                    <Link href={`/contacts/${c.id}`} className="font-medium hover:underline">
                      {c.full_name}
                    </Link>
                    {c.title && <p className="text-[12px] text-muted">{c.title}</p>}
                  </td>
                  <td className="px-4 py-3">{c.firm?.name ?? <span className="text-faint">No firm</span>}</td>
                  <td className="px-4 py-3">
                    <TrackPill track={c.track} />
                  </td>
                  <td className="px-4 py-3">
                    <Warmth value={c.warmth} />
                  </td>
                  <td className="px-4 py-3 font-mono text-[12px] text-muted">{c.last_contact_on ? formatShort(c.last_contact_on) : "·"}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-[12px] w-12">{formatShort(c.next_follow_up_on)}</span>
                      <FollowUpBadge date={c.next_follow_up_on} today={today} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={modal === "add"} onClose={closeModal} title="Add contact" overline="New">
        <ContactForm
          firms={firms.data ?? []}
          onCancel={closeModal}
          onSaved={(c) => {
            closeModal();
            contacts.reload();
            firms.reload();
            router.push(`/contacts/${c.id}`);
          }}
        />
      </Modal>
      <Modal open={modal === "import"} onClose={closeModal} title="Import contacts" overline="CSV" width={680}>
        <ImportCsv
          onCancel={closeModal}
          onDone={() => {
            closeModal();
            contacts.reload();
            firms.reload();
          }}
        />
      </Modal>
    </>
  );
}

export default function Page() {
  return (
    <Suspense>
      <ContactsPage />
    </Suspense>
  );
}
