// Simple in-memory rate limiter
// In production with multiple instances, use Redis (e.g., Upstash) for consistent state.

type RateLimitStore = Map<string, { count: number; expiresAt: number }>;

const rateLimitStore: RateLimitStore = new Map();

/**
 * Checks if a user is rate limited.
 * @param key Unique identifier (e.g., user_id + action)
 * @param limit Max requests allowed
 * @param windowMs Time window in milliseconds
 * @returns true if allowed, false if limited
 */
export function checkRateLimit(key: string, limit: number = 10, windowMs: number = 60000): boolean {
    const now = Date.now();
    const record = rateLimitStore.get(key);

    if (!record) {
        rateLimitStore.set(key, { count: 1, expiresAt: now + windowMs });
        return true;
    }

    if (now > record.expiresAt) {
        rateLimitStore.set(key, { count: 1, expiresAt: now + windowMs });
        return true;
    }

    if (record.count >= limit) {
        return false;
    }

    record.count += 1;
    return true;
}

// Cleanup function to prevent memory leaks (optional, run periodically)
setInterval(() => {
    const now = Date.now();
    for (const [key, value] of rateLimitStore.entries()) {
        if (now > value.expiresAt) {
            rateLimitStore.delete(key);
        }
    }
}, 60000); // Cleanup every minute
