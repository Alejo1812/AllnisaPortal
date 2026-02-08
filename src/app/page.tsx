import { createClient } from "@/utils/supabase/server";
import { logout } from "./auth/actions";
import InboxClient from "@/components/InboxClient";

export const revalidate = 0;

export default async function InboxPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <div className="container">
        <p>Please login.</p>
      </div>
    );
  }

  const { data: conversations, error } = await supabase
    .from("conversations")
    .select("id, wa_from, mode, last_inbound_at, last_inbound_text, last_outbound_at, taken_by_user_id, client_id")
    .order("last_inbound_at", { ascending: false });

  if (error) {
    console.error("Error fetching inbox:", error);
    return <div className="container">Error loading inbox.</div>;
  }

  return (
    <InboxClient
      conversations={conversations || []}
      userEmail={user.email || ""}
      userId={user.id}
      onLogout={logout}
    />
  );
}
