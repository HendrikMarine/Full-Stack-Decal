import Link from "next/link";

export default function NotFound() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="eyebrow">404</p>
      <h1 className="text-[46px] font-light">Not found</h1>
      <p className="text-muted">That page doesn&apos;t exist, or it belongs to another account.</p>
      <Link href="/dashboard" className="font-mono text-[12px] uppercase tracking-[1.2px] border border-ink px-4 h-10 inline-flex items-center hover:bg-sunk">
        Back to dashboard
      </Link>
    </main>
  );
}
