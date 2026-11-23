package com.github.picandspeak.service;

import com.github.picandspeak.repository.RolesRepository;
import com.github.picandspeak.repository.UserPrincipalRolesRepository;
import com.github.picandspeak.repository.UserRepository;
import com.github.picandspeak.repository.entity.Roles;
import com.github.picandspeak.repository.entity.UserEntity;
import com.github.picandspeak.repository.entity.UserPrincipal;
import com.github.picandspeak.repository.entity.UserPrincipalRoles;
import com.github.picandspeak.service.exceptions.NotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class AuthServiceHelper {
    private final UserRepository userRepository;
    private final RolesRepository rolesRepository;
    private final PasswordEncoder passwordEncoder;
    private final UserPrincipalRolesRepository userPrincipalRolesRepository;

    public UserEntity findOrCreateUser(String username) {
        return userRepository.findUserByUserName(username)
                .orElseGet(() -> userRepository.save(
                        UserEntity.builder()
                                .userName(username)
                                .build()
                ));
    }

    public Roles getRoleUser() {
        return rolesRepository.findByName("ROLE_USER")
                .orElseThrow(() -> new NotFoundException(
                        "필수 Role 'ROLE_USER'가 DB에 존재하지 않습니다. DB 초기화를 확인하세요."
                ));
    }

    public String encodePassword(String rawPassword) {
        return passwordEncoder.encode(rawPassword);
    }

    public UserPrincipal createUserPrincipal(String email, String hashedPassword, UserEntity user) {
        return UserPrincipal.builder()
                .email(email)
                .user(user)
                .password(hashedPassword)
                .emailVerified(false)
                .emailVerifiedAt(null)
                .build();
    }

    public void saveUserRole(UserPrincipal userPrincipal, Roles role) {
        userPrincipalRolesRepository.save(
                UserPrincipalRoles.builder()
                        .roles(role)
                        .userPrincipal(userPrincipal)
                        .build()
        );
    }


}