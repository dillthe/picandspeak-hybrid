package com.github.picandspeak.web.DTO.auth;

/** Optional body; refresh token is normally sent via HttpOnly cookie. */
public record RefreshTokenRequest(String refreshToken) {}
