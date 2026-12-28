import { AppHeader } from "@/components/layout/AppHeader";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth/get-current-session";
import { withQueryProfile } from "@/lib/database/query-profiler";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return withQueryProfile("layout:/account", () => renderAppLayout(children));
}

async function renderAppLayout(children: React.ReactNode) {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }

  return (
    <>
      <AppHeader
        user={{
          name: session.user.name,
          email: session.user.email,
          image: session.user.image,
        }}
      />
      <main className="workspace @container min-w-0 pb-[calc(4rem+env(safe-area-inset-bottom))] pt-3 lg:pb-0 lg:pt-6">
        {children}
      </main>
    </>
  );
}
