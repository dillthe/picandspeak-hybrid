package com.github.picandspeak.web.validation;

public final class PromptValidation {

    public static final int MAX_LENGTH = 2000;

    private PromptValidation() {}

    public static void validateOptional(String prompt) {
        if (prompt != null && prompt.length() > MAX_LENGTH) {
            throw new IllegalArgumentException(
                    "Message must be at most " + MAX_LENGTH + " characters."
            );
        }
    }
}
