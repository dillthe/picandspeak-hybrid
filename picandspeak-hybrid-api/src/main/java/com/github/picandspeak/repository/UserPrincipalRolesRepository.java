package com.github.picandspeak.repository;

import com.github.picandspeak.repository.entity.UserPrincipal;
import com.github.picandspeak.repository.entity.UserPrincipalRoles;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface UserPrincipalRolesRepository extends JpaRepository<UserPrincipalRoles, Integer> {

    void deleteByUserPrincipal(UserPrincipal userPrincipal);
}