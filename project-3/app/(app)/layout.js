import { redirect } from "next/navigation";
import Sidebar from "@/components/Sidebar";
import { createClient } from "@/lib/supabase/server";

export default async function AppLayout({ children }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("onboarding_completed").eq("id", user.id).maybeSingle();
  if (!profile?.onboarding_completed) redirect("/onboarding");

  return (
    <div className="min-h-screen">
      <Sidebar email={user.email} />
      <main className="lg:pl-[240px]">
        <div className="mx-auto max-w-[1240px] px-5 py-8 sm:px-12 sm:py-10">{children}</div>
      </main>
    </div>
  );
}
