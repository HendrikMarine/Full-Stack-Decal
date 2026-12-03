"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useApi } from "@/lib/client";
import { todayLA, formatShort, formatWithDay, addDays } from "@/lib/dates";
import { STAGE_META } from "@/lib/constants";
import { Button, Card, EmptyState, ErrorState, FollowUpBadge, PageHeader, Skeleton, StatTile, Tabs, TrackPill } from "@/components/ui";
import SnoozeButton from "@/components/SnoozeButton";

function pct(n) {
  return `${Math.round(n * 100)}%`;
}

export default function Dashboard() {
  const stats = useApi("/api/stats");
  const followups = useApi("/api/followups");
  const [tab, setTab] = useState("overdue");
  const today = todayLA();

  const reload = () => {
    stats.reload();
    followups.reload();
  };

  const s = stats.data;
  const f = followups.data;
  const list = f ? f[tab] : [];

  const comingUp = useMemo(() => {
    if (!f || !s) return [];
    const horizon = addDays(today, 14);
    const items = [
      ...[...f.week, ...f.later]
        .filter((c) => c.next_follow_up_on <= horizon)
        .map((c) => ({ key: `c${c.id}`, date: c.next_follow_up_on, kind: "Follow up", title: c.full_name, sub: c.firm?.name, href: `/contacts/${c.id}` })),
      ...s.upcomingDeadlines.map((a) => ({ key: `a${a.id}`, date: a.deadline, kind: "Deadline", title: a.role_title, sub: a.firm, href: "/applications" })),
    ];
    return items.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)).slice(0, 8);
  }, [f, s, today]);

  const maxStage = s ? Math.max(1, ...Object.values(s.pipeline)) : 1;
  const chatDelta = s ? s.chatsThisMonth - s.chatsLastMonth : 0;

  return (
    <>
      <PageHeader overline={formatWithDay(today)} title="Dashboard">
        <Button href="/contacts?new=1" variant="secondary">
          Add contact
        </Button>
      </PageHeader>

      {(stats.error || followups.error) && <ErrorState message={stats.error || followups.error} onRetry={reload} />}

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
        <StatTile index="01" label="Overdue" value={s?.overdue ?? 0} tone="overdue" loading={stats.loading && !s} sub="Follow-ups past their date" />
        <StatTile index="02" label="Due this week" value={s?.dueThisWeek ?? 0} loading={stats.loading && !s} sub="Through Sunday" />
        <StatTile
          index="03"
          label="Coffee chats this month"
          value={s?.chatsThisMonth ?? 0}
          loading={stats.loading && !s}
          sub={s ? `${chatDelta >= 0 ? "+" : ""}${chatDelta} vs last month (${s.chatsLastMonth})` : " "}
        />
        <StatTile
          index="04"
          label="Active applications"
          value={s?.activeApplications ?? 0}
          loading={stats.loading && !s}
          sub={s ? `${s.interviewing} interviewing · ${s.season}` : " "}
        />
      </div>

      <div className="grid xl:grid-cols-[1.6fr_1fr] gap-6">
        <Card title="Follow-ups" overline="Who needs attention" padded={false}>
          <div className="px-5 pt-2">
            <Tabs
              label="Follow-up range"
              value={tab}
              onChange={setTab}
              tabs={[
                { value: "overdue", label: "Overdue", count: f?.overdue.length },
                { value: "week", label: "This week", count: f?.week.length },
                { value: "later", label: "Later", count: f?.later.length },
              ]}
            />
          </div>
          <div className="p-5">
            {followups.loading && !f ? (
              <Skeleton rows={4} />
            ) : list.length === 0 ? (
              <EmptyState
                title={tab === "overdue" ? "Nothing overdue" : tab === "week" ? "Nothing due this week" : "Nothing scheduled later"}
                body={f?.none.length ? "Contacts without a logged chat don't have a follow-up date yet." : "Log a chat on a contact to schedule a follow-up."}
              >
                <Button href="/contacts" variant="secondary" size="sm">
                  Open contacts
                </Button>
              </EmptyState>
            ) : (
              <ul className="divide-y divide-hairline border-y border-hairline">
                {list.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                    <div className="min-w-0 flex-1">
                      <Link href={`/contacts/${c.id}`} className="font-medium hover:underline">
                        {c.full_name}
                      </Link>
                      <p className="text-[13px] text-muted truncate">{[c.title, c.firm?.name].filter(Boolean).join(" · ") || "No firm"}</p>
                    </div>
                    <TrackPill track={c.track} />
                    <span className="font-mono text-[11px] text-muted w-14">{formatShort(c.next_follow_up_on)}</span>
                    <FollowUpBadge date={c.next_follow_up_on} today={today} />
                    <div className="flex gap-2">
                      <Button href={`/contacts/${c.id}#log`} size="sm" aria-label={`Log chat with ${c.full_name}`}>
                        Log chat
                      </Button>
                      <SnoozeButton contactId={c.id} name={c.full_name} onSnoozed={reload} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {f?.none.length > 0 && (
              <p className="mt-4 text-[13px] text-muted">
                <span className="eyebrow mr-2">Not started</span>
                {f.none.length} {f.none.length === 1 ? "contact has" : "contacts have"} no chats yet:{" "}
                {f.none.slice(0, 4).map((c, i) => (
                  <span key={c.id}>
                    {i > 0 && ", "}
                    <Link href={`/contacts/${c.id}`} className="text-ink underline underline-offset-2">
                      {c.full_name}
                    </Link>
                  </span>
                ))}
                {f.none.length > 4 && ` and ${f.none.length - 4} more`}.
              </p>
            )}
          </div>
        </Card>

        <div className="flex flex-col gap-6">
          <Card title="Pipeline" overline={s?.season ?? "Applications"} action={<Button href="/applications" variant="ghost" size="sm">Board</Button>}>
            {s ? (
              <ul className="flex flex-col gap-3">
                {STAGE_META.map((st) => (
                  <li key={st.value} className="grid grid-cols-[84px_1fr_28px] items-center gap-3">
                    <span className="eyebrow">{st.label}</span>
                    <span className="h-[10px] bg-sunk block" aria-hidden="true">
                      <span
                        className={`block h-full ${st.value === "rejected" ? "bg-faint" : "bg-ink"}`}
                        style={{ width: `${(s.pipeline[st.value] / maxStage) * 100}%` }}
                      />
                    </span>
                    <span className="font-mono text-[13px] text-right tabular-nums">{s.pipeline[st.value]}</span>
                  </li>
                ))}
                <li className="pt-3 mt-1 border-t border-hairline flex justify-between text-[13px]">
                  <span className="text-muted">Outreach to coffee chat</span>
                  <span className="font-mono">{pct(s.outreachToChat)}</span>
                </li>
              </ul>
            ) : (
              <Skeleton rows={5} />
            )}
          </Card>

          <Card title="Coming up" overline="Next 14 days">
            {!f || !s ? (
              <Skeleton rows={3} />
            ) : comingUp.length === 0 ? (
              <p className="text-[14px] text-muted">No follow-ups or deadlines in the next two weeks.</p>
            ) : (
              <ul className="flex flex-col">
                {comingUp.map((item) => (
                  <li key={item.key} className="grid grid-cols-[64px_1fr] gap-3 py-2 border-b border-hairline last:border-0">
                    <span className="font-mono text-[11px] uppercase tracking-[0.08em] pt-[3px]">{formatShort(item.date)}</span>
                    <Link href={item.href} className="min-w-0 hover:underline">
                      <span className="eyebrow mr-2">{item.kind}</span>
                      <span className="text-[14px]">{item.title}</span>
                      {item.sub && <span className="text-[13px] text-muted"> · {item.sub}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
