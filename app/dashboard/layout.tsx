import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isAdmin } from "@/lib/auth";
import Sidebar from "@/components/dashboard/Sidebar";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }
  if (!isAdmin(user)) {
    redirect("/login?denied=1");
  }

  return (
    <div className="tm-shell">
      <Sidebar email={user.email ?? null} />
      <main className="tm-main">{children}</main>
    </div>
  );
}
