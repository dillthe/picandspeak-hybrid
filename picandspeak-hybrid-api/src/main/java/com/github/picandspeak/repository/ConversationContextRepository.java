package com.github.picandspeak.repository;

import com.github.picandspeak.repository.entity.ConversationContext;
import com.github.picandspeak.web.DTO.ConversationListItemDTO;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ConversationContextRepository extends JpaRepository<ConversationContext, String> {
    Optional<ConversationContext> findByConversationIdAndUser_UserId(String conversationId, Integer userId);

    @Query("""
        SELECT new com.github.picandspeak.web.DTO.ConversationListItemDTO(
            c.conversationId,
            c.title,
            MAX(e.createdAt)
        )
        FROM ConversationContext c
        LEFT JOIN c.history e
        WHERE c.user.userId = :userId
        GROUP BY c.conversationId, c.title
        ORDER BY MAX(e.createdAt) DESC
    """)
    List<ConversationListItemDTO> findConversationListByUserId(@Param("userId") Integer userId);

}
