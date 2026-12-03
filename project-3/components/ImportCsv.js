"use client";

import { useState } from "react";
import Papa from "papaparse";
import { api } from "@/lib/client";
import { Button } from "./ui";
import { useToast } from "./ui/Toast";

const COLUMNS = ["full_name", "title", "firm", "email", "linkedin_url", "track", "warmth", "how_met"];
const SAMPLE = `${COLUMNS.join(",")}\nNina Alvarez,Associate,Bain Capital,nina@example.com,,pe,2,SCET panel\n`;

export default function ImportCsv({ onDone, onCancel }) {
  const [rows, setRows] = useState(null);
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const toast = useToast();

  function onFile(e) {
    const file = e.target.files?.[0];
    setError("");
    setRows(null);
    if (!file) return;
    setFileName(file.name);
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim().toLowerCase().replace(/\s+/g, "_"),
      complete: (res) => {
        if (!res.meta.fields?.includes("full_name")) {
          setError("The CSV needs a full_name column.");
          return;
        }
        setRows(res.data);
      },
      error: () => setError("Couldn't read that file. Is it a CSV?"),
    });
  }

  async function submit() {
    setPending(true);
    try {
      const res = await api("/api/contacts/import", { method: "POST", body: { rows } });
      toast(`Imported ${res.inserted} contacts${res.skipped.length ? `, skipped ${res.skipped.length}` : ""}`);
      onDone(res);
    } catch (e) {
      setError(e.message);
    } finally {
      setPending(false);
    }
  }

  const sampleHref = `data:text/csv;charset=utf-8,${encodeURIComponent(SAMPLE)}`;

  return (
    <div className="flex flex-col gap-5">
      <p className="text-[14px] text-muted">
        Columns: <span className="font-mono text-[12px] text-ink">{COLUMNS.join(", ")}</span>. Only full_name is required.{" "}
        <a href={sampleHref} download="contacts-template.csv" className="text-ink underline underline-offset-2">
          Download a template
        </a>
        .
      </p>
      <label className="border border-dashed border-faint px-5 py-8 text-center cursor-pointer hover:border-ink">
        <span className="eyebrow !text-ink">{fileName || "Choose a CSV file"}</span>
        <input type="file" accept=".csv,text/csv" onChange={onFile} className="sr-only" />
      </label>

      {rows && (
        <div>
          <p className="eyebrow mb-2">
            Preview · first {Math.min(5, rows.length)} of {rows.length} rows
          </p>
          <div className="overflow-x-auto border border-hairline">
            <table className="w-full text-[12px]">
              <thead className="bg-sunk">
                <tr>
                  {["full_name", "title", "firm", "track", "warmth"].map((c) => (
                    <th key={c} className="text-left font-mono font-normal uppercase tracking-[0.08em] px-3 py-2 text-muted">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 5).map((r, i) => (
                  <tr key={i} className="border-t border-hairline">
                    {["full_name", "title", "firm", "track", "warmth"].map((c) => (
                      <td key={c} className="px-3 py-2">
                        {r[c] || <span className="text-faint">·</span>}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="text-[13px] text-overdue">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button onClick={submit} disabled={!rows?.length} pending={pending}>
          Import {rows?.length ? `${rows.length} contacts` : ""}
        </Button>
      </div>
    </div>
  );
}
