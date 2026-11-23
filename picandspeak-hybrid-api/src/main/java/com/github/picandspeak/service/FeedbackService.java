package com.github.picandspeak.service;

import com.github.picandspeak.repository.FeedbackRepository;
import com.github.picandspeak.repository.UserRepository;
import com.github.picandspeak.repository.entity.Feedback;
import com.github.picandspeak.repository.entity.UserEntity;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

import java.time.ZonedDateTime;

@Slf4j
@Service
@RequiredArgsConstructor
public class FeedbackService {

    private final FeedbackRepository feedbackRepository;
    private final UserRepository userRepository;

    @Transactional
    public void submit(Integer userId, String message) {
        UserEntity user = userRepository.findUserByUserId(userId)
                .orElseThrow(() -> new UsernameNotFoundException("User Id " + userId + " not found"));

        String trimmed = message == null ? "" : message.trim();
        Feedback feedback = Feedback.builder()
                .message(trimmed)
                .user(user)
                .createdAt(ZonedDateTime.now())
                .build();

        feedbackRepository.save(feedback);
        log.info("Saved feedback from userId={}", userId);
    }
}
