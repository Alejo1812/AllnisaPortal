"use server";

import { createClient } from "@/utils/supabase/server";
import { checkRateLimit } from "@/utils/rate-limit";
import { revalidatePath } from "next/cache";

// --- Types ---

type ServiceResponse = {
    success: boolean;
    message: string;
};

// --- Helpers ---

async function getUserAndClient() {
    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        throw new Error("Unauthorized");
    }

    // Fetch profile to get client_id and role
    const { data: profile } = await supabase
        .from("profiles")
        .select("client_id, role")
        .eq("user_id", user.id)
        .single();

    if (!profile) {
        throw new Error("Profile not found");
    }

    return { supabase, user, profile };
}

// --- Actions ---

/**
 * Send a message via n8n webhook.
 * Frontend sends ONLY: conversationId, text
 * Server fetches wa_from from DB after RLS validation.
 */
export async function sendMessage(
    conversationId: string,
    text: string
): Promise<ServiceResponse> {
    try {
        const { supabase, user, profile } = await getUserAndClient();

        // 1. Rate Limit
        if (!checkRateLimit(`send_msg:${user.id}`)) {
            return { success: false, message: "Rate limit exceeded. Please wait." };
        }

        // 2. Validate input
        if (!conversationId || typeof conversationId !== 'string') {
            return { success: false, message: "Invalid conversation ID." };
        }
        if (!text || typeof text !== 'string' || text.trim().length === 0) {
            return { success: false, message: "Message text is required." };
        }
        if (text.length > 4096) {
            return { success: false, message: "Message too long (max 4096 chars)." };
        }

        // 3. Fetch conversation from DB (RLS protected)
        // Get wa_from from server, NOT from frontend
        const { data: conv } = await supabase
            .from("conversations")
            .select("id, wa_from, client_id")
            .eq("id", conversationId)
            .single();

        if (!conv) {
            return { success: false, message: "Conversation not found or access denied." };
        }

        // Explicit tenant validation (defense in depth)
        if (conv.client_id !== profile.client_id) {
            return { success: false, message: "Access denied." };
        }

        // 4. Call n8n Webhook
        const webhookUrl = process.env.N8N_WEBHOOK_SEND_MESSAGE;
        if (!webhookUrl) {
            console.error("Missing N8N_WEBHOOK_SEND_MESSAGE");
            return { success: false, message: "System configuration error." };
        }

        const payload = {
            client_id: profile.client_id,
            conversation_id: conversationId,
            to: conv.wa_from,  // FROM SERVER, not frontend
            text: text.trim(),
            sent_by_user_id: user.id,
        };

        const response = await fetch(webhookUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
        });

        if (!response.ok) {
            const errText = await response.text();
            console.error("n8n Webhook Error:", errText);
            return { success: false, message: "Failed to send message via gateway." };
        }

        // Portal does NOT write to messages table. n8n does that.

        // Revalidate UI
        revalidatePath(`/c/${conversationId}`);
        return { success: true, message: "Message sent" };

    } catch (error) {
        console.error("sendMessage Error:", error);
        return { success: false, message: "Internal server error" };
    }
}

/**
 * Set conversation mode (auto/human).
 * Release (human->auto) is only allowed if:
 *   - User is admin, OR
 *   - User is the one who took it (taken_by_user_id = auth.uid())
 */
