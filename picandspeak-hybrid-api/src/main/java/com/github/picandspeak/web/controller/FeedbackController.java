package com.github.picandspeak.web.controller;

import com.github.picandspeak.security.CustomUserDetails;
import com.github.picandspeak.service.AuthRateLimitService;
import com.github.picandspeak.service.FeedbackService;
import com.github.picandspeak.web.DTO.FeedbackRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequiredArgsConstructor
@Validated
@RequestMapping("/api/feedback")
public class FeedbackController {

    private final FeedbackService feedbackService;
    private final AuthRateLimitService authRateLimitService;

    @PostMapping
    public ResponseEntity<Void> submit(
            @AuthenticationPrincipal CustomUserDetails userDetails,
            @Valid @RequestBody FeedbackRequest request) {
        if (userDetails == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required.");
        }
        authRateLimitService.assertFeedbackAllowed(userDetails.getUserId());
        feedbackService.submit(userDetails.getUserId(), request.getMessage());
        return ResponseEntity.noContent().build();
    }
}
