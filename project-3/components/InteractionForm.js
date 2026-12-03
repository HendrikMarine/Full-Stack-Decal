"use client";

import { useState } from "react";
import { INTERACTION_TYPES } from "@/lib/constants";
import { todayLA } from "@/lib/dates";
import { Button, Field } from "./ui";

// Log or edit an interaction. Takeaways are a short list of one-line items.
export default function InteractionForm({ initial, onSubmit, onCancel, submitLabel = "Log it", idPrefix = "i", autoFocus = false }) {
  const [form, setForm] = useState({
    type: initial?.type ?? "coffee_chat",
    occurred_on: initial?.occurred_on ?? todayLA(),
    notes: initial?.notes ?? "",
    takeaways: initial?.takeaways?.length ? initial.takeaways : [""],
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [pending, setPending] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  function setTakeaway(i, v) {
    setForm((f) => ({ ...f, takeaways: f.takeaways.map((t, j) => (j === i ? v : t)) }));
  }

  async function submit(e) {
    e.preventDefault();
    if (pending) return;
    const errs = {};
    if (!form.occurred_on) errs.occurred_on = "Pick a date";
    else if (form.occurred_on > todayLA()) errs.occurred_on = "That date is in the future";
    setErrors(errs);
    setFormError("");
    if (Object.keys(errs).length) return;
    setPending(true);
    try {
      await onSubmit({ ...form, takeaways: form.takeaways.map((t) => t.trim()).filter(Boolean) });
      if (!initial) setForm({ type: "coffee_chat", occurred_on: todayLA(), notes: "", takeaways: [""] });
    } catch (err) {
      setErrors(err.fields ?? {});
      setFormError(err.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-4">
        <Field label="Type" id={`${idPrefix}-type`} error={errors.type}>
          {(p) => (
            <select {...p} className="field" value={form.type} onChange={set("type")} autoFocus={autoFocus}>
              {INTERACTION_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Date" id={`${idPrefix}-date`} error={errors.occurred_on}>
          {(p) => <input {...p} type="date" max={todayLA()} className="field" value={form.occurred_on} onChange={set("occurred_on")} />}
        </Field>
      </div>
      <Field label="Notes" id={`${idPrefix}-notes`} error={errors.notes}>
        {(p) => <textarea {...p} rows={3} className="field resize-y" value={form.notes} onChange={set("notes")} placeholder="What did you talk about?" />}
      </Field>
      <fieldset className="flex flex-col gap-2">
        <legend className="eyebrow !text-ink mb-1.5">Takeaways</legend>
        {form.takeaways.map((t, i) => (
          <div key={i} className="flex gap-2">
            <span className="font-mono text-[11px] text-faint w-5 pt-[11px]">{String(i + 1).padStart(2, "0")}</span>
            <label className="sr-only" htmlFor={`${idPrefix}-tk-${i}`}>
              Takeaway {i + 1}
            </label>
            <input
              id={`${idPrefix}-tk-${i}`}
              className="field"
              value={t}
              onChange={(e) => setTakeaway(i, e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  setForm((f) => ({ ...f, takeaways: [...f.takeaways, ""] }));
                }
              }}
              placeholder={i === 0 ? "One line you'll want before the next chat" : ""}
            />
            {form.takeaways.length > 1 && (
              <button
                type="button"
                aria-label={`Remove takeaway ${i + 1}`}
                onClick={() => setForm((f) => ({ ...f, takeaways: f.takeaways.filter((_, j) => j !== i) }))}
                className="px-3 border border-hairline hover:border-ink cursor-pointer text-muted"
              >
                ×
              </button>
            )}
          </div>
        ))}
        <button
          type="button"
          onClick={() => setForm((f) => ({ ...f, takeaways: [...f.takeaways, ""] }))}
          className="self-start font-mono text-[11px] uppercase tracking-[0.12em] text-muted hover:text-ink cursor-pointer ml-7"
        >
          + Add takeaway
        </button>
      </fieldset>
      {formError && (
        <p role="alert" className="text-[13px] text-overdue">
          {formError}
        </p>
      )}
      <div className="flex justify-end gap-2">
        {onCancel && (
          <Button type="button" variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" pending={pending}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
