package com.github.picandspeak.config.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.SignatureAlgorithm;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import jakarta.annotation.PostConstruct;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.stereotype.Component;

import java.util.Date;
import java.util.List;
import javax.crypto.SecretKey;

@Component
@RequiredArgsConstructor
public class JwtTokenProvider {
    @Value("${jwt.secret}")
    private String secretKeyRaw;

    private SecretKey secretKey;

    @Value("${jwt.access-token-validity-minutes:15}")
    private long accessTokenValidityMinutes;

    private long accessTokenValidityMs;

    @PostConstruct
    protected void init() {
        try {
            byte[] keyBytes = Decoders.BASE64.decode(secretKeyRaw);
            if (keyBytes.length < 32) {
                throw new IllegalStateException("JWT_SECRET must decode to at least 32 bytes");
            }
            secretKey = Keys.hmacShaKeyFor(keyBytes);
        } catch (IllegalArgumentException e) {
            throw new IllegalStateException("JWT_SECRET must be a valid Base64-encoded secret", e);
        }
        accessTokenValidityMs = accessTokenValidityMinutes * 60 * 1000;
    }

    private final UserDetailsService userDetailsService;

    public static String resolveToken(HttpServletRequest request) {
        return request.getHeader("X-AUTH-TOKEN");
    }

    public String createToken(String email, List<String> roles) {
        Claims claims = Jwts.claims().setSubject(email);
        claims.put("roles", roles);
        Date now = new Date();
        return Jwts.builder().setClaims(claims)
                .setIssuedAt(now)
                .setExpiration(new Date(now.getTime() + accessTokenValidityMs))
                .signWith(secretKey, SignatureAlgorithm.HS256)
                .compact();
    }

    public boolean validateToken(String jwtToken) {
        try {
            Claims claims = parseClaims(jwtToken);
            Date now = new Date();
            return !claims.getExpiration().before(now);
        } catch (Exception e) {
            return false;
        }
    }

    public Authentication getAuthentication(String jwtToken) {
        UserDetails userDetails = userDetailsService.loadUserByUsername(getUserEmail(jwtToken));
        return new UsernamePasswordAuthenticationToken(userDetails, "", userDetails.getAuthorities());
    }

    private String getUserEmail(String jwtToken) {
        return parseClaims(jwtToken).getSubject();
    }

    private Claims parseClaims(String jwtToken) {
        return Jwts.parserBuilder()
                .setSigningKey(secretKey)
                .build()
                .parseClaimsJws(jwtToken)
                .getBody();
    }
}
//
//}[회원가입 Sign-up]
//        Client → SignController → AuthService → AuthServiceHelper
//        → UserEntity / UserPrincipal / Roles 생성
//        → Repository 저장 (DB insert)
//
//        [로그인 Sign-in]
//        Client → SignController (/sign-in)
//        → Security Filter → AuthenticationManager
//        → CustomUserDetailsService.loadUserByUsername
//        → DB 조회 (UserPrincipal + Roles)
//        → CustomUserDetails 변환
//        → Authentication 생성 & SecurityContext 저장
//
//        [인가 Authorization]
//        API 호출 시 → SecurityContext의 CustomUserDetails
//        → hasRole, hasAuthority 검사
