package com.github.picandspeak.repository;

import com.github.picandspeak.repository.entity.RefreshToken;
import com.github.picandspeak.repository.entity.UserPrincipal;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface RefreshTokenRepository extends JpaRepository<RefreshToken, Long> {

    Optional<RefreshToken> findByTokenHash(String tokenHash);

    void deleteByTokenHash(String tokenHash);

    void deleteByUserPrincipal(UserPrincipal userPrincipal);
}
