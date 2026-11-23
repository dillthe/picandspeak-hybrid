package com.github.picandspeak.repository;

import com.github.picandspeak.repository.entity.UserEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface UserRepository extends JpaRepository<UserEntity, Integer> {
    Optional<UserEntity> findUserByUserName(String username);
    Optional<UserEntity> findUserByUserId(Integer userId);
}
