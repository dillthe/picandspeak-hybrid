package com.github.picandspeak.web.DTO;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class SaveExchangeRequest {
    private String userMessage;
    private AiResponseDTO aiResponse;
    private boolean hadImage;
    /** ON_DEVICE | IN_CLOUD */
    private String inferenceSource;
}
