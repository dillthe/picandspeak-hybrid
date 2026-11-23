package com.github.picandspeak.service;

import com.github.picandspeak.service.exceptions.TooManyRequestsException;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class AuthRateLimitService {

    private static final Duration WINDOW = Duration.ofMinutes(1);

    private static final int REGISTER_IP_MAX_PER_MIN = 10;
    private static final int LOGIN_IP_MAX_PER_MIN = 10;
    private static final int REFRESH_IP_MAX_PER_MIN = 10;
    private static final int REGISTER_EMAIL_MAX_PER_MIN = 5;
    private static final int LOGIN_FAILURE_EMAIL_MAX_PER_MIN = 5;
    private static final int FEEDBACK_USER_MAX_PER_MIN = 3;

    private final Map<String, Deque<Long>> counters = new ConcurrentHashMap<>();

    public void assertRegisterAllowed(HttpServletRequest request, String email) {
        String ip = resolveClientIp(request);
        assertAllowed(
                "register:ip:" + ip,
                REGISTER_IP_MAX_PER_MIN,
                "RATE_LIMIT",
                "Too many sign-up requests. Please try again shortly.");
        if (email != null && !email.isBlank()) {
            assertAllowed(
                    "register:email:" + normalizeEmail(email),
                    REGISTER_EMAIL_MAX_PER_MIN,
                    "RATE_LIMIT",
                    "Too many sign-up requests for this email. Please try again shortly.");
        }
    }

    public void assertLoginIpAllowed(HttpServletRequest request) {
        String ip = resolveClientIp(request);
        assertAllowed(
                "login:ip:" + ip,
                LOGIN_IP_MAX_PER_MIN,
                "RATE_LIMIT",
                "Too many sign-in requests. Please try again shortly.");
    }

    public void assertRefreshAllowed(HttpServletRequest request) {
        String ip = resolveClientIp(request);
        assertAllowed(
                "refresh:ip:" + ip,
                REFRESH_IP_MAX_PER_MIN,
                "RATE_LIMIT",
                "Too many token refresh requests. Please try again shortly.");
    }

    public void recordLoginFailure(String email) {
        if (email == null || email.isBlank()) {
            return;
        }
        assertAllowed(
                "login:fail:email:" + normalizeEmail(email),
                LOGIN_FAILURE_EMAIL_MAX_PER_MIN,
                "RATE_LIMIT",
                "Too many failed sign-in attempts. Please try again shortly."
        );
    }

    public void clearLoginFailures(String email) {
        if (email == null || email.isBlank()) {
            return;
        }
        counters.remove("login:fail:email:" + normalizeEmail(email));
    }

    public void assertFeedbackAllowed(Integer userId) {
        if (userId == null) {
            return;
        }
        assertAllowed(
                "feedback:user:" + userId,
                FEEDBACK_USER_MAX_PER_MIN,
                "RATE_LIMIT",
                "Too many feedback submissions. Please try again shortly.");
    }

    private void assertAllowed(String key, int maxRequests, String code, String message) {
        long now = System.currentTimeMillis();
        Deque<Long> times = counters.computeIfAbsent(key, ignored -> new ArrayDeque<>());
        synchronized (times) {
            pruneOld(now, times);
            if (times.size() >= maxRequests) {
                throw new TooManyRequestsException(code, message);
            }
            times.addLast(now);
        }
    }

    private static void pruneOld(long now, Deque<Long> times) {
        long threshold = now - WINDOW.toMillis();
        while (!times.isEmpty() && times.peekFirst() < threshold) {
            times.removeFirst();
        }
    }

    private static String normalizeEmail(String email) {
        return email.trim().toLowerCase();
    }

    private static String resolveClientIp(HttpServletRequest request) {
        String forwardedFor = request.getHeader("X-Forwarded-For");
        if (forwardedFor != null && !forwardedFor.isBlank()) {
            int commaIdx = forwardedFor.indexOf(',');
            return (commaIdx >= 0 ? forwardedFor.substring(0, commaIdx) : forwardedFor).trim();
        }
        String realIp = request.getHeader("X-Real-IP");
        if (realIp != null && !realIp.isBlank()) {
            return realIp.trim();
        }
        return request.getRemoteAddr();
    }
}
