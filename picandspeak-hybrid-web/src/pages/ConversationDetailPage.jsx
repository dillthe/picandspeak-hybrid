import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  getFullConversation,
  addExchangeToConversation,
  rememberConversationLocally,
  rememberExchangeLocally,
} from '../api/conversationService';
import { getCachedFullConversation } from '../api/conversationCache';
import { getAiResponseDisplayPlan } from '../utils/aiResponseDisplay';
import { renderFormattedAiText } from '../utils/aiTextFormatting';
import { getSpeechVoiceOptions, pickPreferredSpeechVoice } from '../utils/speechVoices';
import { getSpeechVoices, isSpeechSupported } from '../utils/speechTts';
import {
  AGE_OPTIONS,
  COMPLEXITY_OPTIONS,
  DEFAULT_PROMPT_AGE,
  DEFAULT_PROMPT_COMPLEXITY,
  buildPromptLevelKey,
} from '../constants/promptLevels';
import { MAX_PROMPT_LENGTH } from '../constants/inputLimits';
import { useImageAttachment } from '../hooks/useImageAttachment';
import ConversationComposer from '../components/ConversationComposer';
import { AttachIcon, ReadChecksIcon, RemoveIcon, SendIcon } from '../components/icons';
import { getLang, getPromptPlaceholder } from '../utils/language';
import { resolveError } from '../utils/errorMessages';
import { buildChatUserMessage } from '../utils/chatUserMessage';
import './ConversationDetailPage.css';

function formatMessageTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function ConversationDetailPage() {
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const [conversation, setConversation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [userInput, setUserInput] = useState('');
  const [selectedAge, setSelectedAge] = useState(String(DEFAULT_PROMPT_AGE));
  const [selectedComplexity, setSelectedComplexity] = useState(DEFAULT_PROMPT_COMPLEXITY);
  const selectedLevel = useMemo(
    () => buildPromptLevelKey(selectedAge, selectedComplexity),
    [selectedAge, selectedComplexity]
  );
  const [availableVoices, setAvailableVoices] = useState([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState('');
  const [expandedStructuredKoKey, setExpandedStructuredKoKey] = useState(null);
  const messagesEndRef = useRef(null);
  const chatContainerRef = useRef(null);
  
  const speechSupported = isSpeechSupported();
  const {
    selectedImage,
    imagePreview,
    compressedImageFile,
    isProcessingImage,
    pickImageAttachment,
    clearImageAttachment,
  } = useImageAttachment({
    onError: (err) => {
      setError(resolveError(err, 'IMAGE_PROCESS_ERROR'));
      console.error('Image pick/compress error:', err);
    },
  });

  const toggleStructuredKo = useCallback((key) => {
    setExpandedStructuredKoKey((prev) => (prev === key ? null : key));
  }, []);

  const mapLastExchangeToUi = useCallback((exchange) => {
    if (!exchange) return null;
    const hadImage = Boolean(exchange.had_image || exchange.hadImage);
    return {
      exchange_id: exchange.exchange_id ?? exchange.exchangeId ?? `temp-${Date.now()}`,
      user_message: exchange.user_message ?? exchange.userMessage ?? '',
      ai_response: exchange.ai_response ?? exchange.aiResponse ?? '',
      created_at: exchange.created_at ?? exchange.createdAt ?? new Date().toISOString(),
      had_image: hadImage,
    };
  }, []);

  useEffect(() => {
    loadConversation();
  }, [conversationId]);

  useEffect(() => {
    if (!error) return undefined;
    const timer = setTimeout(() => setError(''), 4000);
    return () => clearTimeout(timer);
  }, [error]);

  useEffect(() => {
    setExpandedStructuredKoKey(null);
  }, [conversationId]);

  // 보이스 로딩 (웹 + 네이티브 TTS)
  useEffect(() => {
    if (!speechSupported) return;

    let cancelled = false;
    const loadVoices = async () => {
      try {
        const voices = await getSpeechVoices();
        if (!cancelled) setAvailableVoices(voices);
      } catch (err) {
        console.error('Failed to load speech voices:', err);
      }
    };

    loadVoices();
    const retryTimerA = window.setTimeout(loadVoices, 300);
    const retryTimerB = window.setTimeout(loadVoices, 1200);
    const onVoicesChanged = () => {
      loadVoices();
    };
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.addEventListener('voiceschanged', onVoicesChanged);
    }
    window.addEventListener('focus', onVoicesChanged);
    document.addEventListener('visibilitychange', onVoicesChanged);
    return () => {
      cancelled = true;
      window.clearTimeout(retryTimerA);
      window.clearTimeout(retryTimerB);
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.removeEventListener('voiceschanged', onVoicesChanged);
      }
      window.removeEventListener('focus', onVoicesChanged);
      document.removeEventListener('visibilitychange', onVoicesChanged);
    };
  }, [speechSupported]);

  const finalVoices = availableVoices;
  const preferredVoice = pickPreferredSpeechVoice(finalVoices);
  const voiceSelectOptions = getSpeechVoiceOptions(finalVoices);

  // 기본 보이스 자동 선택 (en-US 우선)
  useEffect(() => {
    if (!finalVoices.length) return;
    const selectedExists = finalVoices.some((voice) => voice.voiceURI === selectedVoiceURI);
    if (selectedExists) return;

    // 미국 영어(en-US) Google 보이스를 1순위로 선택
    setSelectedVoiceURI((preferredVoice || finalVoices[0]).voiceURI);
  }, [finalVoices, preferredVoice, selectedVoiceURI]);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [conversation, scrollToBottom]);

  const loadConversation = useCallback(async (showLoading = true) => {
    if (!conversationId) return;

    if (String(conversationId).startsWith('local-')) {
      const cached = getCachedFullConversation(conversationId);
      if (cached) {
        setConversation(cached);
        setError('');
      } else {
        setConversation(null);
        setError(resolveError({ code: 'OFFLINE_NO_CACHE' }, 'LOAD_CONVERSATION_FAILED'));
      }
      setLoading(false);
      return;
    }

    try {
      if (showLoading) {
        setLoading(true);
      }
      const data = await getFullConversation(conversationId);
      setConversation(data);
      setError('');
    } catch (err) {
      setConversation(null);
      setError(resolveError(err, 'LOAD_CONVERSATION_FAILED'));
    } finally {
      if (showLoading) {
        setLoading(false);
      }
    }
  }, [conversationId]);

  const handlePickImage = useCallback(async () => {
    setError('');
    await pickImageAttachment();
  }, [pickImageAttachment]);

  const handleSendMessage = useCallback(async () => {
    const prompt = userInput.trim() || null;
    const level = selectedLevel || null;
    const hasImage = Boolean(selectedImage || compressedImageFile);
    const currentUserMessage = buildChatUserMessage({ prompt, hasImage });

    const tempExchange = {
      exchange_id: `temp-${Date.now()}`,
      user_message: currentUserMessage,
      ai_response: null,
      created_at: new Date().toISOString(),
      had_image: hasImage,
    };

    setConversation(prev => ({
      ...prev,
      history: [...(prev?.history || []), tempExchange]
    }));

    setTimeout(() => scrollToBottom(), 100);

    try {
      setUploading(true);
      setError('');

      const addExchangeResult = await addExchangeToConversation(
        conversationId,
        compressedImageFile || null,
        prompt,
        level,
        getLang(),
        conversation?.history || []
      );

      const latestExchange = addExchangeResult?.last_exchange?.[0];
      if (latestExchange) {
        const mappedExchange = {
          ...mapLastExchangeToUi(latestExchange),
          user_message: latestExchange.user_message || currentUserMessage,
        };
        setConversation((prev) => {
          const previousHistory = prev?.history || [];
          const next = {
            ...prev,
            conversation_id: prev?.conversation_id || conversationId,
            history: previousHistory.map((ex) =>
              ex.exchange_id === tempExchange.exchange_id ? mappedExchange : ex
            ),
          };
          queueMicrotask(() => {
            rememberConversationLocally(next, { listTitle: next.title });
            rememberExchangeLocally(conversationId, mappedExchange);
          });
          return next;
        });
        setError('');
      }

      setUserInput('');
      clearImageAttachment();
      void addExchangeResult?.savePromise?.catch((err) => {
        console.warn('Background exchange save failed/queued:', err);
      });
    } catch (err) {
      setConversation(prev => ({
        ...prev,
        history: prev?.history?.filter(ex => ex.exchange_id !== tempExchange.exchange_id) || []
      }));
      setError(resolveError(err, 'SEND_FAILED'));
    } finally {
      setUploading(false);
      setTimeout(() => scrollToBottom(), 100);
    }
  }, [conversationId, userInput, selectedLevel, compressedImageFile, scrollToBottom, mapLastExchangeToUi, selectedImage, clearImageAttachment, conversation]);

  const handleRemoveImage = useCallback(() => {
    clearImageAttachment();
  }, [clearImageAttachment]);

  const formatAIResponse = useCallback((text) => {
    return renderFormattedAiText(text);
  }, []);

  const detailFooter = (
    <div className="level-selector-row">
      <div className="level-selector-wrapper">
        <label htmlFor="age-select-detail" className="level-selector-label">Age:</label>
        <select
          id="age-select-detail"
          value={selectedAge}
          onChange={(e) => setSelectedAge(e.target.value)}
          className="level-selector"
          disabled={uploading}
        >
          {AGE_OPTIONS.map((age) => (
            <option key={age.value} value={age.value}>
              {age.label}
            </option>
          ))}
        </select>
      </div>
      <div className="level-selector-wrapper">
        <label htmlFor="complexity-select-detail" className="level-selector-label">Style:</label>
        <select
          id="complexity-select-detail"
          value={selectedComplexity}
          onChange={(e) => setSelectedComplexity(e.target.value)}
          className="level-selector"
          disabled={uploading}
        >
          {COMPLEXITY_OPTIONS.map((style) => (
            <option key={style.value} value={style.value}>
              {style.label}
            </option>
          ))}
        </select>
      </div>
      <div className="voice-selector-wrapper">
        <label htmlFor="voice-select-detail" className="level-selector-label">Voice:</label>
        <select
          id="voice-select-detail"
          value={selectedVoiceURI}
          onChange={(e) => setSelectedVoiceURI(e.target.value)}
          className="voice-selector"
          disabled={uploading || !speechSupported}
        >
          {voiceSelectOptions.length === 0 ? (
            <option value="">No voices</option>
          ) : (
            voiceSelectOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))
          )}
        </select>
      </div>
      <p className="help-text">Ctrl+Enter to send</p>
    </div>
  );

  const renderAIResponse = useCallback(
    (text, exchangeKey) => {
      const plan = getAiResponseDisplayPlan(text);
      if (plan.kind !== 'bilingual') {
        return formatAIResponse(plan.text);
      }

      return (
        <div className="ai-bilingual-block">
          {plan.lines.map((line, idx) => {
            const koKey = `${exchangeKey}-${idx}`;
            const open = expandedStructuredKoKey === koKey;
            return (
              <div key={koKey} className="ai-bilingual-line">
                {line.en && line.ko && (
                  <button
                    type="button"
                    className={`ai-bilingual-en ai-bilingual-en--clickable ${open ? 'is-open' : ''}`}
                    onClick={() => toggleStructuredKo(koKey)}
                    aria-expanded={open}
                    aria-label={open ? 'Hide explanation' : 'Show explanation'}
                  >
                    <span className="ai-bilingual-en-highlight">{line.en}</span>
                  </button>
                )}
                {line.en && !line.ko && (
                  <span className="ai-bilingual-en">
                    <span className="ai-bilingual-en-highlight">{line.en}</span>
                  </span>
                )}
                {line.ko && open && <p className="ai-bilingual-ko">{line.ko}</p>}
              </div>
            );
          })}
        </div>
      );
    },
    [expandedStructuredKoKey, formatAIResponse, toggleStructuredKo]
  );

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="loading-spinner-large"></div>
      </div>
    );
  }

  if (!conversation) {
    return (
      <div className="not-found-container">
        <div className="not-found-content">
          <p className="not-found-text">Conversation not found.</p>
          <button onClick={() => navigate('/conversations')} className="btn-primary">
            Back to List
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="conversation-detail-container">
      {/* Header */}
      <header className="detail-header">
        <div className="detail-header-content">
          <div className="detail-header-row">
            <div className="detail-header-left">
              <button
                onClick={() => navigate('/conversations')}
                className="back-button"
              >
                <svg className="icon-lg" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              <h1 className="detail-header-title">Picandspeak</h1>
            </div>
          </div>
        </div>
      </header>

      {/* Error Message */}
      {error && (
        <div className="error-message-wrapper">
          <div className="error-message-box">
            {error}
          </div>
        </div>
      )}

      {/* Messages Container */}
      <div 
        ref={chatContainerRef}
        className="messages-container chat-pastel-surface"
      >
        <div className="messages-wrapper">
          {conversation?.history && conversation.history.length > 0 ? (
            conversation.history.map((exchange) => (
              <div key={exchange.exchange_id} className="message-exchange">
                {/* User Message */}
                {exchange.user_message && (
                  <div className="user-message-wrapper">
                    <div className="user-message-content">
                      <div className="user-message-bubble">
                        <p className="user-message-text">{exchange.user_message}</p>
                      </div>
                      {exchange.created_at && (
                        <div className="chat-user-meta">
                          <span className="user-message-time">
                            {formatMessageTime(exchange.created_at)}
                          </span>
                          <span className="chat-read-checks" aria-hidden="true">
                            <ReadChecksIcon />
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                )}
                
                {/* AI Response */}
                {exchange.ai_response ? (
                  <div className="ai-message-wrapper">
                    <div className="ai-avatar" aria-hidden="true">
                      <span className="ai-avatar-text">AI</span>
                    </div>
                    <div className="ai-message-content">
                      <div className="ai-message-bubble">
                        <div className="ai-message-text">
                          {renderAIResponse(exchange.ai_response, exchange.exchange_id)}
                        </div>
                      </div>
                    </div>
                    {exchange.created_at && (
                      <span className="ai-message-time">
                        {formatMessageTime(exchange.created_at)}
                      </span>
                    )}
                  </div>
                ) : (
                  <div className="ai-message-wrapper">
                    <div className="ai-avatar" aria-hidden="true">
                      <span className="ai-avatar-text">AI</span>
                    </div>
                    <div className="ai-message-content">
                      <div className="loading-bubble">
                        <div className="loading-content">
                          <div className="loading-spinner"></div>
                          <span className="loading-text">AI is generating a response...</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))
          ) : (
            <div className="empty-state-container">
              <div className="empty-state-content">
                <div className="empty-state-emoji">📚</div>
                <p className="empty-state-title">Start your English learning!</p>
                <p className="empty-state-subtitle">Select an image and start the conversation.</p>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
      </div>

      <ConversationComposer
        imagePreview={imagePreview}
        onRemoveImage={handleRemoveImage}
        removeIcon={<RemoveIcon />}
        uploading={uploading}
        isProcessingImage={isProcessingImage}
        onPickImage={handlePickImage}
        attachIcon={<AttachIcon />}
        userInput={userInput}
        onUserInputChange={setUserInput}
        placeholder={getPromptPlaceholder()}
        maxLength={MAX_PROMPT_LENGTH}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && e.ctrlKey) {
            handleSendMessage();
          }
        }}
        onSend={handleSendMessage}
        sendDisabled={uploading}
        sendContent={uploading ? <div className="send-button-spinner"></div> : <SendIcon />}
        footer={detailFooter}
      />
    </div>
  );
}

export default ConversationDetailPage;