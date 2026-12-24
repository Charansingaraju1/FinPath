package com.finpath.security;

import com.finpath.exception.RateLimitExceededException;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.Iterator;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Pattern;

/**
 * Bounded in-memory sliding-window rate limiting service to protect authentication,
 * chat, and resource-heavy endpoints against brute-force, header spoofing, and memory exhaustion.
 */
@Service
public class RateLimitingService {

    private static final int MAX_ENTRIES = 2_000;
    private static final long WINDOW_MS = 60_000L;
    private static final long STALE_ENTRY_MS = 120_000L;
    private static final Pattern SAFE_IP_PATTERN = Pattern.compile("^[0-9a-fA-F:.]{2,45}$");

    private final Map<String, RequestCounter> limits = new ConcurrentHashMap<>();

    @Value("${finpath.security.trust-proxy-headers:false}")
    private boolean trustProxyHeaders;

    /**
     * Resolves the client IP safely. When proxy headers are disabled (default), ignores
     * client-controlled headers to prevent trivial X-Forwarded-For spoofing. When behind a
     * trusted reverse proxy, uses the rightmost valid hop and binds it to the remote peer.
     */
    public String resolveClientIp(HttpServletRequest request) {
        if (request == null) {
            return "unknown";
        }
        String remoteAddr = normalizeIp(request.getRemoteAddr());
        if (!trustProxyHeaders) {
            return remoteAddr != null ? remoteAddr : "unknown";
        }

        String xff = request.getHeader("X-Forwarded-For");
        if (xff != null && !xff.isBlank()) {
            String[] parts = xff.split(",");
            // Rightmost valid IP is appended by the trusted proxy edge rather than attacker prefix
            for (int i = parts.length - 1; i >= 0; i--) {
                String candidate = normalizeIp(parts[i]);
                if (candidate != null) {
                    return candidate + "|" + (remoteAddr != null ? remoteAddr : "proxy");
                }
            }
        }
        return remoteAddr != null ? remoteAddr : "unknown";
    }

    public void checkRateLimit(String clientIp, String endpointKey, int maxRequestsPerMinute) {
        String safeIp = (clientIp != null && !clientIp.isBlank())
                ? clientIp.substring(0, Math.min(clientIp.length(), 64))
                : "unknown";
        String safeEndpoint = (endpointKey != null && !endpointKey.isBlank()) ? endpointKey : "default";
        String key = safeIp + ":" + safeEndpoint;
        long now = System.currentTimeMillis();

        if (limits.size() >= MAX_ENTRIES && !limits.containsKey(key)) {
            evictStaleOrExcess(now);
        }

        RequestCounter counter = limits.compute(key, (k, existing) -> {
            if (existing == null || (now - existing.windowStart) > WINDOW_MS) {
                return new RequestCounter(now, 1);
            }
            existing.count++;
            return existing;
        });

        if (counter.count > maxRequestsPerMinute) {
            throw new RateLimitExceededException(
                    "Rate limit exceeded for " + safeEndpoint + ". Please wait a moment before trying again.");
        }
    }

    private void evictStaleOrExcess(long now) {
        limits.entrySet().removeIf(entry -> (now - entry.getValue().windowStart) > STALE_ENTRY_MS);
        if (limits.size() >= MAX_ENTRIES) {
            int toRemove = Math.max(1, limits.size() - MAX_ENTRIES + 100);
            Iterator<String> keys = limits.keySet().iterator();
            while (keys.hasNext() && toRemove > 0) {
                keys.next();
                keys.remove();
                toRemove--;
            }
        }
    }

    private String normalizeIp(String raw) {
        if (raw == null) return null;
        String trimmed = raw.trim();
        if (SAFE_IP_PATTERN.matcher(trimmed).matches()) {
            return trimmed;
        }
        return null;
    }

    public int trackedBucketCount() {
        return limits.size();
    }

    private static class RequestCounter {
        final long windowStart;
        int count;

        RequestCounter(long windowStart, int count) {
            this.windowStart = windowStart;
            this.count = count;
        }
    }
}
