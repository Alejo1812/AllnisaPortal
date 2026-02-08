import { createClient } from "@/utils/supabase/server";
import ChatInterface from "@/components/ChatInterface";
import Link from "next/link";

export const revalidate = 0; // Ensure fresh data on every load

interface PageProps {
    params: Promise<{ id: string }>;
}

export default async function ConversationPage({ params }: PageProps) {
    const { id } = await params;
    const supabase = await createClient();

    // 1. Fetch Conversation (RLS protected)
    const { data: conversation, error: convError } = await supabase
        .from("conversations")
        .select("*")
        .eq("id", id)
        .single();

    if (convError || !conversation) {
        // Security: Do not distinguish between "not found" and "unauthorized"
        return (
            <div className="container" style={{ textAlign: 'center', marginTop: '4rem' }}>
                <h1>Acceso denegado o conversación inexistente</h1>
                <p style={{ color: '#6b7280', marginTop: '1rem' }}>
                    No tienes permiso para ver esta conversación o no existe.
                </p>
                <Link href="/" className="btn btn-secondary" style={{ marginTop: '1rem', display: 'inline-block' }}>
                    Volver al Inbox
                </Link>
            </div>
        );
    }

    // 2. Fetch Messages (RLS protected)
    const { data: messages, error: msgError } = await supabase
        .from("messages")
        .select("*")
        .eq("conversation_id", id)
        .order("created_at", { ascending: true });

    if (msgError) {
        console.error("Error fetching messages", msgError);
        return <div className="container">Error loading messages</div>;
    }

    return (
        <div className="container" style={{ height: "100vh", display: "flex", flexDirection: "column" }}>
            <ChatInterface
                conversation={conversation}
                initialMessages={messages || []}
            />
        </div>
    );
}
