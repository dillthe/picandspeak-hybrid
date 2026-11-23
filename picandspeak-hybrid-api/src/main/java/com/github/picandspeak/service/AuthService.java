package com.github.picandspeak.service;

import com.github.picandspeak.config.security.JwtTokenProvider;
import com.github.picandspeak.repository.FeedbackRepository;
import com.github.picandspeak.repository.UserPrincipalRepository;
import com.github.picandspeak.repository.UserPrincipalRolesRepository;
import com.github.picandspeak.repository.UserRepository;
import com.github.picandspeak.repository.entity.Roles;
import com.github.picandspeak.repository.entity.UserEntity;
import com.github.picandspeak.repository.entity.UserPrincipal;
import com.github.picandspeak.repository.entity.UserPrincipalRoles;
import com.github.picandspeak.service.exceptions.ConflictException;
import com.github.picandspeak.service.exceptions.NotFoundException;
import com.github.picandspeak.web.DTO.auth.Login;
import com.github.picandspeak.web.DTO.auth.SignUp;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.apache.commons.validator.routines.EmailValidator;

import java.util.List;
import java.util.stream.Collectors;


@Service
@Slf4j
@RequiredArgsConstructor
public class AuthService {
    private final UserPrincipalRepository userPrincipalRepository;
    private final UserPrincipalRolesRepository userPrincipalRolesRepository;
    private final UserRepository userRepository;
    private final FeedbackRepository feedbackRepository;
    private final AuthServiceHelper helper;
    private final AuthenticationManager authenticationManager;
    private final JwtTokenProvider jwtTokenProvider;
    private final RefreshTokenService refreshTokenService;
    private final AuthRateLimitService authRateLimitService;

    @Transactional
    public boolean signUp(SignUp signUpRequest) {
        String email = signUpRequest.getEmail();
        String password = signUpRequest.getPassword();
        String username = signUpRequest.getName();

        if (!EmailValidator.getInstance().isValid(email)) {
            throw new IllegalArgumentException("Invalid email address");
        }

        String hashedPassword = helper.encodePassword(password);

        // 이메일 중복 확인
        if (userPrincipalRepository.existsByEmail(email)){
            throw new ConflictException("Email already exists");
    }

        // UserEntity 생성 or 조회
        UserEntity userFound = helper.findOrCreateUser(username);

        // Role 조회
        Roles roleUser = helper.getRoleUser();

        // UserPrincipal 생성 & 저장
        UserPrincipal userPrincipal = helper.createUserPrincipal(email, hashedPassword, userFound);
        userPrincipalRepository.save(userPrincipal);

        // 권한 저장
        helper.saveUserRole(userPrincipal, roleUser);

        return true;
    }

    @Transactional
    public AuthTokens login(Login loginRequest) {

        String email = loginRequest.getEmail();
        String password = loginRequest.getPassword();

        if (!EmailValidator.getInstance().isValid(email)) {
            throw new ConflictException("Invalid email address");
        }

        try {
            Authentication authentication = authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(email, password)
            );
            SecurityContextHolder.getContext()
                    .setAuthentication(authentication);
            authRateLimitService.clearLoginFailures(email);

            UserPrincipal userPrincipal = userPrincipalRepository.findByEmailFetchJoin(email)
                    .orElseThrow(() -> new NotFoundException("UserPrincipal을 찾을 수 없습니다."));

            List<String> roles = userPrincipal.getUserPrincipalRoles()
                    .stream()
                    .map(UserPrincipalRoles::getRoles)
                    .map(Roles::getName)
                    .collect(Collectors.toList());

            String accessToken = jwtTokenProvider.createToken(email, roles);
            String refreshToken = refreshTokenService.issue(userPrincipal);
            return new AuthTokens(accessToken, refreshToken);
        } catch (AuthenticationException e) {
            authRateLimitService.recordLoginFailure(email);
            log.warn("Login failed for email {}", email);
            throw new BadCredentialsException("Email or password is incorrect.");
        }
    }

    @Transactional
    public AuthTokens refresh(String rawRefreshToken) {
        UserPrincipal consumedUser = refreshTokenService.consumeAndReissue(rawRefreshToken);
        UserPrincipal userPrincipal = userPrincipalRepository.findByEmailFetchJoin(consumedUser.getEmail())
                .orElseThrow(() -> new BadCredentialsException("Invalid refresh token"));

        List<String> roles = userPrincipal.getUserPrincipalRoles()
                .stream()
                .map(UserPrincipalRoles::getRoles)
                .map(Roles::getName)
                .collect(Collectors.toList());

        String accessToken = jwtTokenProvider.createToken(userPrincipal.getEmail(), roles);
        String refreshToken = refreshTokenService.issue(userPrincipal);
        return new AuthTokens(accessToken, refreshToken);
    }

    @Transactional
    public void revokeRefreshToken(String rawRefreshToken) {
        refreshTokenService.revokeByRawToken(rawRefreshToken);
    }

    @Transactional
    public void deleteAccount(String email) {
        UserPrincipal userPrincipal = userPrincipalRepository.findByEmailFetchJoin(email)
                .orElseThrow(() -> new NotFoundException("UserPrincipal을 찾을 수 없습니다."));

        UserEntity user = userPrincipal.getUser();
        Integer userId = user != null ? user.getUserId() : null;
        boolean soleOwnerOfUser = userId != null
                && userPrincipalRepository.countByUser_UserId(userId) <= 1;

        refreshTokenService.revokeAllForPrincipal(userPrincipal);
        userPrincipalRolesRepository.deleteByUserPrincipal(userPrincipal);
        userPrincipalRepository.delete(userPrincipal);

        if (soleOwnerOfUser) {
            feedbackRepository.clearUserByUserId(userId);
            if (user.getConversations() != null) {
                user.getConversations().size();
            }
            userRepository.delete(user);
        }

        SecurityContextHolder.clearContext();
        log.info("Deleted account for email {}", email);
    }
}

