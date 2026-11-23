package com.github.picandspeak.repository;

import com.github.picandspeak.repository.entity.ExchangeEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.ZonedDateTime;

@Repository
public interface ExchangeRepository extends JpaRepository<ExchangeEntity, Long> {

    @Query("""
            SELECT COUNT(e) FROM ExchangeEntity e
            WHERE e.conversationContext.user.userId = :userId
              AND e.createdAt >= :since
            """)
    long countByUserIdSince(@Param("userId") Integer userId, @Param("since") ZonedDateTime since);

    @Query("""
            SELECT COUNT(e) FROM ExchangeEntity e
            WHERE e.conversationContext.user.userId = :userId
              AND e.hadImage = true
              AND e.createdAt >= :since
            """)
    long countImageExchangesByUserIdSince(@Param("userId") Integer userId, @Param("since") ZonedDateTime since);
}
