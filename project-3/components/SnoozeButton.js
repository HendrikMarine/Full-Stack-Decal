"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import { useToast } from "./ui/Toast";
import { SNOOZE_OPTIONS } from "@/lib/followups";
import { formatShort } from "@/lib/dates";

export default function SnoozeButton({ contactId, name, onSnoozed, size = "sm" }) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const toast = useToast();
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  async function snooze(days) {
    setPending(true);
    try {
      const res = await api(`/api/contacts/${contactId}/snooze`, { method: "POST", body: { days } });
      toast(`Snoozed ${name} to ${formatShort(res.next_follow_up_on)}`);
      setOpen(false);
      onSnoozed?.(res.next_follow_up_on);
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setPending(false);
    }
  }

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Snooze follow-up with ${name}`}
        disabled={pending}
        className={`font-mono uppercase tracking-[1.2px] text-[11px] border border-hairline hover:border-ink px-3 cursor-pointer ${size === "sm" ? "h-8" : "h-10"}`}
      >
        Snooze
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full mt-1 z-20 w-36 border border-ink bg-paper">
          {SNOOZE_OPTIONS.map((d) => (
            <button
              key={d}
              role="menuitem"
              onClick={() => snooze(d)}
              className="block w-full text-left px-3 h-9 text-[13px] hover:bg-sunk cursor-pointer"
            >
              {d} days
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
