package com.github.picandspeak.web.controller;

import com.github.picandspeak.security.CustomUserDetails;
import com.github.picandspeak.service.ConversationContextService;
import com.github.picandspeak.web.DTO.ConversationContextDTO;
import com.github.picandspeak.web.DTO.ConversationContextSummaryDTO;
import com.github.picandspeak.web.DTO.ConversationListItemDTO;
import com.github.picandspeak.web.DTO.SaveExchangeRequest;
import com.github.picandspeak.web.validation.PromptValidation;
import io.swagger.v3.oas.annotations.Operation;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequiredArgsConstructor
@Slf4j
@RequestMapping("/api/conversations")
public class ConversationContextController {

    private final ConversationContextService conversationContextService;

    @Operation(summary = "Save a new conversation with client-generated AI result (no AI call)")
    @PostMapping
    public ResponseEntity<ConversationContextSummaryDTO> saveNewConversation(
            @AuthenticationPrincipal CustomUserDetails customUserDetails,
            @RequestBody SaveExchangeRequest request) {

        PromptValidation.validateOptional(request != null ? request.getUserMessage() : null);

        log.info("Save new conversation: userId={}, hadImage={}, inferenceSource={}",
                customUserDetails.getUserId(),
                request != null && request.isHadImage(),
                request != null ? request.getInferenceSource() : null);

        ConversationContextSummaryDTO result = conversationContextService.saveNewConversation(
                customUserDetails.getUserId(),
                request
        );
        return ResponseEntity.ok(result);
    }

    @Operation(summary = "Save an exchange with client-generated AI result (no AI call)")
    @PostMapping("/{conversationId}/exchanges")
    public ResponseEntity<ConversationContextSummaryDTO> saveExchange(
            @AuthenticationPrincipal CustomUserDetails customUserDetails,
            @PathVariable String conversationId,
            @RequestBody SaveExchangeRequest request) {

        PromptValidation.validateOptional(request != null ? request.getUserMessage() : null);

        log.info("Save exchange: conversationId={}, userId={}, hadImage={}, inferenceSource={}",
                conversationId,
                customUserDetails.getUserId(),
                request != null && request.isHadImage(),
                request != null ? request.getInferenceSource() : null);

        ConversationContextSummaryDTO result = conversationContextService.saveExchangeToConversation(
                customUserDetails.getUserId(),
                conversationId,
                request
        );
        return ResponseEntity.ok(result);
    }

    @Operation(summary = "로그인한 사용자 정보로 ConversationId에 해당하는 대화 내용을 조회")
    @GetMapping("/{conversationId}/full")
    public ConversationContextDTO getFullConversations(
            @AuthenticationPrincipal CustomUserDetails customUserDetails,
            @PathVariable String conversationId) {
        Integer userId = customUserDetails.getUserId();
        return conversationContextService.getConversations(userId, conversationId);
    }

    @Operation(summary = "로그인한 사용자 대화 목록 조회")
    @GetMapping
    public List<ConversationListItemDTO> getConversationList(
            @AuthenticationPrincipal CustomUserDetails customUserDetails) {
        Integer userId = customUserDetails.getUserId();
        return conversationContextService.getConversationListByUserId(userId);
    }

    @Operation(summary = "로그인한 사용자 정보로 ConversationId를 삭제하기")
    @DeleteMapping("/{conversationId}")
    public ConversationContextDTO deleteConversation(
            @AuthenticationPrincipal CustomUserDetails customUserDetails,
            @PathVariable String conversationId) {
        Integer userId = customUserDetails.getUserId();
        return conversationContextService.deleteConversation(userId, conversationId);
    }
}
