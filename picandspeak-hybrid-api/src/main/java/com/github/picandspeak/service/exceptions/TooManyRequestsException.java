package com.github.picandspeak.service.exceptions;

public class TooManyRequestsException extends RuntimeException {
    private final String code;

    public TooManyRequestsException(String message) {
        this("RATE_LIMIT", message);
    }

    public TooManyRequestsException(String code, String message) {
        super(message);
        this.code = code != null && !code.isBlank() ? code : "RATE_LIMIT";
    }

    public String getCode() {
        return code;
    }
}
