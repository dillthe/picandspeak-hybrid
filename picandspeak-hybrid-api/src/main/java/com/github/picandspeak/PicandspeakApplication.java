package com.github.picandspeak;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;

import com.github.picandspeak.config.AiUsageLimitProperties;
import com.github.picandspeak.config.AuthCookieProperties;

@SpringBootApplication
@EnableConfigurationProperties({AiUsageLimitProperties.class, AuthCookieProperties.class})
public class PicandspeakApplication {
	public static void main(String[] args) {
		SpringApplication.run(PicandspeakApplication.class, args);
	}

}
