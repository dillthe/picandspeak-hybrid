import { useState, useEffect, useRef, Fragment, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { deleteAccount, logout } from '../api/authService';
import {
  getConversationList,
  createConversationFromImage,
  getFullConversation,
  addExchangeToConversation,
  deleteConversation,
  rememberConversationLocally,
  rememberExchangeLocally,
} from '../api/conversationService';
import { subscribeConversationResolved } from '../api/conversationIdBridge';
import {
  getSaveQueueLength,
  isFlushingSaveQueue,
  subscribeSaveQueueFlushed,
} from '../api/saveQueue';
import { getCachedFullConversation } from '../api/conversationCache';
import { prepareImageForInference } from '../utils/imageCompression';
import { isOnline } from '../utils/connectivity';
import { kickDeviceModelInit } from '../firebase/ai';
import { sendFeedback } from '../api/feedbackService';
import { getAiResponseDisplayPlan } from '../utils/aiResponseDisplay';
import { renderFormattedAiText } from '../utils/aiTextFormatting';
import { getSpeechVoiceOptions, pickPreferredSpeechVoice, sortSpeechVoices } from '../utils/speechVoices';
import { getSpeechVoices, isSpeechSupported, speakText, stopSpeech } from '../utils/speechTts';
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
import { AttachIcon, ReadChecksIcon, RemoveIcon, SendIcon, SentenceVoiceIcon } from '../components/icons';
import CustomDropdown from '../components/CustomDropdown';
import FeedbackModal from '../components/FeedbackModal';
import ConnectivityBadge from '../components/ConnectivityBadge';
import LanguagePicker from '../components/LanguagePicker';
import { getEmptyStateCopy, getFeedbackCopy, getLang, getPromptPlaceholder, setLang as persistLang } from '../utils/language';
import { resolveError, tError } from '../utils/errorMessages';
import { buildChatUserMessage } from '../utils/chatUserMessage';
import './ConversationListPage.css';

function formatMessageTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function ConversationListPage() {
  const navigate = useNavigate();
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [selectedConversationId, setSelectedConversationId] = useState(null);
  const [conversation, setConversation] = useState(null);
  const [conversationLoading, setConversationLoading] = useState(false);
  const [userInput, setUserInput] = useState('');
  const [selectedAge, setSelectedAge] = useState(String(DEFAULT_PROMPT_AGE));
  const [selectedComplexity, setSelectedComplexity] = useState(DEFAULT_PROMPT_COMPLEXITY);
  const selectedLevel = useMemo(
    () => buildPromptLevelKey(selectedAge, selectedComplexity),
    [selectedAge, selectedComplexity]
  );
  const [showNewConversation, setShowNewConversation] = useState(false);
  const [speakingSentenceKey, setSpeakingSentenceKey] = useState(null);
  const [expandedStructuredKoKey, setExpandedStructuredKoKey] = useState(null);
  const [availableVoices, setAvailableVoices] = useState([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState('');
  const [lang, setLangState] = useState(getLang);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackSending, setFeedbackSending] = useState(false);
  const [feedbackError, setFeedbackError] = useState('');
  const messagesEndRef = useRef(null);
  const chatContainerRef = useRef(null);
  const messageInputRef = useRef(null);
  const speechSupported = useMemo(() => isSpeechSupported(), []);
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

  const handleLangChange = useCallback((next) => {
    persistLang(next);
    setLangState(next);
  }, []);

  const toggleStructuredKo = useCallback((key) => {
    setExpandedStructuredKoKey((prev) => (prev === key ? null : key));
  }, []);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  const focusMessageInput = useCallback(() => {
    if (!messageInputRef.current) return;
    messageInputRef.current.focus();
    messageInputRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, []);

  useEffect(() => {
    loadConversations();
  }, []);

  // After offline create gets a server id, keep local history until the whole queue flushes.
  const deferServerReloadForIdRef = useRef(null);
  const selectedConversationIdRef = useRef(selectedConversationId);
  selectedConversationIdRef.current = selectedConversationId;

  // When offline creates flush after reconnect, remap temp local-* ids to server ids.
  useEffect(() => {
    return subscribeConversationResolved((tempId, realId) => {
      // Still flushing follow-up exchanges — don't let id change trigger a partial reload.
      if (isFlushingSaveQueue() || getSaveQueueLength() > 0) {
        deferServerReloadForIdRef.current = realId;
      }
      setSelectedConversationId((current) => (current === tempId ? realId : current));
      setConversation((prev) =>
        prev?.conversation_id === tempId || prev?.conversationId === tempId
          ? { ...prev, conversation_id: realId }
          : prev
      );
      setConversations((prev) => {
        const remapped = prev.map((c) => (c.id === tempId ? { ...c, id: realId } : c));
        const seen = new Set();
        return remapped.filter((c) => {
          if (!c?.id || seen.has(c.id)) return false;
          seen.add(c.id);
          return true;
        });
      });
      void getConversationList()
        .then((list) => {
          const normalized = (list || []).map((item) => ({
            id: item.id,
            title: item.title?.trim() || `Conversation ${item.id.slice(0, 8)}...`,
            lastUpdateTime: item.lastUpdatedAt ? new Date(item.lastUpdatedAt).getTime() : 0,
          }));
          setConversations((prev) => {
            const serverIds = new Set(normalized.map((c) => c.id));
            const pendingLocal = prev.filter(
              (c) => String(c.id).startsWith('local-') && c.id !== tempId && !serverIds.has(c.id)
            );
            const merged = [...pendingLocal, ...normalized];
            const seen = new Set();
            return merged.filter((c) => {
              if (!c?.id || seen.has(c.id)) return false;
              seen.add(c.id);
              return true;
            });
          });
        })
        .catch(() => {
          // keep remapped local state
        });
    });
  }, []);

  // Warm on-device Nano download while online so offline photo turns are ready.
  useEffect(() => {
    kickDeviceModelInit();
  }, []);

  useEffect(() => {
    if (!error) return undefined;
    const timer = setTimeout(() => setError(''), 4000);
    return () => clearTimeout(timer);
  }, [error]);

  useEffect(() => {
    if (!success) return undefined;
    const timer = setTimeout(() => setSuccess(''), 4000);
    return () => clearTimeout(timer);
  }, [success]);

  // 로그인 후 빈 화면 대신 새 대화 화면을 자동으로 표시
  useEffect(() => {
    // 대화 목록 로딩이 완료되고, 선택된 대화가 없고, 새 대화 화면도 표시되지 않은 경우
    if (!loading && !selectedConversationId && !showNewConversation) {
      setShowNewConversation(true);
    }
  }, [loading, selectedConversationId, showNewConversation]);

  const loadConversation = useCallback(async (showLoading = true) => {
    if (!selectedConversationId) return null;

    // Local optimistic threads: prefer in-memory state; fall back to cache after switch-away.
    if (String(selectedConversationId).startsWith('local-')) {
      const cached = getCachedFullConversation(selectedConversationId);
      if (cached) {
        setConversation((prev) => {
          const prevId = prev?.conversation_id || prev?.conversationId;
          if (prevId === selectedConversationId && (prev?.history?.length || 0) > 0) {
            return prev;
          }
          return cached;
        });
      }
      return cached;
    }

    try {
      if (showLoading) {
        setConversationLoading(true);
      }
      const data = await getFullConversation(selectedConversationId);
      setConversation(data);
      setError('');
      return data;
    } catch (err) {
      setConversation(null);
      setError(resolveError(err, 'LOAD_CONVERSATION_FAILED'));
      return null;
    } finally {
      if (showLoading) {
        setConversationLoading(false);
      }
    }
  }, [selectedConversationId]);

  useEffect(() => {
    if (selectedConversationId && !showNewConversation) {
      // Offline sync in progress — wait for flush so we don't replace history with partial server data.
      if (deferServerReloadForIdRef.current === selectedConversationId) {
        return;
      }
      loadConversation();
    }
  }, [selectedConversationId, showNewConversation, loadConversation]);

  useEffect(() => {
    scrollToBottom();
  }, [conversation, scrollToBottom]);

  useEffect(() => {
    return () => {
      if (!speechSupported) return;
      stopSpeech().catch(() => { });
    };
  }, [speechSupported]);

  useEffect(() => {
    if (!speechSupported) return;
    stopSpeech().catch(() => { });
    setSpeakingSentenceKey(null);
  }, [selectedConversationId, speechSupported]);

  useEffect(() => {
    setExpandedStructuredKoKey(null);
  }, [selectedConversationId]);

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

  const loadConversations = async () => {
    try {
      setLoading(true);
      const list = await getConversationList();
      const normalizedConversations = (list || []).map((item) => ({
        id: item.id,
        title: item.title?.trim() || `Conversation ${String(item.id).slice(0, 8)}...`,
        lastUpdateTime: item.lastUpdatedAt ? new Date(item.lastUpdatedAt).getTime() : 0,
      }));
      setConversations(normalizedConversations);
      setError('');
    } catch (err) {
      if (err?.code === 'OFFLINE_NO_CACHE') {
        setConversations([]);
      }
      setError(resolveError(err, 'LOAD_LIST_FAILED'));
    } finally {
      setLoading(false);
    }
  };

  // Reload full history only after create + all queued exchanges are saved.
  useEffect(() => {
    return subscribeSaveQueueFlushed(() => {
      const deferredId = deferServerReloadForIdRef.current;
      deferServerReloadForIdRef.current = null;
      void loadConversations();
      const id = deferredId || selectedConversationIdRef.current;
      if (id && !String(id).startsWith('local-')) {
        void getFullConversation(id)
          .then((data) => {
            if (selectedConversationIdRef.current === id) {
              setConversation(data);
            }
          })
          .catch(() => {
            // keep optimistic local history
          });
      }
    });
  }, []);

  const handleNewConversationClick = useCallback(() => {
    setShowNewConversation(true);
    setSelectedConversationId(null);
    setConversation(null);
    setSidebarOpen(false);
  }, []);

  useEffect(() => {
    if (!showNewConversation) return;
    const timer = setTimeout(() => {
      focusMessageInput();
    }, 0);
    return () => clearTimeout(timer);
  }, [showNewConversation, focusMessageInput]);

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError(tError('ONLY_IMAGES'));
      return;
    }

    try {
      setUploading(true);
      setError('');
      const preparedFile = await prepareImageForInference(file, {
        forOnDevice: !isOnline(),
      });
      const response = await createConversationFromImage(
        preparedFile,
        null,
        null,
        lang
      );
      const tempId = response.conversation_id || response.conversationId;

      if (!tempId) {
        throw new Error('Failed to receive conversation ID.');
      }

      setShowNewConversation(false);
      setSelectedConversationId(tempId);
      const created = {
        conversation_id: tempId,
        title: response.title,
        history: response.history || response.last_exchange || [],
      };
      setConversation(created);
      rememberConversationLocally(created, {
        listTitle: response.title || 'New conversation',
      });
      setConversations((prev) => [
        {
          id: tempId,
          title: response.title || 'New conversation',
          lastUpdatedAt: new Date().toISOString(),
        },
        ...prev.filter((c) => c.id !== tempId),
      ]);
      setTimeout(() => scrollToBottom(), 200);

      void response.savePromise?.then(async (saved) => {
        const realId = saved?.conversation_id || saved?.conversationId;
        if (!realId) {
          // Queued offline — keep temp id until flush
          return;
        }
        setSelectedConversationId((current) => (current === tempId ? realId : current));
        setConversation((prev) => {
          if (prev?.conversation_id === tempId || prev?.conversationId === tempId) {
            const next = { ...prev, conversation_id: realId };
            queueMicrotask(() =>
              rememberConversationLocally(next, { listTitle: next.title })
            );
            return next;
          }
          return prev;
        });
        setConversations((prev) =>
          prev.map((c) => (c.id === tempId ? { ...c, id: realId } : c))
        );
        try {
          await loadConversations();
        } catch {
          // ignore list refresh errors
        }
      });
    } catch (err) {
      setError(resolveError(err, 'IMAGE_UPLOAD_FAILED'));
    } finally {
      setUploading(false);
      e.target.value = ''; // Reset file input
    }
  };

  const handleSelectConversation = useCallback((conversationId) => {
    setConversation(null);
    setSelectedConversationId(conversationId);
    setShowNewConversation(false);
    // 사이드바는 열린 상태로 유지 (사용자가 원하면 닫을 수 있음)
  }, []);

  const handlePickImage = useCallback(async () => {
    setError('');
    await pickImageAttachment();
  }, [pickImageAttachment]);

  const handleSendMessage = useCallback(async () => {
    if (!selectedConversationId) {
      setError(tError('SELECT_CONVERSATION'));
      return;
    }

    // 이미지나 메시지가 없어도 default 메시지로 전송 가능
    const prompt = userInput.trim() || null;
    const level = selectedLevel || null;
    const hasImage = Boolean(selectedImage || compressedImageFile);
    const currentUserMessage = buildChatUserMessage({ prompt, hasImage });

    // Optimistic update: 즉시 UI에 사용자 메시지 추가 (채팅에는 사진 미표시)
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

    // 스크롤을 맨 아래로
    setTimeout(() => scrollToBottom(), 100);

    try {
      setUploading(true);
      setError('');

      const addResult = await addExchangeToConversation(
        selectedConversationId,
        compressedImageFile || null,
        prompt,
        level,
        lang,
        conversation?.history || []
      );
      setError('');

      const latest = addResult?.last_exchange?.[0];
      if (latest) {
        const mapped = {
          ...latest,
          user_message: latest.user_message || currentUserMessage,
          image_preview: undefined,
        };
        setConversation((prev) => {
          const next = {
            ...prev,
            conversation_id: prev?.conversation_id || selectedConversationId,
            title: prev?.title,
            history: (prev?.history || []).map((ex) =>
              ex.exchange_id === tempExchange.exchange_id ? mapped : ex
            ),
          };
          queueMicrotask(() => {
            rememberConversationLocally(next, { listTitle: next.title });
            rememberExchangeLocally(selectedConversationId, mapped);
          });
          return next;
        });
        setConversations((prev) => {
          const updated = prev.map((c) =>
            c.id === selectedConversationId
              ? { ...c, title: prev.find((x) => x.id === selectedConversationId)?.title || c.title }
              : c
          );
          const current = updated.find((c) => c.id === selectedConversationId);
          const filtered = updated.filter((c) => c.id !== selectedConversationId);
          return current ? [current, ...filtered] : prev;
        });
      }

      setUserInput('');
      clearImageAttachment();
      // Background save — do not block UI
      void addResult?.savePromise?.catch((err) => {
        console.warn('Background exchange save failed/queued:', err);
      });
    } catch (err) {
      // 에러 발생 시 optimistic update 제거
      setConversation(prev => ({
        ...prev,
        history: prev?.history?.filter(ex => ex.exchange_id !== tempExchange.exchange_id) || []
      }));
      setError(resolveError(err, 'SEND_FAILED'));
    } finally {
      setUploading(false);
      setTimeout(() => scrollToBottom(), 100);
    }
  }, [selectedConversationId, userInput, selectedLevel, compressedImageFile, scrollToBottom, loadConversation, selectedImage, clearImageAttachment, lang, conversation]);

  const handleRemoveImage = useCallback(() => {
    clearImageAttachment();
  }, [clearImageAttachment]);

  const handleCreateConversation = useCallback(async () => {
    if (!selectedImage) {
      setError(tError('SELECT_IMAGE'));
      return;
    }

    try {
      setUploading(true);
      setError('');
      const response = await createConversationFromImage(
        compressedImageFile || selectedImage,
        userInput.trim() || null,
        selectedLevel || null,
        lang
      );
      const tempId = response.conversation_id || response.conversationId;

      if (!tempId) {
        throw new Error('Failed to receive conversation ID.');
      }

      setShowNewConversation(false);
      setUserInput('');
      clearImageAttachment();
      setSelectedConversationId(tempId);
      const created = {
        conversation_id: tempId,
        title: response.title,
        history: response.history || response.last_exchange || [],
      };
      setConversation(created);
      rememberConversationLocally(created, {
        listTitle: response.title || 'New conversation',
      });
      setConversations((prev) => [
        {
          id: tempId,
          title: response.title || 'New conversation',
          lastUpdatedAt: new Date().toISOString(),
        },
        ...prev.filter((c) => c.id !== tempId),
      ]);
      setError('');
      setTimeout(() => scrollToBottom(), 200);

      void response.savePromise?.then(async (saved) => {
        const realId = saved?.conversation_id || saved?.conversationId;
        if (!realId) return;
        setSelectedConversationId((current) => (current === tempId ? realId : current));
        setConversation((prev) => {
          if (prev?.conversation_id === tempId || prev?.conversationId === tempId) {
            const next = { ...prev, conversation_id: realId };
            queueMicrotask(() =>
              rememberConversationLocally(next, { listTitle: next.title })
            );
            return next;
          }
          return prev;
        });
        setConversations((prev) =>
          prev.map((c) => (c.id === tempId ? { ...c, id: realId } : c))
        );
        try {
          await loadConversations();
        } catch {
          // ignore
        }
      });
    } catch (err) {
      setError(resolveError(err, 'CREATE_CONVERSATION_FAILED'));
    } finally {
      setUploading(false);
    }
  }, [
    clearImageAttachment,
    compressedImageFile,
    lang,
    loadConversations,
    scrollToBottom,
    selectedImage,
    selectedLevel,
    userInput,
  ]);

  const formatDate = useCallback((dateString) => {
    if (!dateString) return '';
    try {
      const date = new Date(dateString);
      return date.toLocaleString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return dateString;
    }
  }, []);

  const formatAIResponse = useCallback((exchangeId, text) => {
    const plan = getAiResponseDisplayPlan(text);
    if (plan.kind === 'bilingual') {
      return (
        <div className="ai-bilingual-block">
          {plan.lines.map((line, idx) => {
            const itemSpeakKey = `${exchangeId}-structured-${idx + 1}`;
            const koKey = `${exchangeId}-structured-ko-${idx}`;
            const koOpen = expandedStructuredKoKey === koKey;
            return (
              <div key={itemSpeakKey} className="ai-bilingual-line">
                <div className="ai-bilingual-en-row">
                  {line.en && line.ko && (
                    <button
                      type="button"
                      className={`ai-bilingual-en ai-bilingual-en--clickable ${koOpen ? 'is-open' : ''}`}
                      onClick={() => toggleStructuredKo(koKey)}
                      aria-expanded={koOpen}
                      aria-label={koOpen ? 'Hide explanation' : 'Show explanation'}
                    >
                      <span className="ai-bilingual-en-highlight">{line.en}</span>
                    </button>
                  )}
                  {line.en && !line.ko && (
                    <span className="ai-bilingual-en">
                      <span className="ai-bilingual-en-highlight">{line.en}</span>
                    </span>
                  )}
                  {line.en && (
                    <button
                      type="button"
                      className={`ai-sentence-voice-button ${speakingSentenceKey === itemSpeakKey ? 'speaking' : ''}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSpeakSentence(itemSpeakKey, line.en);
                      }}
                      title={speakingSentenceKey === itemSpeakKey ? `Stop sentence ${idx + 1}` : `Read sentence ${idx + 1}`}
                      aria-label={speakingSentenceKey === itemSpeakKey ? `Stop reading sentence ${idx + 1}` : `Read sentence ${idx + 1} aloud`}
                      disabled={!speechSupported}
                    >
                      <SentenceVoiceIcon speaking={speakingSentenceKey === itemSpeakKey} />
                    </button>
                  )}
                </div>
                {line.ko && koOpen && <p className="ai-bilingual-ko">{line.ko}</p>}
              </div>
            );
          })}
        </div>
      );
    }
    return renderFormattedAiText(plan.text, {
      renderOrderedItemAccessory: ({ item, itemNumber }) => {
        const canSpeakItem = Number.isInteger(itemNumber) && itemNumber >= 1 && itemNumber <= 5 && item.rawText;
        if (!canSpeakItem) return null;
        const itemSpeakKey = `${exchangeId}-${itemNumber}`;
        const isSpeaking = speakingSentenceKey === itemSpeakKey;
        return (
          <button
            type="button"
            className={`ai-sentence-voice-button ${isSpeaking ? 'speaking' : ''}`}
            onClick={() => handleSpeakSentence(itemSpeakKey, item.rawText)}
            title={isSpeaking ? `Stop sentence ${itemNumber}` : `Read sentence ${itemNumber}`}
            aria-label={isSpeaking ? `Stop reading sentence ${itemNumber}` : `Read sentence ${itemNumber} aloud`}
            disabled={!speechSupported}
          >
            <SentenceVoiceIcon speaking={isSpeaking} />
          </button>
        );
      },
    });
  }, [
    expandedStructuredKoKey,
    speakingSentenceKey,
    speechSupported,
    toggleStructuredKo,
  ]);

  const getTextForSpeech = useCallback((text) => {
    if (!text) return '';

    return text
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/[#*_`>-]/g, ' ')
      .replace(/\[(.*?)\]\((.*?)\)/g, '$1')
      .replace(/([,;:])/g, '$1 ')
      .replace(/([.!?])/g, '$1 ')
      .replace(/\s+/g, ' ')
      .trim();
  }, []);

  const selectableVoices = useMemo(() => {
    return sortSpeechVoices(availableVoices);
  }, [availableVoices]);

  const preferredVoice = useMemo(() => pickPreferredSpeechVoice(selectableVoices), [selectableVoices]);

  const voiceDropdownOptions = useMemo(
    () => getSpeechVoiceOptions(selectableVoices),
    [selectableVoices]
  );

  const newConversationFooter = (
    <div className="level-selector-row">
      <div className="level-selector-wrapper">
        <label htmlFor="age-select-new" className="level-selector-label">Age:</label>
        <CustomDropdown
          id="age-select-new"
          value={selectedAge}
          onChange={setSelectedAge}
          options={[...AGE_OPTIONS]}
          disabled={uploading}
          variant="level"
          emptyLabel="Age"
          menuMinWidth="7.5rem"
        />
      </div>
      <div className="level-selector-wrapper">
        <label htmlFor="complexity-select-new" className="level-selector-label">Style:</label>
        <CustomDropdown
          id="complexity-select-new"
          value={selectedComplexity}
          onChange={setSelectedComplexity}
          options={[...COMPLEXITY_OPTIONS]}
          disabled={uploading}
          variant="level"
          emptyLabel="Style"
          menuMinWidth="8rem"
          menuAlign="end"
        />
      </div>
      <div className="voice-selector-wrapper">
        <label htmlFor="voice-select-new" className="level-selector-label">Voice:</label>
        <CustomDropdown
          id="voice-select-new"
          value={selectedVoiceURI}
          onChange={setSelectedVoiceURI}
          options={voiceDropdownOptions}
          disabled={uploading || !speechSupported}
          variant="voice"
          emptyLabel="No voices"
          menuMinWidth="12rem"
        />
      </div>
      <p className="help-text">Ctrl+Enter to send</p>
    </div>
  );

  const conversationFooter = (
    <div className="level-selector-row">
      <div className="level-selector-wrapper">
        <label htmlFor="age-select-chat" className="level-selector-label">Age:</label>
        <CustomDropdown
          id="age-select-chat"
          value={selectedAge}
          onChange={setSelectedAge}
          options={[...AGE_OPTIONS]}
          disabled={uploading}
          variant="level"
          emptyLabel="Age"
          menuMinWidth="7.5rem"
        />
      </div>
      <div className="level-selector-wrapper">
        <label htmlFor="complexity-select-chat" className="level-selector-label">Style:</label>
        <CustomDropdown
          id="complexity-select-chat"
          value={selectedComplexity}
          onChange={setSelectedComplexity}
          options={[...COMPLEXITY_OPTIONS]}
          disabled={uploading}
          variant="level"
          emptyLabel="Style"
          menuMinWidth="8rem"
          menuAlign="end"
        />
      </div>
      <div className="voice-selector-wrapper">
        <label htmlFor="voice-select-chat" className="level-selector-label">Voice:</label>
        <CustomDropdown
          id="voice-select-chat"
          value={selectedVoiceURI}
          onChange={setSelectedVoiceURI}
          options={voiceDropdownOptions}
          disabled={uploading || !speechSupported}
          variant="voice"
          emptyLabel="No voices"
          menuMinWidth="12rem"
        />
      </div>
      <p className="help-text">Ctrl+Enter to send</p>
    </div>
  );

  useEffect(() => {
    if (!selectableVoices.length) return;
    const selectedExists = selectableVoices.some((voice) => voice.voiceURI === selectedVoiceURI);
    if (selectedExists) return;
    setSelectedVoiceURI(preferredVoice?.voiceURI || selectableVoices[0].voiceURI || '');
  }, [preferredVoice, selectableVoices, selectedVoiceURI]);

  const handleSpeakSentence = useCallback(async (sentenceKey, sentenceText) => {
    if (!speechSupported) return;

    if (speakingSentenceKey === sentenceKey) {
      await stopSpeech();
      setSpeakingSentenceKey(null);
      return;
    }

    const textToSpeak = getTextForSpeech(sentenceText);
    if (!textToSpeak) return;

    const selectedVoice = selectableVoices.find((voice) => voice.voiceURI === selectedVoiceURI) || null;
    const voiceToUse = selectedVoice || preferredVoice;

    await stopSpeech();
    setSpeakingSentenceKey(sentenceKey);
    try {
      await speakText({
        text: textToSpeak,
        voiceURI: voiceToUse?.voiceURI,
        lang: voiceToUse?.lang || 'en-US',
        rate: 0.9,
        pitch: 1.05,
        volume: 1,
      });
    } catch (err) {
      console.error('Speech error:', err);
    } finally {
      setSpeakingSentenceKey((current) => (current === sentenceKey ? null : current));
    }
  }, [getTextForSpeech, preferredVoice, selectableVoices, selectedVoiceURI, speakingSentenceKey, speechSupported]);






  const handleLogout = useCallback(async () => {
    await logout();
    navigate('/login');
  }, [navigate]);

  const handleSendFeedback = useCallback(async (message) => {
    try {
      setFeedbackSending(true);
      setFeedbackError('');
      await sendFeedback(message);
      setFeedbackOpen(false);
      setSuccess(tError('FEEDBACK_SEND_SUCCESS'));
    } catch (err) {
      setFeedbackError(resolveError(err, 'FEEDBACK_SEND_FAILED'));
    } finally {
      setFeedbackSending(false);
    }
  }, []);

  const handleDeleteAccount = useCallback(async () => {
    if (!window.confirm(
      'Delete your account permanently? All conversations will be removed. This cannot be undone.'
    )) {
      return;
    }
    try {
      await deleteAccount();
      navigate('/login');
    } catch (err) {
      setError(resolveError(err, 'DELETE_ACCOUNT_FAILED'));
    }
  }, [navigate]);

  const handleDeleteConversation = useCallback(async (e, conversationId) => {
    e.stopPropagation(); // 부모 버튼의 클릭 이벤트 방지

    if (!isOnline()) {
      setError(tError('OFFLINE_DELETE_DISABLED'));
      return;
    }

    if (!window.confirm('Are you sure you want to delete this conversation?')) {
      return;
    }

    try {
      await deleteConversation(conversationId);

      // 삭제된 대화가 현재 선택된 대화인 경우 상태 초기화
      if (selectedConversationId === conversationId) {
        setSelectedConversationId(null);
        setConversation(null);
        setShowNewConversation(false);
      }

      // 대화 목록 새로고침
      await loadConversations();
    } catch (err) {
      setError(resolveError(err, 'DELETE_CONVERSATION_FAILED'));
    }
  }, [selectedConversationId]);

  const emptyState = getEmptyStateCopy(lang);
  const feedbackCopy = getFeedbackCopy(lang);

  return (
    <div className="conversation-page-container">
      {/* Sidebar */}
      <div className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-content sidebar-pastel">
          {/* Sidebar Header */}
          <div className="sidebar-header">
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="sidebar-close-btn"
              aria-label="Close conversations"
            >
              <svg className="icon-md" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>
            <h2 className="sidebar-title" aria-label="Conversations">
              {'Conversations'.split('').map((letter, index) => (
                <span
                  key={`${letter}-${index}`}
                  className={`sidebar-title-letter sidebar-title-letter-${index % 6}`}
                >
                  {letter}
                </span>
              ))}
            </h2>
            <span className="sidebar-header-sparkle" aria-hidden="true">✦</span>
          </div>

          {/* New Conversation Button */}
          <div className="sidebar-section">
            <button
              type="button"
              onClick={handleNewConversationClick}
              className="new-conversation-btn"
            >
              <span className="new-conversation-btn-icon" aria-hidden="true">✦</span>
              <span className="new-conversation-btn-label">Start New Conversation</span>
              <span className="new-conversation-btn-arrow" aria-hidden="true">→</span>
            </button>
          </div>

          {/* Conversations List */}
          <div className="conversations-list">
            {loading ? (
              <div className="conversation-list-loading">
                <div className="conversation-list-spinner"></div>
              </div>
            ) : conversations.length === 0 ? (
              <div className="empty-conversations">
                <p className="empty-conversations-text">No conversations yet.</p>
                <p className="empty-conversations-subtitle">Upload an image above to start a new conversation!</p>
              </div>
            ) : (
              <div className="conversations-grid">
                {conversations.map((conv, index) => (
                  <div
                    key={conv.id}
                    className={`conversation-item-wrapper tint-${index % 4} ${selectedConversationId === conv.id ? 'selected' : ''}`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectConversation(conv.id)}
                      className={`conversation-item tint-${index % 4} ${selectedConversationId === conv.id ? 'selected' : ''}`}
                    >
                      <div className="conversation-item-content">
                        <p className="conversation-item-title">{conv.title}</p>
                      </div>
                      <span className="conversation-item-chevron" aria-hidden="true">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M9 5l7 7-7 7" />
                        </svg>
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleDeleteConversation(e, conv.id)}
                      className="conversation-delete-btn"
                      title="Delete conversation"
                      aria-label="Delete conversation"
                    >
                      <svg className="icon-sm" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Account actions */}
          <div className="sidebar-footer">
            <div className="sidebar-footer-decor" aria-hidden="true">
              <span className="sidebar-footer-heart">♡</span>
              <span className="sidebar-footer-sparkle">✦</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setFeedbackError('');
                setFeedbackOpen(true);
              }}
              className="feedback-btn"
            >
              <svg className="feedback-btn-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
              {feedbackCopy.button}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="logout-btn"
            >
              <svg className="logout-btn-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
              Sign Out
            </button>
            <button
              type="button"
              onClick={handleDeleteAccount}
              className="delete-account-btn"
            >
              <span className="delete-account-heart" aria-hidden="true">♥</span>
              Delete Account
            </button>
          </div>
        </div>
      </div>

      {/* Sidebar Overlay (Mobile) */}
      {sidebarOpen && (
        <div
          className="sidebar-overlay"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Main Content */}
      <div className="main-content">
        {/* Header */}
        <header className="main-header">
          <div className="main-header-content">
            <div className="main-header-row">
              <button
                onClick={() => setSidebarOpen(true)}
                className="menu-toggle-btn"
              >
                <svg className="icon-md" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>
              <h1 className="main-header-title">Picandspeak</h1>
              <div className="main-header-actions">
                <ConnectivityBadge lang={lang} />
                <LanguagePicker value={lang} onChange={handleLangChange} />
              </div>
            </div>
          </div>
        </header>

        {/* Status messages */}
        {error && (
          <div className="error-message-wrapper">
            <div className="error-message">
              {error}
            </div>
          </div>
        )}
        {success && (
          <div className="error-message-wrapper">
            <div className="success-message">
              {success}
            </div>
          </div>
        )}

        {/* Chat Area */}
        {showNewConversation ? (
          <>
            {/* Messages Container - Empty State */}
            <div
              ref={chatContainerRef}
              className="messages-container chat-pastel-surface"
            >
              <div className="empty-state">
                <div className="empty-state-content">
                  <button
                    type="button"
                    className="empty-state-icon"
                    onClick={handlePickImage}
                    disabled={uploading || isProcessingImage}
                    aria-busy={isProcessingImage}
                    aria-label="Attach image"
                  >
                    <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.6}
                        d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                      />
                    </svg>
                  </button>
                  <h2 className="empty-state-title">
                    {emptyState.title[0]}
                    <br />
                    {emptyState.title[1]}
                  </h2>
                  <p className="empty-state-subtitle">
                    {emptyState.subtitle[0]}
                    <br />
                    {emptyState.subtitle[1]}
                  </p>
                  <p className="empty-state-en">
                    {emptyState.hint}
                  </p>
                </div>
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
              textareaRef={messageInputRef}
              userInput={userInput}
              onUserInputChange={setUserInput}
              placeholder={getPromptPlaceholder(lang)}
              maxLength={MAX_PROMPT_LENGTH}
              onSend={handleCreateConversation}
              sendDisabled={uploading || !selectedImage}
              sendContent={uploading ? <div className="send-button-spinner"></div> : <SendIcon />}
              footer={newConversationFooter}
            />
          </>
        ) : selectedConversationId ? (
          <>
            {conversationLoading ? (
              <div className="loading-container">
                <div className="loading-spinner-large"></div>
              </div>
            ) : (
              <>
                {/* Messages Container */}
                <div
                  ref={chatContainerRef}
                  className="messages-container chat-pastel-surface"
                >
                  <div className="messages-wrapper">
                    {conversation?.history && conversation.history.length > 0 ? (
                      conversation.history.map((exchange) => (
                        <div key={exchange.exchange_id} className="message-wrapper">
                          {/* User Message */}
                          {exchange.user_message && (
                            <div className="user-message-container">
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
                          )}

                          {/* AI Response */}
                          {exchange.ai_response ? (
                            <div className="ai-message-container">
                              <div className="ai-avatar" aria-hidden="true">
                                <span className="ai-avatar-text">AI</span>
                              </div>
                              <div className="ai-message-bubble">
                                <div className="ai-message-text">
                                  {formatAIResponse(exchange.exchange_id, exchange.ai_response)}
                                </div>
                              </div>
                              {exchange.created_at && (
                                <span className="ai-message-time">
                                  {formatMessageTime(exchange.created_at)}
                                </span>
                              )}
                            </div>
                          ) : (
                            <div className="ai-message-container">
                              <div className="ai-avatar" aria-hidden="true">
                                <span className="ai-avatar-text">AI</span>
                              </div>
                              <div className="loading-bubble">
                                <div className="loading-content">
                                  <div className="loading-spinner"></div>
                                  <span className="loading-text">AI is generating a response...</span>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      ))
                    ) : null}
                    <div ref={messagesEndRef} />
                  </div>
                </div>

                <ConversationComposer
                  imagePreview={imagePreview}
                  onRemoveImage={handleRemoveImage}
                  removeIcon={<RemoveIcon className="w-3 h-3" />}
                  uploading={uploading}
                  isProcessingImage={isProcessingImage}
                  onPickImage={handlePickImage}
                  attachIcon={<AttachIcon />}
                  textareaRef={messageInputRef}
                  userInput={userInput}
                  onUserInputChange={setUserInput}
                  placeholder={getPromptPlaceholder(lang)}
                  maxLength={MAX_PROMPT_LENGTH}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && e.ctrlKey) {
                      handleSendMessage();
                    }
                  }}
                  onSend={handleSendMessage}
                  sendDisabled={uploading}
                  sendContent={uploading ? <div className="send-button-spinner"></div> : <SendIcon />}
                  footer={conversationFooter}
                />
              </>
            )}
          </>
        ) : null}
      </div>

      {feedbackOpen && (
        <FeedbackModal
          lang={lang}
          sending={feedbackSending}
          error={feedbackError}
          onClose={() => {
            if (!feedbackSending) {
              setFeedbackError('');
              setFeedbackOpen(false);
            }
          }}
          onSubmit={handleSendFeedback}
        />
      )}
    </div>
  );
}

export default ConversationListPage;
