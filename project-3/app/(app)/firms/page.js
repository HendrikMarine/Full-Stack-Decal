"use client";

import Link from "next/link";
import { useState } from "react";
import { useApi } from "@/lib/client";
import { EmptyState, ErrorState, PageHeader, Skeleton, Button } from "@/components/ui";

export default function FirmsPage() {
  const { data, error, loading, reload } = useApi("/api/firms");
  const [q, setQ] = useState("");
  const rows = (data ?? []).filter((f) => !q || f.name.toLowerCase().includes(q.toLowerCase()));

  return (
    <>
      <PageHeader overline={data ? `${data.length} firms` : "Firms"} title="Firms">
        <label htmlFor="firm-search" className="sr-only">
          Search firms
        </label>
        <input id="firm-search" className="field !w-[240px]" placeholder="Search firms" value={q} onChange={(e) => setQ(e.target.value)} />
      </PageHeader>
      {error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : loading && !data ? (
        <Skeleton rows={6} />
      ) : !data.length ? (
        <EmptyState title="No firms yet" body="Firms are created automatically when you add a contact or application with a new firm name.">
          <Button href="/contacts?new=1">Add a contact</Button>
        </EmptyState>
      ) : (
        <ul className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {rows.map((f, i) => (
            <li key={f.id}>
              <Link href={`/firms/${f.id}`} className="block border border-hairline hover:border-ink p-5 h-full">
                <div className="flex justify-between items-start">
                  <span className="font-mono text-[10px] text-faint">{String(i + 1).padStart(2, "0")}</span>
                  {f.industry && <span className="eyebrow">{f.industry}</span>}
                </div>
                <p className="mt-3 text-[22px] font-light leading-tight">{f.name}</p>
                <p className="mt-4 flex gap-5 font-mono text-[11px] uppercase tracking-[0.1em] text-muted">
                  <span>
                    <span className="text-ink">{f.contacts_count}</span> contacts
                  </span>
                  <span>
                    <span className="text-ink">{f.applications_count}</span> applications
                  </span>
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
