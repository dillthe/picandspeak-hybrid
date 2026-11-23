package com.github.picandspeak.service;

import com.github.picandspeak.repository.RefreshTokenRepository;
import com.github.picandspeak.repository.entity.RefreshToken;
import com.github.picandspeak.repository.entity.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.HexFormat;

@Service
@RequiredArgsConstructor
public class RefreshTokenService {

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final RefreshTokenRepository refreshTokenRepository;

    @Value("${jwt.refresh-token-valid-days:14}")
    private long refreshTokenValidDays;

    @Transactional
    public String issue(UserPrincipal userPrincipal) {
        String raw = newRawToken();
        LocalDateTime now = LocalDateTime.now();
        RefreshToken entity = RefreshToken.builder()
                .userPrincipal(userPrincipal)
                .tokenHash(sha256Hex(raw))
                .expiresAt(now.plusDays(refreshTokenValidDays))
                .createdAt(now)
                .build();
        refreshTokenRepository.save(entity);
        return raw;
    }

    @Transactional
    public UserPrincipal consumeAndReissue(String rawRefreshToken) {
        if (rawRefreshToken == null || rawRefreshToken.isBlank()) {
            throw new BadCredentialsException("Invalid refresh token");
        }
        String hash = sha256Hex(rawRefreshToken.trim());
        RefreshToken found = refreshTokenRepository.findByTokenHash(hash)
                .orElseThrow(() -> new BadCredentialsException("Invalid refresh token"));
        if (found.getExpiresAt().isBefore(LocalDateTime.now())) {
            refreshTokenRepository.delete(found);
            throw new BadCredentialsException("Refresh token expired");
        }
        UserPrincipal user = found.getUserPrincipal();
        refreshTokenRepository.delete(found);
        return user;
    }

    @Transactional
    public void revokeByRawToken(String rawRefreshToken) {
        if (rawRefreshToken == null || rawRefreshToken.isBlank()) {
            return;
        }
        refreshTokenRepository.deleteByTokenHash(sha256Hex(rawRefreshToken.trim()));
    }

    @Transactional
    public void revokeAllForPrincipal(UserPrincipal userPrincipal) {
        if (userPrincipal == null) {
            return;
        }
        refreshTokenRepository.deleteByUserPrincipal(userPrincipal);
    }

    private static String newRawToken() {
        byte[] buf = new byte[32];
        SECURE_RANDOM.nextBytes(buf);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(buf);
    }

    private static String sha256Hex(String value) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 not available", e);
        }
    }
}