export async function setConversationMode(
    conversationId: string,
    newMode: "auto" | "human"
): Promise<ServiceResponse> {
    try {
        const { supabase, user, profile } = await getUserAndClient();

        if (!checkRateLimit(`set_mode:${user.id}`, 20)) {
            return { success: false, message: "Rate limit exceeded." };
        }

        // 1. Fetch current state (RLS protected)
        const { data: currentConv } = await supabase
            .from("conversations")
            .select("*")
            .eq("id", conversationId)
            .single();

        if (!currentConv) {
            return { success: false, message: "Conversation not found." };
        }

        // 2. Permission check for RELEASE (human -> auto)
        if (newMode === 'auto' && currentConv.mode === 'human') {
            const isOwner = currentConv.taken_by_user_id === user.id;
            const isAdmin = profile.role === 'admin';

            if (!isOwner && !isAdmin) {
                return {
                    success: false,
                    message: "Only the agent who took this conversation or an admin can release it."
                };
            }
        }

        // 3. Update DB (RLS ensures we can only update our client's convs)
        const updatePayload: Record<string, unknown> = {
            mode: newMode,
            mode_set_at: new Date().toISOString(),
        };

        // If switching to auto, clear taken_by fields
        if (newMode === 'auto') {
            updatePayload.taken_by_user_id = null;
            updatePayload.taken_at = null;
        }

        const { error: updateError } = await supabase
            .from("conversations")
            .update(updatePayload)
            .eq("id", conversationId);

        if (updateError) {
            console.error("Update DB Error:", updateError);
            return { success: false, message: "Failed to update mode." };
        }

        // 4. Audit Log
        await supabase.from("audit_logs").insert({
            client_id: profile.client_id,
            user_id: user.id,
            action: newMode === 'human' ? 'set_mode_human' : 'release_to_auto',
            entity_type: 'conversation',
            entity_id: conversationId,
            old_value: { mode: currentConv.mode, taken_by: currentConv.taken_by_user_id },
            new_value: { mode: newMode, taken_by: newMode === 'auto' ? null : currentConv.taken_by_user_id }
        });

        // 5. Notify n8n (Optional)
        const webhookUrl = process.env.N8N_WEBHOOK_SET_MODE;
        if (webhookUrl) {
            fetch(webhookUrl, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    client_id: profile.client_id,
                    conversation_id: conversationId,
                    mode: newMode,
                    changed_by_user_id: user.id
                }),
            }).catch(e => console.error("n8n mode webhook failed", e));
        }

        revalidatePath(`/c/${conversationId}`);
        revalidatePath(`/`);
        return { success: true, message: "Mode updated" };

    } catch (error) {
        console.error("setMode Error:", error);
        return { success: false, message: "Internal server error" };
    }
}

/**
 * Take over a conversation (auto -> human).
 * Atomic: Only succeeds if mode is currently 'auto'.
 */
export async function takeOverConversation(conversationId: string): Promise<ServiceResponse> {
    try {
        const { supabase, user, profile } = await getUserAndClient();

        if (!checkRateLimit(`takeover:${user.id}`, 30)) {
            return { success: false, message: "Rate limit exceeded." };
        }

        // Atomic Check & Update
        // Only takes if mode='auto' (prevents race conditions)
        const { data, error } = await supabase
            .from("conversations")
            .update({
                mode: 'human',
                mode_set_at: new Date().toISOString(),
                taken_by_user_id: user.id,
                taken_at: new Date().toISOString()
            })
            .eq("id", conversationId)
            .eq("mode", "auto")  // CRITICAL: Only if currently auto
            .select("id")
            .single();

        if (error || !data) {
            // error.code === 'PGRST116' means no rows matched (already human or doesn't exist)
            console.error("Takeover DB Error:", error);
            return {
                success: false,
                message: "Could not take over. Already in human mode or taken by someone else."
            };
        }

        // Audit
        await supabase.from("audit_logs").insert({
            client_id: profile.client_id,
            user_id: user.id,
            action: 'take_over',
            entity_type: 'conversation',
            entity_id: conversationId,
            new_value: { taken_by: user.id }
        });

        // Notify n8n
        const webhookUrl = process.env.N8N_WEBHOOK_SET_MODE;
        if (webhookUrl) {
            fetch(webhookUrl, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    client_id: profile.client_id,
                    conversation_id: conversationId,
                    mode: 'human',
                    changed_by_user_id: user.id
                }),
            }).catch(e => console.error("n8n mode webhook failed", e));
        }

        revalidatePath(`/c/${conversationId}`);
        return { success: true, message: "Conversation taken" };

    } catch (error) {
        console.error("Takeover Error:", error);
        return { success: false, message: "Internal server error" };
    }
}
