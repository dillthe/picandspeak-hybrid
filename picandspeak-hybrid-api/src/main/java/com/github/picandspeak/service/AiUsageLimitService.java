package com.github.picandspeak.service;

import com.github.picandspeak.config.AiUsageLimitProperties;
import com.github.picandspeak.repository.ExchangeRepository;
import com.github.picandspeak.service.exceptions.TooManyRequestsException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.DateTimeException;
import java.time.ZoneId;
import java.time.ZonedDateTime;

@Service
@RequiredArgsConstructor
public class AiUsageLimitService {

    private final AiUsageLimitProperties properties;
    private final ExchangeRepository exchangeRepository;

    /**
     * Cloud AI cost limits only. ON_DEVICE skips all quotas; hadImage is unchanged for storage.
     */
    public void assertWithinLimits(Integer userId, boolean hasNewImage, String inferenceSource) {
        if (isOnDevice(inferenceSource)) {
            return;
        }

        int exchangeCap = properties.getDailyExchanges();
        int imageCap = properties.getDailyImageRequests();
        if (exchangeCap <= 0 && (imageCap <= 0 || !hasNewImage)) {
            return;
        }

        ZonedDateTime since = startOfConfiguredDay();

        if (exchangeCap > 0) {
            long used = exchangeRepository.countByUserIdSince(userId, since);
            if (used >= exchangeCap) {
                throw new TooManyRequestsException(
                        "USAGE_LIMIT",
                        "You have used all conversations for today. Please try again tomorrow.");
            }
        }

        if (hasNewImage && imageCap > 0) {
            long imagesUsed = exchangeRepository.countImageExchangesByUserIdSince(userId, since);
            if (imagesUsed >= imageCap) {
                throw new TooManyRequestsException(
                        "IMAGE_USAGE_LIMIT",
                        "You have used all photo uploads for today. Please try again tomorrow.");
            }
        }
    }

    private static boolean isOnDevice(String inferenceSource) {
        if (inferenceSource == null || inferenceSource.isBlank()) {
            return false;
        }
        return "ON_DEVICE".equalsIgnoreCase(inferenceSource.trim());
    }

    private ZonedDateTime startOfConfiguredDay() {
        ZoneId zone;
        try {
            zone = ZoneId.of(properties.getDayBoundaryZone());
        } catch (DateTimeException e) {
            zone = ZoneId.of("UTC");
        }
        return ZonedDateTime.now(zone).toLocalDate().atStartOfDay(zone);
    }
}
