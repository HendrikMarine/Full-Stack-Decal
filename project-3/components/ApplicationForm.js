"use client";

import { useState } from "react";
import { api, ApiError } from "@/lib/client";
import { SEASONS, STAGE_META } from "@/lib/constants";
import { Button, Field } from "./ui";
import { useToast } from "./ui/Toast";

export default function ApplicationForm({ application, defaultSeason, contacts = [], firms = [], onSaved, onCancel, onDelete }) {
  const [form, setForm] = useState({
    firm_name: application?.firm?.name ?? "",
    role_title: application?.role_title ?? "",
    season: application?.season ?? defaultSeason ?? "Summer 2028",
    stage: application?.stage ?? "wishlist",
    deadline: application?.deadline ?? "",
    applied_on: application?.applied_on ?? "",
    referral_contact_id: application?.referral_contact_id ?? "",
    link: application?.link ?? "",
    notes: application?.notes ?? "",
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [pending, setPending] = useState(false);
  const toast = useToast();
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    if (pending) return;
    const errs = {};
    if (!form.role_title.trim()) errs.role_title = "Role is required";
    if (!form.firm_name.trim()) errs.firm_name = "Firm is required";
    setErrors(errs);
    setFormError("");
    if (Object.keys(errs).length) return;
    setPending(true);
    try {
      const saved = application
        ? await api(`/api/applications/${application.id}`, { method: "PATCH", body: form })
        : await api("/api/applications", { method: "POST", body: form });
      toast(application ? "Application saved" : `Added ${saved.role_title}`);
      onSaved(saved);
    } catch (err) {
      if (err instanceof ApiError) setErrors(err.fields);
      setFormError(err.message);
    } finally {
      setPending(false);
    }
  }

  const seasons = SEASONS.includes(form.season) ? SEASONS : [...SEASONS, form.season];

  return (
    <form onSubmit={submit} noValidate className="grid grid-cols-2 gap-4">
      <Field label="Firm *" id="a-firm" error={errors.firm_name}>
        {(p) => (
          <>
            <input {...p} className="field" list="app-firms" value={form.firm_name} onChange={set("firm_name")} autoFocus />
            <datalist id="app-firms">
              {firms.map((f) => (
                <option key={f.id} value={f.name} />
              ))}
            </datalist>
          </>
        )}
      </Field>
      <Field label="Role *" id="a-role" error={errors.role_title}>
        {(p) => <input {...p} className="field" value={form.role_title} onChange={set("role_title")} placeholder="Summer Analyst" />}
      </Field>
      <Field label="Season" id="a-season" error={errors.season}>
        {(p) => (
          <select {...p} className="field" value={form.season} onChange={set("season")}>
            {seasons.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        )}
      </Field>
      <Field label="Stage" id="a-stage" error={errors.stage}>
        {(p) => (
          <select {...p} className="field" value={form.stage} onChange={set("stage")}>
            {STAGE_META.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field label="Deadline" id="a-deadline" error={errors.deadline}>
        {(p) => <input {...p} type="date" className="field" value={form.deadline} onChange={set("deadline")} />}
      </Field>
      <Field label="Applied on" id="a-applied" error={errors.applied_on}>
        {(p) => <input {...p} type="date" className="field" value={form.applied_on} onChange={set("applied_on")} />}
      </Field>
      <Field label="Referral contact" id="a-ref" error={errors.referral_contact_id} hint="Can be someone at any firm" className="col-span-2">
        {(p) => (
          <select {...p} className="field" value={form.referral_contact_id} onChange={set("referral_contact_id")}>
            <option value="">None</option>
            {contacts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.full_name}
                {c.firm ? ` (${c.firm.name})` : ""}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field label="Posting link" id="a-link" error={errors.link} className="col-span-2">
        {(p) => <input {...p} className="field" value={form.link} onChange={set("link")} placeholder="https://" />}
      </Field>
      <Field label="Notes" id="a-notes" error={errors.notes} className="col-span-2">
        {(p) => <textarea {...p} rows={2} className="field" value={form.notes} onChange={set("notes")} />}
      </Field>
      {formError && (
        <p role="alert" className="col-span-2 text-[13px] text-overdue">
          {formError}
        </p>
      )}
      <div className="col-span-2 flex justify-between gap-2 pt-2">
        <div>
          {onDelete && (
            <Button type="button" variant="danger" onClick={onDelete}>
              Delete
            </Button>
          )}
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" pending={pending}>
            {application ? "Save" : "Add application"}
          </Button>
        </div>
      </div>
    </form>
  );
}
