import BottomDock from "@/components/dock/BottomDock";
import WarningFullscreen from "@/components/WarningFullscreen";
import { createClient } from "@/lib/supabase/server";

export default async function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let avatarUrl: string | null = null;
  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("avatar_url")
      .eq("id", user.id)
      .single();
    avatarUrl = profile?.avatar_url ?? user.user_metadata?.avatar_url ?? null;
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <WarningFullscreen />
      <main className="flex-1 pb-20 overflow-y-auto">{children}</main>
      <BottomDock avatarUrl={avatarUrl} />
    </div>
  );
}
