package com.github.picandspeak.config.security;

import com.github.picandspeak.config.AuthCookieProperties;
import com.github.picandspeak.web.DTO.auth.LogoutRequest;
import com.github.picandspeak.web.DTO.auth.RefreshTokenRequest;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.List;

@Service
@RequiredArgsConstructor
public class AuthCookieService {

    /** Earlier deploys used these names/paths before refresh-name was standardized. */
    private static final List<String> LEGACY_COOKIE_NAMES = List.of(
            "picandspeak_refresh",
            "refresh_token"
    );
    private static final List<String> LEGACY_COOKIE_PATHS = List.of("/api", "/");

    private final AuthCookieProperties properties;

    @Value("${jwt.refresh-token-valid-days:14}")
    private long refreshTokenValidDays;

    public void setRefreshTokenCookie(HttpServletResponse response, String refreshToken) {
        clearLegacyRefreshCookies(response);
        response.addHeader(HttpHeaders.SET_COOKIE, buildCookie(refreshToken, maxAgeSeconds()).toString());
    }

    public void clearRefreshTokenCookie(HttpServletResponse response) {
        response.addHeader(HttpHeaders.SET_COOKIE, buildCookie("", 0).toString());
        clearLegacyRefreshCookies(response);
    }

    public String readRefreshToken(HttpServletRequest request) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null) {
            return null;
        }
        String currentName = properties.getRefreshName();
        String fromCurrent = findCookieValue(cookies, currentName);
        if (fromCurrent != null) {
            return fromCurrent;
        }
        for (String legacyName : LEGACY_COOKIE_NAMES) {
            if (legacyName.equals(currentName)) {
                continue;
            }
            String fromLegacy = findCookieValue(cookies, legacyName);
            if (fromLegacy != null) {
                return fromLegacy;
            }
        }
        return null;
    }

    /** Cookie first; optional JSON body for legacy clients. */
    public String resolveRefreshToken(HttpServletRequest request, RefreshTokenRequest body) {
        String fromCookie = readRefreshToken(request);
        if (fromCookie != null) {
            return fromCookie;
        }
        if (body != null && body.refreshToken() != null && !body.refreshToken().isBlank()) {
            return body.refreshToken().trim();
        }
        return null;
    }

    public String resolveRefreshToken(HttpServletRequest request, LogoutRequest body) {
        String fromCookie = readRefreshToken(request);
        if (fromCookie != null) {
            return fromCookie;
        }
        if (body != null && body.refreshToken() != null && !body.refreshToken().isBlank()) {
            return body.refreshToken().trim();
        }
        return null;
    }

    private void clearLegacyRefreshCookies(HttpServletResponse response) {
        String currentName = properties.getRefreshName();
        for (String legacyName : LEGACY_COOKIE_NAMES) {
            if (legacyName.equals(currentName)) {
                continue;
            }
            for (String path : LEGACY_COOKIE_PATHS) {
                response.addHeader(
                        HttpHeaders.SET_COOKIE,
                        buildNamedCookie(legacyName, path, "", 0).toString()
                );
            }
        }
    }

    private String findCookieValue(Cookie[] cookies, String name) {
        for (Cookie cookie : cookies) {
            if (name.equals(cookie.getName())) {
                String value = cookie.getValue();
                if (value != null && !value.isBlank()) {
                    return value.trim();
                }
            }
        }
        return null;
    }

    private ResponseCookie buildCookie(String value, long maxAgeSeconds) {
        return buildNamedCookie(properties.getRefreshName(), properties.getPath(), value, maxAgeSeconds);
    }

    private ResponseCookie buildNamedCookie(String name, String path, String value, long maxAgeSeconds) {
        String sameSite = resolveSameSite();
        return ResponseCookie.from(name, value)
                .httpOnly(true)
                .secure(properties.isSecure())
                .path(path)
                .maxAge(Duration.ofSeconds(maxAgeSeconds))
                .sameSite(sameSite)
                .build();
    }

    private String resolveSameSite() {
        String configured = properties.getSameSite();
        if (configured != null && !configured.isBlank()) {
            return configured.trim();
        }
        return properties.isSecure() ? "None" : "Lax";
    }

    private long maxAgeSeconds() {
        return refreshTokenValidDays * 24 * 60 * 60;
    }
}
