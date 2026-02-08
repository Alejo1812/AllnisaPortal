"use client";

import { useOptimistic, useRef, useEffect, useState, startTransition } from "react";
import { Database } from "@/lib/database.types";
import { sendMessage, setConversationMode, takeOverConversation } from "@/actions/chat";
import { createClient } from "@/utils/supabase/client";
import styles from "./ChatInterface.module.css";
import Link from "next/link";
import { ArrowLeft, Send, Bot, User, Check, CheckCheck, Clock } from "lucide-react";
import clsx from "clsx";
import { format } from "date-fns";
import { es } from "date-fns/locale";

type Conversation = Database["public"]["Tables"]["conversations"]["Row"];
type Message = Database["public"]["Tables"]["messages"]["Row"];

interface ChatProps {
    conversation: Conversation;
    initialMessages: Message[];
}

export default function ChatInterface({ conversation, initialMessages }: ChatProps) {
    const scrollRef = useRef<HTMLDivElement>(null);
    const [inputText, setInputText] = useState("");
    const [isSending, setIsSending] = useState(false);
    const [currentMode, setCurrentMode] = useState(conversation.mode);
    const [messages, setMessages] = useState<Message[]>(initialMessages);

    const [optimisticMessages, addOptimisticMessage] = useOptimistic(
        messages,
        (state, newMessage: Message) => [...state, newMessage]
    );

    // Supabase Realtime subscription for new messages
    useEffect(() => {
        const supabase = createClient();

        const channel = supabase
            .channel(`messages:${conversation.id}`)
            .on(
                'postgres_changes',
                {
                    event: 'INSERT',
                    schema: 'public',
                    table: 'messages',
                    filter: `conversation_id=eq.${conversation.id}`
                },
                (payload) => {
                    const newMessage = payload.new as Message;
                    // Avoid duplicates (optimistic messages have temp IDs)
                    setMessages(prev => {
                        const exists = prev.some(m => m.id === newMessage.id);
                        if (exists) return prev;
                        // Remove any optimistic message with same text sent recently
                        const filtered = prev.filter(m =>
                            !(m.id.length < 10 && m.text === newMessage.text)
                        );
                        return [...filtered, newMessage];
                    });
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [conversation.id]);

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [optimisticMessages]);


    async function handleSend(e: React.FormEvent) {
        e.preventDefault();
        if (!inputText.trim() || isSending) return;

        const text = inputText;
        setInputText("");
        setIsSending(true);

        const tempId = Math.random().toString(36).substring(7);
        const optimisticMsg: Message = {
            id: tempId,
            client_id: conversation.client_id,
            conversation_id: conversation.id,
            conversation_key: conversation.conversation_key,
            direction: "outbound",
            text: text,
            provider: "human",
            provider_message_id: null,
            meta: {},
            created_at: new Date().toISOString(),
        };

        startTransition(() => {
            addOptimisticMessage(optimisticMsg);
        });

        const res = await sendMessage(conversation.id, text);

        if (!res.success) {
            alert(res.message);
        }

        setIsSending(false);
    }

    async function handleModeToggle() {
        const newMode = currentMode === "auto" ? "human" : "auto";
        setCurrentMode(newMode);

        const res = await setConversationMode(conversation.id, newMode);
        if (!res.success) {
            alert(res.message);
            setCurrentMode(currentMode);
        }
    }

    async function handleTakeover() {
        setCurrentMode("human");

        const res = await takeOverConversation(conversation.id);
        if (!res.success) {
            alert(res.message);
            setCurrentMode(conversation.mode);
        }
    }

    // Get phone display name
    const displayName = conversation.wa_from.replace(/^\+/, '');

    return (
        <div className={styles.wrapper}>
            {/* Header */}
            <div className={styles.header}>
                <div className={styles.headerLeft}>
                    <Link href="/" className={styles.backBtn} title="Volver al Inbox">
                        <ArrowLeft size={20} />
                    </Link>
                    <div className={styles.avatar}>
                        {conversation.wa_from.slice(-2)}
                    </div>
                    <div className={styles.userInfo}>
                        <h2 className={styles.title}>{displayName}</h2>
                        <div className={styles.statusRow}>
                            <span className={clsx(
                                styles.statusBadge,
                                currentMode === 'auto' ? styles.statusAuto : styles.statusHuman
                            )}>
                                {currentMode === 'auto' ? (
                                    <><Bot size={12} /> Automático</>
                                ) : (
                                    <><User size={12} /> Manual</>
                                )}
                            </span>
                            {conversation.taken_by_user_id && currentMode === 'human' && (
                                <span className={styles.takenBadge}>
                                    <Check size={12} /> En control
                                </span>
                            )}
                            {/* Pending indicator - show if last message is inbound */}
                            {optimisticMessages.length > 0 &&
                                optimisticMessages[optimisticMessages.length - 1].direction === 'inbound' && (
                                    <span className={styles.pendingBadge}>
                                        <Clock size={12} /> Esperando respuesta
                                    </span>
                                )}
                        </div>
                    </div>
                </div>

                <div className={styles.headerRight}>
                    {currentMode === 'auto' ? (
                        <button onClick={handleTakeover} className={styles.takeBtn}>
                            <User size={16} />
                            Tomar Control
                        </button>
                    ) : (
                        <button onClick={handleModeToggle} className={styles.autoBtn}>
                            <Bot size={16} />
                            Liberar a Auto
                        </button>
                    )}
                </div>
            </div>

            {/* Messages List */}
            <div className={styles.messages} ref={scrollRef}>
                {optimisticMessages.length === 0 ? (
                    <div className={styles.emptyMessages}>
                        <div className={styles.emptyIcon}>💬</div>
                        <p>No hay mensajes en esta conversación</p>
                    </div>
                ) : (
                    optimisticMessages.map((msg, index) => {
                        const isOutbound = msg.direction === 'outbound';
                        const showDate = index === 0 ||
                            format(new Date(msg.created_at), 'yyyy-MM-dd') !==
                            format(new Date(optimisticMessages[index - 1].created_at), 'yyyy-MM-dd');

                        return (
                            <div key={msg.id}>
                                {showDate && (
                                    <div className={styles.dateDivider}>
                                        <span>{format(new Date(msg.created_at), "d 'de' MMMM, yyyy", { locale: es })}</span>
                                    </div>
                                )}
                                <div className={clsx(
                                    styles.bubbleRow,
                                    isOutbound ? styles.rowOut : styles.rowIn
                                )}>
                                    <div className={clsx(
                                        styles.bubble,
                                        isOutbound ? styles.bubbleOut : styles.bubbleIn
                                    )}>
                                        {!isOutbound && (
                                            <div className={styles.senderName}>
                                                {msg.provider === 'whatsapp' ? 'Cliente' : msg.provider || 'Sistema'}
                                            </div>
                                        )}
                                        <div className={styles.text}>{msg.text}</div>
                                        <div className={styles.meta}>
                                            <span className={styles.time}>
                                                {format(new Date(msg.created_at), 'HH:mm')}
                                            </span>
                                            {isOutbound && (
                                                <>
                                                    <span className={styles.providerTag}>
                                                        {msg.provider === 'human' ? 'Agente' :
                                                            msg.provider === 'ai' ? 'IA' : msg.provider}
                                                    </span>
                                                    <CheckCheck size={14} className={styles.checkIcon} />
                                                </>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        );
                    })
                )}
            </div>

            {/* Input Area */}
            <form className={styles.inputArea} onSubmit={handleSend}>
                <div className={styles.inputWrapper}>
                    <input
                        className={styles.input}
                        placeholder={currentMode === 'auto'
                            ? "Modo automático - Toma control para enviar mensajes"
                            : "Escribe un mensaje..."}
                        value={inputText}
                        onChange={(e) => setInputText(e.target.value)}
                        disabled={currentMode === 'auto' || isSending}
                    />
                </div>
                <button
                    type="submit"
                    className={styles.sendBtn}
                    disabled={currentMode === 'auto' || !inputText.trim() || isSending}
                >
                    <Send size={20} />
                </button>
            </form>

            {/* Mode Indicator */}
            {currentMode === 'auto' && (
                <div className={styles.modeIndicator}>
                    <Bot size={14} />
                    Modo automático activo - Los mensajes son manejados por IA
                </div>
            )}
        </div>
    );
}
