"use client";

import { ErrorState } from "@/components/ui";

export default function AppError({ error, reset }) {
  return <ErrorState message={error?.message || "Something went wrong."} onRetry={reset} />;
}
