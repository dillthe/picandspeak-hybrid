package com.github.picandspeak.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;

@Getter
@Setter
@ConfigurationProperties(prefix = "auth.cookie")
public class AuthCookieProperties {

    private String refreshName = "picandspeak_refresh_token";
 private String path = "/api";

    private boolean secure = false;

    private String sameSite = "Lax";
}
