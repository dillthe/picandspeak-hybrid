package com.github.picandspeak.web.DTO;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.fasterxml.jackson.databind.PropertyNamingStrategies;
import com.fasterxml.jackson.databind.annotation.JsonNaming;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.time.ZonedDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
@JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
public class ExchangeDTO {
    private Long exchangeId;
    private String userMessage;
    private String aiResponse;
    private Boolean hadImage;
    @JsonFormat(shape = JsonFormat.Shape.STRING, pattern = "yyyy-MM-dd HH:mm:ss z", timezone = "America/New_York") // 타임존명시
    private ZonedDateTime createdAt;

    @Override
    public String toString() {
        return "ExchangeDTO{" + System.lineSeparator() +
                "  exchangeId=" + exchangeId + "," + System.lineSeparator() +
                "  userMessage=" + userMessage + "," + System.lineSeparator() +
                "  aiResponse=" + System.lineSeparator() + aiResponse + System.lineSeparator() +
                "}";
    }


}
