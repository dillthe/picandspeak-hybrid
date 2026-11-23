package com.github.picandspeak.web.controller;

import com.github.picandspeak.config.security.AuthCookieService;
import com.github.picandspeak.security.CustomUserDetails;
import com.github.picandspeak.service.AuthService;
import com.github.picandspeak.service.AuthRateLimitService;
import com.github.picandspeak.service.AuthTokens;
import com.github.picandspeak.web.DTO.auth.Login;
import com.github.picandspeak.web.DTO.auth.LoginResponse;
import com.github.picandspeak.web.DTO.auth.LogoutRequest;
import com.github.picandspeak.web.DTO.auth.RefreshResponse;
import com.github.picandspeak.web.DTO.auth.RefreshTokenRequest;
import com.github.picandspeak.web.DTO.auth.SignUp;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;


@RestController
@RequiredArgsConstructor
@Slf4j
@Validated
@RequestMapping("/api/sign")
public class SignController {
    private final AuthService authService;
    private final AuthRateLimitService authRateLimitService;
    private final AuthCookieService authCookieService;

    @PostMapping("/register")
    public String register(@Valid @RequestBody SignUp signUpRequest, HttpServletRequest request){
        authRateLimitService.assertRegisterAllowed(request, signUpRequest.getEmail());
        authService.signUp(signUpRequest);
        return "Account created successfully.";
    }

    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login(@RequestBody Login loginRequest, HttpServletResponse response, HttpServletRequest request){
        authRateLimitService.assertLoginIpAllowed(request);
        AuthTokens tokens = authService.login(loginRequest);
        authCookieService.setRefreshTokenCookie(response, tokens.refreshToken());
        response.setHeader("X-AUTH-TOKEN", tokens.accessToken());
        return ResponseEntity.ok(new LoginResponse(
                tokens.accessToken(),
                "Signed in successfully."
        ));
    }

    @PostMapping("/refresh")
    public ResponseEntity<RefreshResponse> refresh(
            @RequestBody(required = false) RefreshTokenRequest body,
            HttpServletResponse response,
            HttpServletRequest request) {
        authRateLimitService.assertRefreshAllowed(request);
        String rawRefresh = authCookieService.resolveRefreshToken(request, body);
        if (rawRefresh == null || rawRefresh.isBlank()) {
            throw new BadCredentialsException("Invalid refresh token");
        }
        AuthTokens tokens = authService.refresh(rawRefresh);
        authCookieService.setRefreshTokenCookie(response, tokens.refreshToken());
        response.setHeader("X-AUTH-TOKEN", tokens.accessToken());
        return ResponseEntity.ok(new RefreshResponse(tokens.accessToken()));
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(
            @RequestBody(required = false) LogoutRequest body,
            HttpServletRequest request,
            HttpServletResponse response) {
        String rawRefresh = authCookieService.resolveRefreshToken(request, body);
        if (rawRefresh != null && !rawRefresh.isBlank()) {
            authService.revokeRefreshToken(rawRefresh);
        }
        authCookieService.clearRefreshTokenCookie(response);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/account")
    public ResponseEntity<Void> deleteAccount(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            HttpServletResponse response) {
        if (userDetails == null || userDetails.getUsername() == null || userDetails.getUsername().isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required.");
        }
        authService.deleteAccount(userDetails.getUsername());
        authCookieService.clearRefreshTokenCookie(response);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/test")
    public String test(){
        return "Hello";
    }
}
