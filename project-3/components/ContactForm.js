"use client";

import { useState } from "react";
import { api, ApiError } from "@/lib/client";
import { TRACKS, WARMTH } from "@/lib/constants";
import { Button, Field } from "./ui";
import { useToast } from "./ui/Toast";

const EMPTY = { full_name: "", title: "", firm_name: "", email: "", linkedin_url: "", track: "other", warmth: 2, how_met: "", cadence_days: "" };

// Add or edit a contact. Keeps entered data on server errors and shows inline field messages.
export default function ContactForm({ contact, onSaved, onCancel, firms = [] }) {
  const [form, setForm] = useState(() =>
    contact
      ? {
          full_name: contact.full_name ?? "",
          title: contact.title ?? "",
          firm_name: contact.firm?.name ?? "",
          email: contact.email ?? "",
          linkedin_url: contact.linkedin_url ?? "",
          track: contact.track,
          warmth: contact.warmth,
          how_met: contact.how_met ?? "",
          cadence_days: contact.cadence_days ?? "",
        }
      : EMPTY
  );
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [pending, setPending] = useState(false);
  const toast = useToast();
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    if (pending) return;
    const clientErrors = {};
    if (!form.full_name.trim()) clientErrors.full_name = "Name is required";
    setErrors(clientErrors);
    setFormError("");
    if (Object.keys(clientErrors).length) return;
    setPending(true);
    try {
      const body = { ...form, warmth: Number(form.warmth), cadence_days: form.cadence_days === "" ? null : Number(form.cadence_days) };
      const saved = contact
        ? await api(`/api/contacts/${contact.id}`, { method: "PATCH", body })
        : await api("/api/contacts", { method: "POST", body });
      toast(contact ? "Contact saved" : `Added ${saved.full_name}`);
      onSaved(saved);
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fields).length) setErrors(err.fields);
      setFormError(err.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="grid grid-cols-2 gap-4">
      <Field label="Full name *" id="c-name" error={errors.full_name} className="col-span-2">
        {(p) => <input {...p} className="field" value={form.full_name} onChange={set("full_name")} autoFocus />}
      </Field>
      <Field label="Title" id="c-title" error={errors.title}>
        {(p) => <input {...p} className="field" value={form.title} onChange={set("title")} placeholder="Associate" />}
      </Field>
      <Field label="Firm" id="c-firm" error={errors.firm_name} hint="New names create the firm">
        {(p) => (
          <>
            <input {...p} className="field" list="firm-options" value={form.firm_name} onChange={set("firm_name")} placeholder="Blackstone" />
            <datalist id="firm-options">
              {firms.map((f) => (
                <option key={f.id} value={f.name} />
              ))}
            </datalist>
          </>
        )}
      </Field>
      <Field label="Email" id="c-email" error={errors.email}>
        {(p) => <input {...p} type="email" className="field" value={form.email} onChange={set("email")} />}
      </Field>
      <Field label="LinkedIn URL" id="c-linkedin" error={errors.linkedin_url}>
        {(p) => <input {...p} className="field" value={form.linkedin_url} onChange={set("linkedin_url")} placeholder="https://linkedin.com/in/…" />}
      </Field>
      <Field label="Track" id="c-track" error={errors.track}>
        {(p) => (
          <select {...p} className="field" value={form.track} onChange={set("track")}>
            {TRACKS.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field label="Warmth" id="c-warmth" error={errors.warmth}>
        {(p) => (
          <select {...p} className="field" value={form.warmth} onChange={set("warmth")}>
            {WARMTH.map((w) => (
              <option key={w.value} value={w.value}>
                {w.label}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field label="How you met" id="c-how" error={errors.how_met} className="col-span-2">
        {(p) => <input {...p} className="field" value={form.how_met} onChange={set("how_met")} placeholder="Berkeley alumni coffee chat, info session…" />}
      </Field>
      <Field label="Follow-up cadence (days)" id="c-cadence" error={errors.cadence_days} hint="Leave blank to use your default">
        {(p) => <input {...p} type="number" min="1" max="365" className="field" value={form.cadence_days} onChange={set("cadence_days")} />}
      </Field>

      {formError && (
        <p role="alert" className="col-span-2 text-[13px] text-overdue">
          {formError}
        </p>
      )}
      <div className="col-span-2 flex justify-end gap-2 pt-2">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" pending={pending}>
          {contact ? "Save changes" : "Add contact"}
        </Button>
      </div>
    </form>
  );
}
