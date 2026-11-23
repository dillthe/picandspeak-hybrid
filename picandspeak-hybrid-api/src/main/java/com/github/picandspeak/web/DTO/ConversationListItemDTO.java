package com.github.picandspeak.web.DTO;

import java.time.ZonedDateTime;

public record ConversationListItemDTO(
        String id,
        String title,
        ZonedDateTime lastUpdatedAt
) {
}
