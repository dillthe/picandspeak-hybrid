package com.github.picandspeak.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.github.picandspeak.repository.ConversationContextRepository;
import com.github.picandspeak.repository.ExchangeRepository;
import com.github.picandspeak.repository.UserRepository;
import com.github.picandspeak.repository.entity.ConversationContext;
import com.github.picandspeak.repository.entity.ExchangeEntity;
import com.github.picandspeak.repository.entity.UserEntity;
import com.github.picandspeak.service.exceptions.NotFoundException;
import com.github.picandspeak.service.mapper.ConversationContextMapper;
import com.github.picandspeak.web.DTO.AiResponseDTO;
import com.github.picandspeak.web.DTO.ConversationContextDTO;
import com.github.picandspeak.web.DTO.ConversationContextSummaryDTO;
import com.github.picandspeak.web.DTO.ConversationListItemDTO;
import com.github.picandspeak.web.DTO.SaveExchangeRequest;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

import java.time.ZonedDateTime;
import java.util.List;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class ConversationContextService {

    private final ConversationContextRepository conversationContextRepository;
    private final ExchangeRepository exchangeRepository;
    private final UserRepository userRepository;
    private final ObjectMapper objectMapper;
    private final AiUsageLimitService aiUsageLimitService;

    /**
     * Persist a client-generated first exchange and create the conversation.
     */
    @Transactional
    public ConversationContextSummaryDTO saveNewConversation(Integer userId, SaveExchangeRequest request) {
        validateSaveRequest(request);

        UserEntity user = userRepository.findUserByUserId(userId)
                .orElseThrow(() -> new UsernameNotFoundException("User Id " + userId + " not found"));

        aiUsageLimitService.assertWithinLimits(
                userId, request.isHadImage(), request.getInferenceSource());

        ConversationContext context = createNewContext(user);
        updateTitleIfEmpty(context, request.getAiResponse().getTitle());
        saveExchange(
                context,
                request.getUserMessage(),
                serializeAiResponseForStorage(request.getAiResponse()),
                request.isHadImage());

        log.info(
                "Saved new conversation id={}, hadImage={}, inferenceSource={}",
                context.getConversationId(),
                request.isHadImage(),
                request.getInferenceSource());

        return ConversationContextMapper.INSTANCE.ToSummaryDTO(context);
    }

    /**
     * Persist a client-generated exchange on an existing conversation.
     */
    @Transactional
    public ConversationContextSummaryDTO saveExchangeToConversation(
            Integer userId,
            String conversationId,
            SaveExchangeRequest request) {

        validateSaveRequest(request);

        ConversationContext context = conversationContextRepository
                .findByConversationIdAndUser_UserId(conversationId, userId)
                .orElseThrow(() -> new NotFoundException("Conversation Id doesn't exist"));

        aiUsageLimitService.assertWithinLimits(
                userId, request.isHadImage(), request.getInferenceSource());

        updateTitleIfEmpty(context, request.getAiResponse().getTitle());
        saveExchange(
                context,
                request.getUserMessage(),
                serializeAiResponseForStorage(request.getAiResponse()),
                request.isHadImage());

        log.info(
                "Saved exchange conversationId={}, hadImage={}, inferenceSource={}",
                conversationId,
                request.isHadImage(),
                request.getInferenceSource());

        return ConversationContextMapper.INSTANCE.ToSummaryDTO(context);
    }

    public ConversationContextDTO getConversations(Integer userId, String conversationId) {
        ConversationContext conversationContext = conversationContextRepository
                .findByConversationIdAndUser_UserId(conversationId, userId)
                .orElseThrow(() -> new NotFoundException("Conversation Id doesn't exist"));

        return ConversationContextMapper.INSTANCE.ConversationContextEntityToDTO(conversationContext);
    }

    public List<ConversationListItemDTO> getConversationListByUserId(Integer userId) {
        return conversationContextRepository.findConversationListByUserId(userId);
    }

    @Transactional
    public ConversationContextDTO deleteConversation(Integer userId, String conversationId) {
        ConversationContext conversationContext = conversationContextRepository
                .findByConversationIdAndUser_UserId(conversationId, userId)
                .orElseThrow(() -> new NotFoundException("Conversation Id doesn't exist"));

        conversationContextRepository.delete(conversationContext);
        return ConversationContextMapper.INSTANCE.ConversationContextEntityToDTO(conversationContext);
    }

    private void validateSaveRequest(SaveExchangeRequest request) {
        if (request == null || request.getAiResponse() == null) {
            throw new IllegalArgumentException("aiResponse is required");
        }
        validateAiResponseShape(request.getAiResponse());
    }

    private void validateAiResponseShape(AiResponseDTO aiResponse) {
        boolean hasLines = aiResponse.getLines() != null && !aiResponse.getLines().isEmpty();
        boolean hasPlain = aiResponse.getResponse() != null && !aiResponse.getResponse().isBlank();
        if (!hasLines && !hasPlain) {
            throw new IllegalArgumentException("aiResponse must include lines or response");
        }
    }

    private ConversationContext createNewContext(UserEntity user) {
        ConversationContext context = new ConversationContext();
        context.setConversationId(UUID.randomUUID().toString());
        context.setUser(user);
        return conversationContextRepository.save(context);
    }

    private void updateTitleIfEmpty(ConversationContext context, String newTitle) {
        if (context.getTitle() == null || context.getTitle().isBlank()) {
            context.setTitle(newTitle);
        }
    }

    private void saveExchange(ConversationContext context, String userMessage, String aiResponse, boolean hadImage) {
        ExchangeEntity exchangeEntity = ExchangeEntity.builder()
                .conversationContext(context)
                .userMessage(userMessage != null && !userMessage.isBlank() ? userMessage : "Describe this picture")
                .aiResponse(aiResponse)
                .hadImage(hadImage)
                .createdAt(ZonedDateTime.now())
                .build();

        context.getHistory().add(exchangeEntity);
        exchangeRepository.save(exchangeEntity);
    }

    private String serializeAiResponseForStorage(AiResponseDTO aiResponseDTO) {
        if (aiResponseDTO == null) {
            return "";
        }

        try {
            if (aiResponseDTO.getLines() != null && !aiResponseDTO.getLines().isEmpty()) {
                return objectMapper.writeValueAsString(aiResponseDTO);
            }
        } catch (Exception e) {
            log.warn("Failed to serialize AI lines response. Falling back to plain response.", e);
        }

        return aiResponseDTO.getResponse() != null ? aiResponseDTO.getResponse() : "";
    }
}
