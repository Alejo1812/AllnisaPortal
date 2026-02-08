"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import styles from "../app/inbox.module.css";
import { formatDistanceToNow } from "date-fns";
import { es } from "date-fns/locale";
import { Search, Bot, User, Clock, MessageCircle, AlertCircle, Filter } from "lucide-react";

type Conversation = {
    id: string;
    wa_from: string;
    mode: string;
    last_inbound_at: string | null;
    last_inbound_text: string | null;
    last_outbound_at: string | null;
    taken_by_user_id: string | null;
    client_id: string;
};

interface InboxClientProps {
    conversations: Conversation[];
    userEmail: string;
    userId: string;
    onLogout: () => void;
}

export default function InboxClient({ conversations, userEmail, userId, onLogout }: InboxClientProps) {
    const [searchQuery, setSearchQuery] = useState("");
    const [modeFilter, setModeFilter] = useState<"all" | "auto" | "human">("all");
    const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "responded">("all");

    // Calculate metrics
    const metrics = useMemo(() => {
        const total = conversations.length;
        const autoMode = conversations.filter(c => c.mode === "auto").length;
        const humanMode = conversations.filter(c => c.mode === "human").length;
        const pending = conversations.filter(c => {
            if (!c.last_inbound_at) return false;
            if (!c.last_outbound_at) return true;
            return new Date(c.last_inbound_at) > new Date(c.last_outbound_at);
        }).length;
        const myConversations = conversations.filter(c => c.taken_by_user_id === userId).length;

        return { total, autoMode, humanMode, pending, myConversations };
    }, [conversations, userId]);

    // Filter conversations
    const filteredConversations = useMemo(() => {
        return conversations.filter(conv => {
            // Search filter
            if (searchQuery && !conv.wa_from.includes(searchQuery)) {
                return false;
            }

            // Mode filter
            if (modeFilter !== "all" && conv.mode !== modeFilter) {
                return false;
            }

            // Status filter
            if (statusFilter !== "all") {
                const isPending = !conv.last_outbound_at ||
                    (conv.last_inbound_at && new Date(conv.last_inbound_at) > new Date(conv.last_outbound_at));

                if (statusFilter === "pending" && !isPending) return false;
                if (statusFilter === "responded" && isPending) return false;
            }

            return true;
        });
    }, [conversations, searchQuery, modeFilter, statusFilter]);

    // Check if conversation is pending (waiting for response)
    const isPending = (conv: Conversation) => {
        if (!conv.last_inbound_at) return false;
        if (!conv.last_outbound_at) return true;
        return new Date(conv.last_inbound_at) > new Date(conv.last_outbound_at);
    };

    // Get wait time for pending conversations
    const getWaitTime = (conv: Conversation) => {
        if (!conv.last_inbound_at) return null;
        return formatDistanceToNow(new Date(conv.last_inbound_at), { locale: es });
    };

    return (
        <div className={styles.pageWrapper}>
            <header className={styles.header}>
                <div className={styles.headerLeft}>
                    <div className={styles.logo}>A</div>
                    <span className={styles.headerTitle}>Allnisa</span>
                </div>
                <div className={styles.userControls}>
                    <span className={styles.userEmail}>{userEmail}</span>
                    <form action={onLogout}>
                        <button className="btn btn-secondary">Cerrar Sesión</button>
                    </form>
                </div>
            </header>

            {/* Dashboard Metrics */}
            <div className={styles.dashboard}>
                <div className={styles.metricCard}>
                    <div className={styles.metricIcon} style={{ background: 'linear-gradient(135deg, #6366f1, #8b5cf6)' }}>
                        <MessageCircle size={20} />
                    </div>
                    <div className={styles.metricInfo}>
                        <span className={styles.metricValue}>{metrics.total}</span>
                        <span className={styles.metricLabel}>Total</span>
                    </div>
                </div>

                <div className={styles.metricCard}>
                    <div className={styles.metricIcon} style={{ background: 'linear-gradient(135deg, #3b82f6, #06b6d4)' }}>
                        <Bot size={20} />
                    </div>
                    <div className={styles.metricInfo}>
                        <span className={styles.metricValue}>{metrics.autoMode}</span>
                        <span className={styles.metricLabel}>Auto</span>
                    </div>
                </div>

                <div className={styles.metricCard}>
                    <div className={styles.metricIcon} style={{ background: 'linear-gradient(135deg, #10b981, #34d399)' }}>
                        <User size={20} />
                    </div>
                    <div className={styles.metricInfo}>
                        <span className={styles.metricValue}>{metrics.humanMode}</span>
                        <span className={styles.metricLabel}>Manual</span>
                    </div>
                </div>

                <div className={styles.metricCard + (metrics.pending > 0 ? ' ' + styles.metricCardAlert : '')}>
                    <div className={styles.metricIcon} style={{ background: metrics.pending > 0 ? 'linear-gradient(135deg, #f59e0b, #ef4444)' : 'linear-gradient(135deg, #6b7280, #9ca3af)' }}>
                        <AlertCircle size={20} />
                    </div>
                    <div className={styles.metricInfo}>
                        <span className={styles.metricValue}>{metrics.pending}</span>
                        <span className={styles.metricLabel}>Pendientes</span>
                    </div>
                </div>

                <div className={styles.metricCard}>
                    <div className={styles.metricIcon} style={{ background: 'linear-gradient(135deg, #8b5cf6, #ec4899)' }}>
                        <Clock size={20} />
                    </div>
                    <div className={styles.metricInfo}>
                        <span className={styles.metricValue}>{metrics.myConversations}</span>
                        <span className={styles.metricLabel}>Mis chats</span>
                    </div>
                </div>
            </div>

            {/* Search and Filters */}
            <div className={styles.filtersSection}>
                <div className={styles.searchBox}>
                    <Search size={18} className={styles.searchIcon} />
                    <input
                        type="text"
                        placeholder="Buscar por número..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className={styles.searchInput}
                    />
                </div>

                <div className={styles.filterGroup}>
                    <Filter size={16} />
                    <select
                        value={modeFilter}
                        onChange={(e) => setModeFilter(e.target.value as "all" | "auto" | "human")}
                        className={styles.filterSelect}
                    >
                        <option value="all">Todos los modos</option>
                        <option value="auto">Solo Auto</option>
                        <option value="human">Solo Manual</option>
                    </select>

                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value as "all" | "pending" | "responded")}
                        className={styles.filterSelect}
                    >
                        <option value="all">Todos los estados</option>
                        <option value="pending">Pendientes</option>
                        <option value="responded">Respondidos</option>
                    </select>
                </div>
            </div>

            <div className={styles.mainContent}>
                <p className={styles.sectionTitle}>
                    Conversaciones ({filteredConversations.length})
                </p>

                <div className={styles.list}>
                    {filteredConversations.length > 0 ? (
                        filteredConversations.map((conv) => (
                            <Link href={`/c/${conv.id}`} key={conv.id} className={`${styles.item} ${isPending(conv) ? styles.itemPending : ''}`}>
                                <div className={styles.avatars}>
                                    <div className={styles.avatar}>
                                        {conv.wa_from.slice(-2)}
                                    </div>
                                    {isPending(conv) && (
                                        <div className={styles.pendingDot} title="Esperando respuesta" />
                                    )}
                                </div>
                                <div className={styles.itemContent}>
                                    <div className={styles.topRow}>
                                        <span className={styles.name}>{conv.wa_from}</span>
                                        <span className={styles.time}>
                                            {conv.last_inbound_at
                                                ? formatDistanceToNow(new Date(conv.last_inbound_at), {
                                                    addSuffix: true,
                                                    locale: es
                                                })
                                                : "Nuevo"}
                                        </span>
                                    </div>
                                    <div className={styles.bottomRow}>
                                        <p className={styles.preview}>
                                            {conv.last_inbound_text || "Sin mensajes aún"}
                                        </p>
                                        <div className={styles.badges}>
                                            {isPending(conv) && (
                                                <span className="badge badge-warning">
                                                    <Clock size={10} /> {getWaitTime(conv)}
                                                </span>
                                            )}
                                            <span className={`badge ${conv.mode === 'auto' ? 'badge-blue' : 'badge-green'}`}>
                                                {conv.mode === 'auto' ? 'AUTO' : 'MANUAL'}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </Link>
                        ))
                    ) : (
                        <div className={styles.empty}>
                            <div className={styles.emptyIcon}>🔍</div>
                            <h3 className={styles.emptyTitle}>
                                {conversations.length === 0 ? "No hay conversaciones" : "Sin resultados"}
                            </h3>
                            <p className={styles.emptyText}>
                                {conversations.length === 0
                                    ? "Las conversaciones aparecerán aquí cuando lleguen mensajes de WhatsApp"
                                    : "Probá ajustando los filtros o la búsqueda"}
                            </p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
