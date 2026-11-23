package com.github.picandspeak.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;
import lombok.Getter;

@Getter
@ConfigurationProperties(prefix = "limits.ai")
public class AiUsageLimitProperties {

    private final String dayBoundaryZone;
    private final int dailyExchanges;
    private final int dailyImageRequests;

    public AiUsageLimitProperties(
            @DefaultValue("GMT") String dayBoundaryZone,
            @DefaultValue("100") int dailyExchanges,
            @DefaultValue("10") int dailyImageRequests) {
        this.dayBoundaryZone = dayBoundaryZone;
        this.dailyExchanges = dailyExchanges;
        this.dailyImageRequests = dailyImageRequests;
    }
}
