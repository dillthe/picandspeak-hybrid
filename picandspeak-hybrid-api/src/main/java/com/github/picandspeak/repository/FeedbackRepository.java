package com.github.picandspeak.repository;

import com.github.picandspeak.repository.entity.Feedback;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface FeedbackRepository extends JpaRepository<Feedback, Long> {

    @Modifying(clearAutomatically = true)
    @Query("UPDATE Feedback f SET f.user = null WHERE f.user.userId = :userId")
    int clearUserByUserId(@Param("userId") Integer userId);
}
