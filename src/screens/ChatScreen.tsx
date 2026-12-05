import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Image,
  StyleSheet,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Alert,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  TextInput,
  Button,
  Card,
  Paragraph,
  IconButton,
  Title,
  ActivityIndicator,
  Menu,
  Avatar,
  SegmentedButtons,
} from 'react-native-paper';
import { StorageService } from '../utils/storage';
import { CharacterStorageService } from '../services/characterStorage';
import { Message, MessageAttachment, StoredCharacter } from '../types';
import { BookColors, BookTypography } from '../styles/theme';
import { replaceCharacterVariables } from '../utils/variableReplacement';
import { ImageViewerModal } from '../components/ImageViewerModal';
import * as ImagePicker from 'expo-image-picker';
import { Image as ExpoImage } from 'expo-image';
import { WebImageSearchBridge } from '../components/WebImageSearchBridge';
import { buildCharacterMediaQuery, CharacterMediaRequest, RemoteCharacterMedia } from '../utils/characterMediaContext';
import { ReplyFactoryService } from '../services/replyFactory';
import { getAdultConversationReply } from '../services/adultConversationEngine';
import { ConversationQuestionBankService } from '../services/conversationQuestionBank';
import { TeachingQuestionBankService } from '../services/teachingQuestionBank';
import { ConversationLibraryService } from '../services/conversationLibrary';
import { ConversationSearchBrowser } from '../components/ConversationSearchBrowser';
import {
  buildConversationSearchUrl,
  ConversationSearchPageMessage,
  parseSafePublicHttpsUrl,
} from '../services/conversationSearchBrowser';
import {
  evaluateConversationSearchCandidates,
  makeTransientReferenceExcerpt,
} from '../services/conversationSearchEvaluation';
import { classifyConversationSearchIntent } from '../services/conversationSearchIntent';
import { composeConversationSearchReply } from '../services/conversationSearchReply';
import { classifyConversationSupportIntent, containsRelevantConversationSupportGuidance, ConversationSupportCategory } from '../services/conversationSupportIntent';

type ChatConversationSearchState = {
  requestId: number;
  initialUrl: string;
  selectedResultUrl: string | null;
  status: 'searching' | 'reading' | 'complete' | 'failed';
  title?: string;
  hostname?: string;
};

interface Props {
  navigation: any;
  route?: {
    params?: {
      characterId?: string | null;
    };
  };
}

export const ChatScreen: React.FC<Props> = ({ navigation, route }) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [conversationSearch, setConversationSearch] = useState<ChatConversationSearchState | null>(null);
  const [selectedCharacter, setSelectedCharacter] = useState<StoredCharacter | null>(null);
  const [userProfile, setUserProfile] = useState<{ name: string; avatar?: string } | null>(null);
  const userProfileRef = useRef(userProfile);
  userProfileRef.current = userProfile;
  const [menuVisible, setMenuVisible] = useState(false);
  const [messageMenuVisible, setMessageMenuVisible] = useState<string | null>(null);
  const [editingMessage, setEditingMessage] = useState<{ id: string; content: string; attachments: MessageAttachment[] } | null>(null);
  const [imageViewerVisible, setImageViewerVisible] = useState(false);
  const [selectedAvatarUri, setSelectedAvatarUri] = useState<string | null>(null);
  const [selectedAvatarName, setSelectedAvatarName] = useState<string | null>(null);
  const [unknownPrompt, setUnknownPrompt] = useState<string | null>(null);
  const [teachingMessageId, setTeachingMessageId] = useState<string | null>(null);
  const [teachingResponse, setTeachingResponse] = useState('');
  const [teachingScope, setTeachingScope] = useState<'shared' | 'character' | null>(null);
  const [imageSearchRequests, setImageSearchRequests] = useState<CharacterMediaRequest[]>([]);
  const [remoteCharacterMedia, setRemoteCharacterMedia] = useState<Record<string, RemoteCharacterMedia>>({});
  const [characterMediaSearchEnabled, setCharacterMediaSearchEnabled] = useState(false);
  const characterMediaSearchEnabledRef = useRef(false);
  characterMediaSearchEnabledRef.current = characterMediaSearchEnabled;
  const mediaGenerationRef = useRef(0);
  const mediaRequestGenerationRef = useRef<Record<string, number>>({});
  const flatListRef = useRef<FlatList>(null);
  const characterLoadRequestRef = useRef(0);
  const characterSelectionRequestRef = useRef(0);
  const sendInProgressRef = useRef(false);
  const searchRequestRef = useRef(0);
  const searchCharacterRef = useRef<string | null>(null);
  const searchQueryRef = useRef('');
  const searchSupportCategoryRef = useRef<ConversationSupportCategory | null>(null);
  const searchStageRef = useRef<'idle' | 'searching' | 'reading' | 'done'>('idle');
  const searchCandidateRef = useRef<{ title: string; url: string; hostname: string; snippet: string } | null>(null);
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const messagesRef = useRef(messages);
  messagesRef.current = messages;

  useEffect(() => {
    let active = true;
    const refreshMediaPermission = () => {
      StorageService.getSettings()
        .then(settings => {
          if (active) setCharacterMediaSearchEnabled(settings?.characterMediaSearchEnabled === true);
        })
        .catch(() => {
          if (active) setCharacterMediaSearchEnabled(false);
        });
    };
    refreshMediaPermission();
    const unsubscribe = navigation.addListener('focus', refreshMediaPermission);
    return () => {
      active = false;
      unsubscribe();
    };
  }, [navigation]);

  useEffect(() => {
    if (characterMediaSearchEnabled) return;
    mediaGenerationRef.current += 1;
    mediaRequestGenerationRef.current = {};
    setImageSearchRequests([]);
    setRemoteCharacterMedia({});
  }, [characterMediaSearchEnabled]);

  useEffect(() => {
    loadSettings(route?.params?.characterId || undefined);
  }, [route?.params?.characterId]);

  useEffect(() => {
    loadUserProfile();
  }, []);

  // Ignore stale asynchronous loads so a fast character switch cannot show another character's chat.
  useEffect(() => {
    const requestId = ++characterLoadRequestRef.current;
    setLoading(false);
    mediaGenerationRef.current += 1;
    mediaRequestGenerationRef.current = {};
    setImageSearchRequests([]);
    setRemoteCharacterMedia({});
    setMessages([]);
    setInputText('');
    setImageViewerVisible(false);
    setSelectedAvatarUri(null);
    setSelectedAvatarName(null);
    setUnknownPrompt(null);
    setTeachingMessageId(null);
    setTeachingResponse('');
    setTeachingScope(null);
    setEditingMessage(null);
    setMessageMenuVisible(null);
    setMenuVisible(false);
    if (selectedCharacter) {
      loadMessagesWithFirstMessage(selectedCharacter.id, requestId);
    }
    searchRequestRef.current += 1;
    searchStageRef.current = 'idle';
    searchCandidateRef.current = null;
    searchCharacterRef.current = selectedCharacter?.id || null;
    setConversationSearch(null);
    return () => {
      characterLoadRequestRef.current += 1;
      searchRequestRef.current += 1;
      searchStageRef.current = 'idle';
      if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
      searchTimeoutRef.current = null;
    };
  }, [selectedCharacter]);

  const loadMessagesWithFirstMessage = async (characterId: string, requestId: number) => {
    let fallbackMessages: Message[] = [];
    try {
      const savedMessages = await StorageService.getMessages(characterId);
      fallbackMessages = savedMessages;
      if (requestId !== characterLoadRequestRef.current) return;
      
      // If no saved messages and we have a character with first_mes, add it
      if (savedMessages.length === 0 && selectedCharacter) {
        const userName = userProfileRef.current?.name || 'User';
        const opening = await ConversationLibraryService.getOpeningMessage({
          characterId,
          isReturning: false,
          allowRomantic: Boolean(
            selectedCharacter.card.data.tags?.some(tag => /romance|romantic|رومانسي/i.test(tag)) ||
            /romance|romantic|رومانسي/i.test(selectedCharacter.card.data.personality || '')
          ),
        });
        if (requestId !== characterLoadRequestRef.current) return;
        const openingText = opening?.text || selectedCharacter.card.data.first_mes;
        if (!openingText) {
          setMessages([]);
          return;
        }
        const processedContent = replaceCharacterVariables(
          openingText,
          selectedCharacter.name,
          userName,
          selectedCharacter.card.data.botGender || 'female',
          selectedCharacter.card.data.userAddressGender || 'neutral'
        );
        
        const firstMessage: Message = {
          id: 'first_message',
          role: 'assistant',
          content: processedContent,
          timestamp: new Date(),
        };
        
        if (requestId !== characterLoadRequestRef.current) return;
        setMessages([firstMessage]);
        // Save the first message so it persists
        await StorageService.saveMessages([firstMessage], characterId);
      } else {
        if (requestId !== characterLoadRequestRef.current) return;
        const lastMessage = savedMessages[savedMessages.length - 1];
        const lastMessageTime = lastMessage ? new Date(lastMessage.timestamp).getTime() : 0;
        const returnedAfterLongPause = Number.isFinite(lastMessageTime) &&
          lastMessageTime > 0 &&
          Date.now() - lastMessageTime >= 12 * 60 * 60 * 1000;
        if (returnedAfterLongPause && selectedCharacter) {
          const opening = await ConversationLibraryService.getOpeningMessage({
            characterId,
            isReturning: true,
            lastMessageAt: new Date(lastMessageTime),
            allowRomantic: Boolean(
              selectedCharacter.card.data.tags?.some(tag => /romance|romantic|رومانسي/i.test(tag)) ||
              /romance|romantic|رومانسي/i.test(selectedCharacter.card.data.personality || '')
            ),
          });
          if (requestId !== characterLoadRequestRef.current) return;
          if (opening) {
            const returnMessage: Message = {
              id: 'return_message_' + Date.now(),
              role: 'assistant',
              content: replaceCharacterVariables(
                opening.text,
                selectedCharacter.name,
                userProfileRef.current?.name || 'User',
                selectedCharacter.card.data.botGender || 'female',
                selectedCharacter.card.data.userAddressGender || 'neutral'
              ),
              timestamp: new Date(),
            };
            const returnedMessages = [...savedMessages, returnMessage];
            await StorageService.saveMessages(returnedMessages, characterId);
            if (requestId === characterLoadRequestRef.current) setMessages(returnedMessages);
            return;
          }
        }
        setMessages(savedMessages);
      }
    } catch (error) {
      console.error('Error loading messages with first message:', error);
      if (requestId === characterLoadRequestRef.current) setMessages(fallbackMessages);
    }
  };

  const loadUserProfile = async () => {
    try {
      const profile = await StorageService.getUserProfile();
      setUserProfile(profile);
    } catch (error) {
      console.error('Error loading user profile:', error);
    }
  };

  const loadSettings = async (requestedCharacterId?: string) => {
    const selectionRequestId = ++characterSelectionRequestRef.current;
    try {
      // A character explicitly opened from the character list takes priority over
      // the last globally selected character stored in settings.
      if (requestedCharacterId) {
        setSelectedCharacter(null);
        const requestedCharacter = await CharacterStorageService.getCharacterById(requestedCharacterId);
        if (selectionRequestId !== characterSelectionRequestRef.current) return;
        if (!requestedCharacter) {
          setSelectedCharacter(null);
          Alert.alert('الشخصية غير موجودة', 'الشخصية المطلوبة لم تعد محفوظة. ارجع لقائمة الشخصيات وحدد شخصية موجودة.');
          return;
        }

        setSelectedCharacter(requestedCharacter);
        const savedSettings = await StorageService.getSettings();
        if (savedSettings && selectionRequestId === characterSelectionRequestRef.current) {
          await StorageService.saveSettings({
            ...savedSettings,
            selectedCharacter: requestedCharacter.id,
          });
        }
        return;
      }

      const savedSettings = await StorageService.getSettings();
      if (selectionRequestId !== characterSelectionRequestRef.current) return;
      if (!savedSettings) {
        const allCharacters = await CharacterStorageService.getAllCharacters();
        if (selectionRequestId !== characterSelectionRequestRef.current) return;
        if (allCharacters.length > 0) setSelectedCharacter(allCharacters[0]);
        return;
      }

      if (savedSettings.selectedCharacter) {
        const character = await CharacterStorageService.getCharacterById(savedSettings.selectedCharacter);
        if (selectionRequestId !== characterSelectionRequestRef.current) return;
        setSelectedCharacter(character);
      } else {
        const allCharacters = await CharacterStorageService.getAllCharacters();
        if (selectionRequestId !== characterSelectionRequestRef.current) return;
        if (allCharacters.length > 0) {
          setSelectedCharacter(allCharacters[0]);
          await StorageService.saveSettings({
            ...savedSettings,
            selectedCharacter: allCharacters[0].id,
          });
        }
      }
    } catch (error) {
      console.error('Error loading settings or requested character:', error);
      if (selectionRequestId === characterSelectionRequestRef.current) {
        Alert.alert('تعذر فتح المحادثة', 'حصلت مشكلة أثناء تحميل الشخصية. حاول تفتحها مرة تانية.');
      }
    }
  };

  const loadMessages = async (characterId?: string) => {
    try {
      const savedMessages = await StorageService.getMessages(characterId);
      setMessages(savedMessages);
    } catch (error) {
      console.error('Error loading messages:', error);
    }
  };

  const saveMessages = async (newMessages: Message[], characterId?: string) => {
    try {
      await StorageService.saveMessages(newMessages, characterId ?? selectedCharacter?.id);
    } catch (error) {
      console.error('Error saving messages:', error);
      throw error;
    }
  };

  const cancelConversationSearch = () => {
    searchRequestRef.current += 1;
    searchStageRef.current = 'idle';
    searchCandidateRef.current = null;
    searchSupportCategoryRef.current = null;
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    searchTimeoutRef.current = null;
    searchCharacterRef.current = null;
    setConversationSearch(null);
  };

  const appendConversationSearchMessage = async (
    requestId: number,
    characterId: string,
    content: string
  ) => {
    if (
      requestId !== searchRequestRef.current ||
      searchCharacterRef.current !== characterId ||
      searchStageRef.current === 'done' ||
      selectedCharacter?.id !== characterId
    ) return;

    searchStageRef.current = 'done';
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    searchTimeoutRef.current = null;
    const message: Message = {
      id: `search_${requestId}_${Date.now()}`,
      role: 'assistant',
      content,
      timestamp: new Date(),
    };
    const nextMessages = [...messagesRef.current, message];
    messagesRef.current = nextMessages;
    setMessages(nextMessages);
    try {
      await StorageService.saveMessages(nextMessages, characterId);
    } catch (error) {
      console.error('Error saving transient search response to chat history:', error);
    }
    if (requestId === searchRequestRef.current) {
      setConversationSearch(current => current?.requestId === requestId
        ? { ...current, status: 'complete' }
        : current);
    }
  };

  const appendSupportCategoryReply = async (
    requestId: number,
    characterId: string,
    category: ConversationSupportCategory,
    fallback: string,
    sourceHostname?: string
  ) => {
    const triggerByCategory: Record<ConversationSupportCategory, string> = {
      stress: 'قلقان',
      sadness: 'متضايق',
      anger: 'متضايق',
      confusion: 'مش عارف',
      loneliness: 'حاسس بالوحدة',
      encouragement: 'محتاج تشجيع',
    };
    const character = selectedCharacter;
    if (!character || character.id !== characterId) return;

    const match = await ReplyFactoryService.findReply(
      characterId,
      triggerByCategory[category],
      character.card.data.conversationStyle === 'bold' ? 'bold' : 'shy'
    );
    if (requestId !== searchRequestRef.current || selectedCharacter?.id !== characterId) return;

    const response = match
      ? replaceCharacterVariables(
          match.reply.text,
          character.name,
          userProfileRef.current?.name || 'User',
          character.card.data.botGender || 'female',
          character.card.data.userAddressGender || 'neutral'
        )
      : fallback;
    await appendConversationSearchMessage(
      requestId,
      characterId,
      response + (match && sourceHostname ? `\n\nالمصدر: ${sourceHostname}` : '')
    );
  };

  const handleConversationSearchPageMessage = (
    requestId: number,
    characterId: string,
    message: ConversationSearchPageMessage,
    pageUrl: string
  ) => {
    if (
      requestId !== searchRequestRef.current ||
      searchCharacterRef.current !== characterId ||
      selectedCharacter?.id !== characterId
    ) return;
    const parsedPageUrl = parseSafePublicHttpsUrl(pageUrl);
    if (!parsedPageUrl) return;

    if (message.type === 'search_results') {
      if (parsedPageUrl.hostname.toLowerCase() !== 'html.duckduckgo.com') return;
      if (searchStageRef.current !== 'searching') return;
      const evaluation = evaluateConversationSearchCandidates(searchQueryRef.current, message.results);
      const best = evaluation.results
        .filter(result => result.status === 'candidate')
        .sort((a, b) => b.relevance - a.relevance)[0];
      if (!best) {
        const supportCategory = searchSupportCategoryRef.current;
        if (supportCategory) {
          void appendSupportCategoryReply(
            requestId,
            characterId,
            supportCategory,
            'مش لاقية مرجع عام واضح، ومش عايزة أفترض تفاصيل مش متأكدة منها. تحب تحكيلي أكتر؟'
          );
        } else {
          void appendConversationSearchMessage(
            requestId,
            characterId,
            'دورت في نتائج البحث المتاحة، لكن ملقتش نتيجة واضحة أقدر أعتمد عليها. ممكن تعيد صياغة السؤال؟'
          );
        }
        return;
      }

      searchCandidateRef.current = {
        title: best.title,
        url: best.url,
        hostname: best.hostname,
        snippet: best.snippet,
      };
      searchStageRef.current = 'reading';
      setConversationSearch({
        requestId,
        initialUrl: best.url,
        selectedResultUrl: best.url,
        status: 'reading',
        title: best.title,
        hostname: best.hostname,
      });
      return;
    }

    if (message.type === 'article_content' && searchStageRef.current === 'reading') {
      const candidate = searchCandidateRef.current;
      if (!candidate || parsedPageUrl.hostname.toLowerCase() !== candidate.hostname.toLowerCase()) return;

      const supportCategory = searchSupportCategoryRef.current;
      const excerpt = makeTransientReferenceExcerpt(message.text) || candidate.snippet;
      if (supportCategory) {
        const hasGuidanceSignal = Boolean(excerpt) &&
          containsRelevantConversationSupportGuidance(supportCategory, excerpt);
        if (!hasGuidanceSignal) {
          void appendSupportCategoryReply(
            requestId,
            characterId,
            supportCategory,
            'مش لاقية في الصفحة مرجع واضح يساعدني أختار رد مناسب، ومش عايزة أفترض إحساسك أو تفاصيل الموقف. تحب تحكيلي أكتر؟'
          );
          return;
        }
      }

      const character = selectedCharacter;
      if (!character || character.id !== characterId) return;
      const latestUserMessage = [...messagesRef.current].reverse().find(item => item.role === 'user');
      const content = composeConversationSearchReply({
        userMessage: latestUserMessage?.content || searchQueryRef.current,
        recentMessages: messagesRef.current.slice(-8),
        characterName: character.name,
        style: character.card.data.conversationStyle === 'bold' ? 'bold' : 'shy',
        botGender: character.card.data.botGender || 'female',
        title: candidate.title,
        hostname: candidate.hostname,
        excerpt,
        supportCategory,
      });
      void appendConversationSearchMessage(requestId, characterId, content);
    }
  };

  const startConversationSearch = async (
    rawMessage: string,
    characterId: string,
    chatRequestId: number,
    safeQueryOverride?: string
  ): Promise<boolean> => {
    const intent = safeQueryOverride
      ? { eligible: true as const, query: safeQueryOverride }
      : classifyConversationSearchIntent(rawMessage);
    if (!intent.eligible) return false;
    const settings = await StorageService.getSettings();
    if (
      !settings?.onlineSearchEnabled ||
      chatRequestId !== characterLoadRequestRef.current ||
      selectedCharacter?.id !== characterId
    ) return false;

    const initialUrl = buildConversationSearchUrl(intent.query);
    if (!initialUrl) return false;

    const requestId = ++searchRequestRef.current;
    searchCharacterRef.current = characterId;
    searchQueryRef.current = intent.query;
    searchStageRef.current = 'searching';
    searchCandidateRef.current = null;
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    searchTimeoutRef.current = setTimeout(() => {
      const supportCategory = searchSupportCategoryRef.current;
      if (supportCategory) {
        void appendSupportCategoryReply(
          requestId,
          characterId,
          supportCategory,
          'البحث اتأخر، ومش عايزة أفترض تفاصيل مش واضحة. تحب تحكيلي أكتر؟'
        );
        return;
      }
      const candidate = searchCandidateRef.current;
      const fallback = candidate?.snippet
        ? `ملخص النتيجة المتاحة: ${candidate.snippet}\n\nالمصدر: ${candidate.hostname}`
        : 'البحث اتأخر ومقدرتش أستخرج نتيجة. تقدر تعيد المحاولة أو تسألني بصياغة مختلفة.';
      void appendConversationSearchMessage(requestId, characterId, fallback);
    }, 20000);
    setConversationSearch({
      requestId,
      initialUrl,
      selectedResultUrl: null,
      status: 'searching',
    });
    return true;
  };

  const handleCharacterMediaResult = (requestId: string, result: RemoteCharacterMedia | null) => {
    const requestGeneration = mediaRequestGenerationRef.current[requestId];
    delete mediaRequestGenerationRef.current[requestId];
    const request = imageSearchRequests.find(item => item.id === requestId);
    setImageSearchRequests(current => current.filter(item => item.id !== requestId));
    if (requestGeneration !== mediaGenerationRef.current) return;
    if (!request || !result || selectedCharacter?.id !== request.characterId) return;
    if (!messages.some(message => message.id === request.messageId && message.role === 'assistant')) return;
    setRemoteCharacterMedia(current => ({ ...current, [request.messageId]: result }));
  };

  const sendMessage = async () => {
    if (!inputText.trim() || !selectedCharacter || sendInProgressRef.current) return;
    cancelConversationSearch();
    sendInProgressRef.current = true;
    mediaGenerationRef.current += 1;
    mediaRequestGenerationRef.current = {};
    setImageSearchRequests([]);
    setRemoteCharacterMedia({});
    const requestId = characterLoadRequestRef.current;
    const characterId = selectedCharacter.id;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: inputText.trim(),
      timestamp: new Date(),
    };

    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInputText('');
    setLoading(true);

    try {
      let responseContent = '';
      let responseAttachments: MessageAttachment[] = [];
      let replyScope: 'shared' | 'character' | undefined;
      let needsTeaching = false;
      let waitingForConversationSearch = false;

      const normalizedUserMessage = ReplyFactoryService.normalize(userMessage.content);
      if (['اسالني سؤال', 'اسال سؤال', 'اسالني'].includes(normalizedUserMessage)) {
        const question = await ConversationQuestionBankService.getRandomQuestion();
        responseContent = question?.text || 'لسه مفيش أسئلة محادثة مفعّلة. تقدر تضيف أسئلة من Read my mind! 📚.';
      }

      // Check for a genuine public lookup before accepting a canned local reply.
      // This lets current facts take priority while keeping ordinary chat local.
      const supportIntent = classifyConversationSupportIntent(userMessage.content);
      const searchNormalization = ReplyFactoryService.normalize(userMessage.content);
      const searchTokens = searchNormalization.split(' ').filter(Boolean);
      const searchIsAmbiguous = searchNormalization.length <= 2 ||
        (searchTokens.length === 1 && searchNormalization.length <= 3) ||
        /^(ده|دي|دا|هو|هي|اه|آه|لا|طيب|كده|هناك|هنا)$/.test(searchNormalization);
      const searchStarted = responseContent || searchIsAmbiguous
        ? false
        : await startConversationSearch(
          userMessage.content,
          characterId,
          requestId,
          supportIntent?.query
        );
      if (searchStarted) {
        searchSupportCategoryRef.current = supportIntent?.category || null;
        waitingForConversationSearch = true;
        responseContent = '';
        if (requestId === characterLoadRequestRef.current) setUnknownPrompt(null);
        if (requestId === characterLoadRequestRef.current) setTeachingMessageId(null);
        if (requestId === characterLoadRequestRef.current) setTeachingScope(null);
      }

      const learnedReply = responseContent || waitingForConversationSearch
        ? null
        : await ReplyFactoryService.findReply(
          selectedCharacter.id,
          userMessage.content,
          selectedCharacter.card.data.conversationStyle === 'bold' ? 'bold' : 'shy'
        );
      if (responseContent) {
        if (requestId === characterLoadRequestRef.current) setUnknownPrompt(null);
        if (requestId === characterLoadRequestRef.current) setTeachingMessageId(null);
        if (requestId === characterLoadRequestRef.current) setTeachingScope(null);
      } else if (waitingForConversationSearch) {
        // The selected public-information lookup will provide the reply.
      } else if (learnedReply) {
        responseContent = replaceCharacterVariables(
          learnedReply.reply.text,
          selectedCharacter.name,
          userProfile?.name || 'User',
          selectedCharacter.card.data.botGender || 'female',
          selectedCharacter.card.data.userAddressGender || 'neutral'
        );
        responseAttachments = await ReplyFactoryService.resolveReplyAttachments(learnedReply.reply, selectedCharacter.id);
        replyScope = learnedReply.scope;
        if (requestId === characterLoadRequestRef.current) setUnknownPrompt(null);
        if (requestId === characterLoadRequestRef.current) setTeachingMessageId(null);
      } else {
        const adultReply = getAdultConversationReply({
          userText: userMessage.content,
          recentMessages: messages.slice(-8),
          style: selectedCharacter.card.data.conversationStyle === 'bold' ? 'bold' : 'shy',
          botGender: selectedCharacter.card.data.botGender || 'female',
          adultContentEnabled: selectedCharacter.card.data.adultContentEnabled === true,
        });
        if (adultReply) {
          responseContent = adultReply.text;
          if (requestId === characterLoadRequestRef.current) setUnknownPrompt(null);
          if (requestId === characterLoadRequestRef.current) setTeachingMessageId(null);
          if (requestId === characterLoadRequestRef.current) setTeachingScope(null);
        } else {
          const normalized = ReplyFactoryService.normalize(userMessage.content);
          const tokens = normalized.split(' ').filter(Boolean);
          const ambiguous = normalized.length <= 2 ||
            (tokens.length === 1 && normalized.length <= 3) ||
            /^(ده|دي|دا|هو|هي|اه|آه|لا|طيب|كده|هناك|هنا)$/.test(normalized);
          if (ambiguous) {
            if (requestId === characterLoadRequestRef.current) setUnknownPrompt(null);
            responseContent = 'ممكن توضحلي تقصد إيه؟ اديني تفاصيل أكتر عشان أفهمك وأرد عليك بشكل مناسب.';
          } else {
            if (requestId === characterLoadRequestRef.current) setUnknownPrompt(userMessage.content);
            if (requestId === characterLoadRequestRef.current) setTeachingResponse('');
            if (requestId === characterLoadRequestRef.current) setTeachingScope(null);
            needsTeaching = true;
            responseContent = await TeachingQuestionBankService.getRandomPrompt(userMessage.content) || 'ممكن تعلّمني أرد عليك بإيه؟';
          }
        }
      }

      // A short pause gives the other side a natural typing moment without any model call.
      await new Promise(resolve => setTimeout(resolve, 550));

      if (waitingForConversationSearch) {
        if (requestId === characterLoadRequestRef.current) setMessages(newMessages);
        await saveMessages(newMessages, characterId);
      } else {
        const assistantMessage: Message = {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: responseContent,
          timestamp: new Date(),
          ...(responseAttachments.length > 0 ? { attachments: responseAttachments } : {}),
          ...(replyScope ? { replyScope } : {}),
        };

        if (needsTeaching) if (requestId === characterLoadRequestRef.current) setTeachingMessageId(assistantMessage.id);
        const finalMessages = [...newMessages, assistantMessage];
        if (requestId === characterLoadRequestRef.current) setMessages(finalMessages);
        await saveMessages(finalMessages, characterId);
        if (characterMediaSearchEnabledRef.current && requestId === characterLoadRequestRef.current && selectedCharacter?.id === characterId) {
          const mediaQuery = buildCharacterMediaQuery(
            userMessage.content,
            responseContent,
            selectedCharacter.card.data.conversationStyle === 'bold' ? 'bold' : 'shy',
            selectedCharacter.card.data.botGender || 'female'
          );
          if (mediaQuery) {
            const mediaRequest: CharacterMediaRequest = {
              id: `character_media_${assistantMessage.id}`,
              messageId: assistantMessage.id,
              characterId,
              query: mediaQuery,
            };
            mediaRequestGenerationRef.current[mediaRequest.id] = mediaGenerationRef.current;
            setImageSearchRequests(current => [...current, mediaRequest]);
          }
        }
      }
    } catch (error) {
      console.error('Error handling local reply:', error);
      const fallbackMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: 'حصلت مشكلة وأنا بحاول أقرأ أو أحفظ الردود. جرّب تبعت الرسالة تاني.',
        timestamp: new Date(),
      };
      const fallbackMessages = [...newMessages, fallbackMessage];
      if (requestId === characterLoadRequestRef.current) setMessages(fallbackMessages);
      try {
        await saveMessages(fallbackMessages, characterId);
      } catch (saveError) {
        console.error('Error saving local error message:', saveError);
      }
    } finally {
      sendInProgressRef.current = false;
      if (requestId === characterLoadRequestRef.current) setLoading(false);
    }
  };

  const clearChat = async () => {
    const targetCharacterId = selectedCharacter?.id;
    const targetCharacterName = selectedCharacter?.name || 'current character';
    const requestId = characterLoadRequestRef.current;
    const attachmentsBeingCleared = messages.flatMap(message => message.attachments || []);
    if (!targetCharacterId) return;
    if (sendInProgressRef.current) {
      Alert.alert('الرسالة لسه بتتحفظ', 'استنى إرسال الرد الحالي يكتمل قبل مسح المحادثة.');
      return;
    }
    const characterName = targetCharacterName;
    Alert.alert(
      'Clear Chat',
      `Are you sure you want to clear all messages with ${characterName}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            if (requestId !== characterLoadRequestRef.current || selectedCharacter?.id !== targetCharacterId) return;
            if (sendInProgressRef.current) {
              Alert.alert('الرسالة لسه بتتحفظ', 'استنى إرسال الرد الحالي يكتمل قبل مسح المحادثة.');
              return;
            }
            cancelConversationSearch();
            try {
              await StorageService.clearMessages(targetCharacterId);
              await ReplyFactoryService.discardAttachmentsIfUnreferenced(attachmentsBeingCleared);
              if (requestId !== characterLoadRequestRef.current || selectedCharacter?.id !== targetCharacterId) return;
              setMessages([]);
              mediaGenerationRef.current += 1;
              mediaRequestGenerationRef.current = {};
              setImageSearchRequests([]);
              setRemoteCharacterMedia({});
              setUnknownPrompt(null);
              setTeachingMessageId(null);
              setTeachingResponse('');
              setTeachingScope(null);
              setEditingMessage(null);
            } catch (error) {
              Alert.alert('تعذر مسح المحادثة', error instanceof Error ? error.message : 'حصلت مشكلة أثناء مسح المحادثة.');
            }
          },
        },
      ]
    );
  };

  const deleteMessage = async (messageId: string) => {
    const targetCharacterId = selectedCharacter?.id;
    const requestId = characterLoadRequestRef.current;
    const messageSnapshot = messages;
    if (!targetCharacterId) return;
    if (sendInProgressRef.current) {
      Alert.alert('الرسالة لسه بتتحفظ', 'استنى إرسال الرد الحالي يكتمل قبل حذف رسالة.');
      return;
    }
    Alert.alert(
      'Delete Message',
      'Are you sure you want to delete this message?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            if (requestId !== characterLoadRequestRef.current || selectedCharacter?.id !== targetCharacterId) return;
            if (sendInProgressRef.current) {
              Alert.alert('الرسالة لسه بتتحفظ', 'استنى إرسال الرد الحالي يكتمل قبل حذف رسالة.');
              return;
            }
            const targetIndex = messageSnapshot.findIndex(msg => msg.id === messageId);
            if (targetIndex < 0) return;
            const targetMessage = messageSnapshot[targetIndex];
            const pairedAssistant = targetMessage.role === 'user'
              ? messageSnapshot[targetIndex + 1]
              : undefined;
            const removedMessageIds = new Set([
              messageId,
              ...(pairedAssistant?.role === 'assistant' ? [pairedAssistant.id] : []),
            ]);
            const updatedMessages = messageSnapshot.filter(msg => !removedMessageIds.has(msg.id));
            const removedAttachments = messageSnapshot
              .filter(msg => removedMessageIds.has(msg.id))
              .flatMap(msg => msg.attachments || []);
            try {
              await saveMessages(updatedMessages, targetCharacterId);
              await ReplyFactoryService.discardAttachmentsIfUnreferenced(removedAttachments);
              if (requestId === characterLoadRequestRef.current && selectedCharacter?.id === targetCharacterId) {
                setMessages(updatedMessages);
                mediaGenerationRef.current += 1;
                mediaRequestGenerationRef.current = {};
                setImageSearchRequests([]);
                setRemoteCharacterMedia({});
              }
            } catch (error) {
              Alert.alert('تعذر حذف الرسالة', error instanceof Error ? error.message : 'حصلت مشكلة أثناء حفظ التعديل.');
            }
          },
        },
      ]
    );
  };

  const startEditMessage = (messageId: string, content: string, attachments: MessageAttachment[] = []) => {
    setEditingMessage({ id: messageId, content, attachments });
  };

  const pickEditAttachments = async () => {
    if (!selectedCharacter || !editingMessage) return;
    const requestId = characterLoadRequestRef.current;
    const targetCharacterId = selectedCharacter.id;
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsMultipleSelection: true,
        allowsEditing: false,
        selectionLimit: 5,
        quality: 1,
      });
      if (requestId !== characterLoadRequestRef.current || result.canceled || !result.assets?.length) return;
      const remainingSlots = Math.max(0, 5 - editingMessage.attachments.length);
      if (remainingSlots === 0) {
        Alert.alert('Attachment limit', 'A message can contain up to five images.');
        return;
      }
      const selectedAssets = result.assets.slice(0, remainingSlots);
      if (selectedAssets.length < result.assets.length) {
        Alert.alert('Attachment limit', 'Only the first five attachments can be kept in one reply.');
      }

      const savedAttachments = await ReplyFactoryService.saveCharacterPickedAttachments(targetCharacterId, selectedAssets);
      if (requestId !== characterLoadRequestRef.current) {
        await ReplyFactoryService.discardAttachmentsIfUnreferenced(savedAttachments);
        return;
      }
      setEditingMessage(current => current
        ? { ...current, attachments: [...current.attachments, ...savedAttachments] }
        : current);
    } catch (error) {
      console.error('Error selecting chat media:', error);
      Alert.alert('Media Error', 'Could not add the selected image.');
    }
  };

  const removeEditAttachment = (attachmentId: string) => {
    const removed = editingMessage?.attachments.find(item => item.id === attachmentId);
    if (removed) {
      void ReplyFactoryService.discardAttachmentsIfUnreferenced([removed]);
    }
    setEditingMessage(current => current
      ? { ...current, attachments: current.attachments.filter(item => item.id !== attachmentId) }
      : current);
  };

  const saveEditMessage = async () => {
    if (!editingMessage) return;
    mediaGenerationRef.current += 1;
    mediaRequestGenerationRef.current = {};
    setImageSearchRequests([]);
    setRemoteCharacterMedia({});
    const requestId = characterLoadRequestRef.current;
    const targetCharacter = selectedCharacter;
    const targetCharacterId = targetCharacter?.id;
    const content = editingMessage.content.trim();
    if (!content && editingMessage.attachments.length === 0) return;

    const messageIndex = messages.findIndex(msg => msg.id === editingMessage.id);
    const originalMessage = messages[messageIndex];
    if (messageIndex < 0 || !originalMessage) return;
    const pairedAssistantSnapshot = messages[messageIndex + 1];
    const previousMessageAttachments = [
      ...(originalMessage.attachments || []),
      ...(pairedAssistantSnapshot?.role === 'assistant' ? (pairedAssistantSnapshot.attachments || []) : []),
    ];

    let updatedMessages = messages.map(msg =>
      msg.id === editingMessage.id
        ? { ...msg, content, attachments: editingMessage.attachments }
        : msg
    );

    try {
      if (selectedCharacter && originalMessage.role === 'user') {
        // Editing a user bubble must refresh its paired assistant bubble in place.
        const assistantIndex = messageIndex + 1;
        const pairedAssistant = updatedMessages[assistantIndex];
        if (pairedAssistant?.role === 'assistant') {
          const normalizedEditedMessage = ReplyFactoryService.normalize(content);
          const conversationQuestion = ['اسالني سؤال', 'اسال سؤال', 'اسالني'].includes(normalizedEditedMessage)
            ? await ConversationQuestionBankService.getRandomQuestion()
            : null;
          if (requestId !== characterLoadRequestRef.current) return;
          const learnedReply = conversationQuestion
            ? null
            : await ReplyFactoryService.findReply(targetCharacter?.id || '', content);
          if (requestId !== characterLoadRequestRef.current) return;
          let responseContent: string;
          let responseAttachments: MessageAttachment[] = [];
          let replyScope: 'shared' | 'character' | undefined;

          if (conversationQuestion) {
            responseContent = conversationQuestion.text;
            setUnknownPrompt(null);
            setTeachingMessageId(null);
            setTeachingScope(null);
          } else if (normalizedEditedMessage === 'اسالني سؤال' || normalizedEditedMessage === 'اسال سؤال' || normalizedEditedMessage === 'اسالني') {
            responseContent = 'لسه مفيش أسئلة محادثة مفعّلة. تقدر تضيف أسئلة من Read my mind! 📚.';
            setUnknownPrompt(null);
            setTeachingMessageId(null);
            setTeachingScope(null);
          } else if (learnedReply) {
            responseContent = replaceCharacterVariables(
              learnedReply.reply.text,
              selectedCharacter.name,
              userProfile?.name || 'User',
              selectedCharacter.card.data.botGender || 'female',
              selectedCharacter.card.data.userAddressGender || 'neutral'
            );
            responseAttachments = await ReplyFactoryService.resolveReplyAttachments(learnedReply.reply, selectedCharacter.id);
            replyScope = learnedReply.scope;
            setUnknownPrompt(null);
            setTeachingMessageId(null);
            setTeachingScope(null);
          } else {
            const normalized = ReplyFactoryService.normalize(content);
            const tokens = normalized.split(' ').filter(Boolean);
            const ambiguous = normalized.length <= 2 ||
              (tokens.length === 1 && normalized.length <= 3) ||
              /^(ده|دي|دا|هو|هي|اه|آه|لا|طيب|كده|هناك|هنا)$/.test(normalized);
            if (ambiguous) {
              setUnknownPrompt(null);
              setTeachingMessageId(null);
              setTeachingScope(null);
              responseContent = 'ممكن توضحلي تقصد إيه؟ اديني تفاصيل أكتر عشان أفهمك وأرد عليك بشكل مناسب.';
            } else {
              setUnknownPrompt(content);
              setTeachingMessageId(pairedAssistant.id);
              setTeachingResponse('');
              setTeachingScope(null);
              responseContent = await TeachingQuestionBankService.getRandomPrompt(content) || 'ممكن تعلّمني أرد عليك بإيه؟';
              if (requestId !== characterLoadRequestRef.current) return;
            }
          }

          updatedMessages[assistantIndex] = {
            ...pairedAssistant,
            content: responseContent,
            attachments: responseAttachments,
            replyScope,
            timestamp: new Date(),
          };
        }
      }

      if (requestId !== characterLoadRequestRef.current || selectedCharacter?.id !== targetCharacterId) return;
      await saveMessages(updatedMessages, targetCharacterId);
      await ReplyFactoryService.discardAttachmentsIfUnreferenced(previousMessageAttachments);
      if (requestId === characterLoadRequestRef.current && selectedCharacter?.id === targetCharacterId) {
        setMessages(updatedMessages);
      }

      if (targetCharacter && originalMessage.role === 'assistant') {
        let originalPrompt = '';
        for (let index = messageIndex - 1; index >= 0; index -= 1) {
          if (messages[index].role === 'user') {
            originalPrompt = messages[index].content;
            break;
          }
        }
        if (originalPrompt.trim()) {
          if (originalMessage.replyScope === 'character' || originalMessage.replyScope === 'shared') {
            try {
              if (originalMessage.replyScope === 'character') {
                await ReplyFactoryService.addCharacterReply(
                  targetCharacter.id,
                  originalPrompt,
                  content,
                  editingMessage.attachments
                );
                Alert.alert('تم إرسال التصحيح للمراجعة', 'النسخة المعدلة هتفضل غير مستخدمة لحد ما تعتمدها من قسم «مقترحات تحتاج مراجعة».');
              } else {
                await ReplyFactoryService.addReply(
                  originalPrompt,
                  content,
                  editingMessage.attachments,
                  'phrase',
                  'user_taught',
                  'pending_review'
                );
              }
            } catch (knowledgeError) {
              Alert.alert(
                'تم تعديل المحادثة، لكن لم يُحفظ الرد',
                knowledgeError instanceof Error
                  ? knowledgeError.message
                  : 'تم حفظ تعديل الرسالة في المحادثة، لكن تعذر حفظ الرد في مساحة المعرفة.'
              );
            }
          } else {
            Alert.alert(
              'تم تعديل الرسالة',
              'اتحفظ تعديل الرسالة في المحادثة فقط. لم نضف الرد للمصنع لأن نطاق الرسالة الأصلي غير معروف؛ استخدم مسار التعليم لاختيار مكان الحفظ.'
            );
          }
        }
      }
    } catch (error) {
      await ReplyFactoryService.discardAttachmentsIfUnreferenced(editingMessage.attachments);
      console.error('Could not update the edited chat message:', error);
      Alert.alert(
        'تعذر تحديث المحادثة',
        error instanceof Error ? error.message : 'تم تعديل الرسالة، لكن تعذر تحديث الرد المقابل أو حفظه.'
      );
    }

    if (requestId === characterLoadRequestRef.current && selectedCharacter?.id === targetCharacterId) {
      setEditingMessage(null);
    }
  };

  const cancelEditMessage = () => {
    if (editingMessage) {
      void ReplyFactoryService.discardAttachmentsIfUnreferenced(editingMessage.attachments);
    }
    setEditingMessage(null);
  };

  const persistTaughtReply = async (replyScope: 'shared' | 'character') => {
    if (!selectedCharacter || !unknownPrompt || !teachingMessageId || !teachingResponse.trim()) return;
    const requestId = characterLoadRequestRef.current;
    const targetCharacter = selectedCharacter;
    const targetCharacterId = targetCharacter.id;
    const prompt = unknownPrompt;
    const targetMessageId = teachingMessageId;
    const messageSnapshot = messages;
    const previousAttachments = messageSnapshot.find(message => message.id === targetMessageId)?.attachments || [];
    try {
      const response = teachingResponse.trim();
      if (replyScope === 'character') {
        await ReplyFactoryService.addCharacterReply(targetCharacterId, prompt, response);
        Alert.alert('تم حفظ الاقتراح للمراجعة', 'الرد مش هيظهر للشخصية دي إلا بعد اعتماده من قسم «مقترحات تحتاج مراجعة»، وهيفضل خاص بيها.');
      } else {
        await ReplyFactoryService.addReply(prompt, response, [], 'phrase', 'user_taught', 'pending_review');
        Alert.alert('تم إرسال الاقتراح للمراجعة', 'مش هيظهر في ردود الشخصيات إلا بعد اعتماده من قسم «مقترحات تحتاج مراجعة».');
      }

      const updatedMessages = messageSnapshot.map(message => message.id === targetMessageId
        ? { ...message, content: replaceCharacterVariables(
            response,
            targetCharacter.name,
            userProfile?.name || 'User',
            targetCharacter.card.data.botGender || 'female',
            targetCharacter.card.data.userAddressGender || 'neutral'
          ), attachments: [], ...(replyScope === 'character' ? { replyScope } : {}), timestamp: new Date() }
        : message);
      await saveMessages(updatedMessages, targetCharacterId);
      await ReplyFactoryService.discardAttachmentsIfUnreferenced(previousAttachments);
      if (requestId === characterLoadRequestRef.current && selectedCharacter?.id === targetCharacterId) {
        setMessages(updatedMessages);
        setTeachingResponse('');
        setTeachingScope(null);
        setUnknownPrompt(null);
        setTeachingMessageId(null);
      }
    } catch (error) {
      Alert.alert('تعذر الحفظ', error instanceof Error ? error.message : 'حصلت مشكلة أثناء حفظ الرد.');
    }
  };

  const saveTaughtReply = async () => {
    if (!teachingScope) {
      Alert.alert('اختار مكان الحفظ', 'حدد هل الرد ده معلومة مشتركة لكل الشخصيات ولا خاصة بالشخصية الحالية.');
      return;
    }
    if (!teachingResponse.trim()) return;

    const looksPersonal = ReplyFactoryService.isCharacterSpecificTriggerText(unknownPrompt || '') ||
      ReplyFactoryService.isCharacterSpecificReplyText(teachingResponse);
    if (teachingScope === 'shared' && looksPersonal) {
      Alert.alert(
        'تنبيه خصوصية',
        'العبارة أو الرد ممكن يحتوي على معلومة شخصية، لذلك مش هنسمح بإضافته للمكتبة المشتركة بهذه الصياغة. تقدر تحفظه في ذاكرة الشخصية الحالية أو تلغي وتعيد صياغته كمعلومة عامة.',
        [
          { text: 'إلغاء وإعادة الصياغة', style: 'cancel' },
          { text: 'حفظ في ذاكرة الشخصية', onPress: () => persistTaughtReply('character') },
        ]
      );
      return;
    }
    await persistTaughtReply(teachingScope);
  };

  const openAvatarViewer = (avatarUri: string, name: string) => {
    if (avatarUri && avatarUri !== 'default_asset') {
      setSelectedAvatarUri(avatarUri);
      setSelectedAvatarName(name);
      setImageViewerVisible(true);
    }
  };

  const closeAvatarViewer = () => {
    setImageViewerVisible(false);
    setSelectedAvatarUri(null);
    setSelectedAvatarName(null);
  };

  const renderMessage = ({ item }: { item: Message }) => {
    const isUser = item.role === 'user';
    const displayName = isUser ? (userProfile?.name || 'You') : (selectedCharacter?.name || 'Assistant');
    const avatarSource = isUser ? userProfile?.avatar : selectedCharacter?.avatar;
    const isEditing = editingMessage?.id === item.id;

    return (
      <View style={[
        styles.messageContainer,
        isUser ? styles.userMessageContainer : styles.assistantMessageContainer
      ]}>
        <View style={styles.messageHeader}>
          <TouchableOpacity
            onPress={() => avatarSource && openAvatarViewer(avatarSource, displayName)}
            disabled={!avatarSource || avatarSource === 'default_asset'}
          >
            {avatarSource ? (
              <Avatar.Image 
                size={32} 
                source={avatarSource === 'default_asset' 
                  ? require('../../assets/default.png') 
                  : { uri: avatarSource }} 
              />
            ) : (
              <Avatar.Text size={32} label={displayName.charAt(0)} />
            )}
          </TouchableOpacity>
          <Paragraph style={styles.messageName}>{displayName}</Paragraph>
        </View>
        <Card style={[
          styles.messageCard,
          isUser ? styles.userMessage : styles.assistantMessage
        ]}>
          <Card.Content style={styles.messageCardContent}>
            {/* Dropdown Menu - Top Right Corner */}
            {!isEditing && (
              <View style={styles.messageMenuContainer}>
                <Menu
                  visible={messageMenuVisible === item.id}
                  onDismiss={() => setMessageMenuVisible(null)}
                  anchor={
                    <IconButton
                      icon="dots-vertical"
                      size={16}
                      iconColor={isUser ? "#fff" : "#999"}
                      onPress={() => setMessageMenuVisible(item.id)}
                      style={styles.messageMenuButton}
                    />
                  }
                >
                  <Menu.Item
                    onPress={() => {
                      setMessageMenuVisible(null);
                      startEditMessage(item.id, item.content, item.attachments || []);
                    }}
                    title="Edit"
                    leadingIcon="pencil"
                  />
                  <Menu.Item
                    onPress={() => {
                      setMessageMenuVisible(null);
                      deleteMessage(item.id);
                    }}
                    title="Delete"
                    leadingIcon="close"
                  />
                </Menu>
              </View>
            )}

            {isEditing ? (
              <View style={styles.editContainer}>
                <TextInput
                  value={editingMessage.content}
                  onChangeText={(text) => setEditingMessage({ ...editingMessage, content: text })}
                  multiline
                  mode="outlined"
                  style={styles.editInput}
                  autoFocus
                />
                <View style={styles.editingAttachments}>
                  {editingMessage.attachments.map(attachment => (
                    <View key={attachment.id} style={styles.editingAttachment}>
                      <Image source={{ uri: attachment.uri }} style={styles.editingAttachmentImage} />
                      <IconButton
                        icon="close-circle"
                        size={20}
                        onPress={() => removeEditAttachment(attachment.id)}
                        style={styles.removeAttachmentButton}
                      />
                    </View>
                  ))}
                </View>
                <View style={styles.editActions}>
                  <Button
                    mode="text"
                    onPress={cancelEditMessage}
                    textColor="#666"
                    style={styles.editActionButton}
                  >
                    Cancel
                  </Button>
                  <Button
                    mode="outlined"
                    icon="image-plus"
                    compact
                    onPress={pickEditAttachments}
                    style={styles.editActionButton}
                  >
                    Add media
                  </Button>
                  <Button
                    mode="contained"
                    onPress={saveEditMessage}
                    disabled={!editingMessage.content.trim() && editingMessage.attachments.length === 0}
                    style={styles.editActionButton}
                  >
                    Save
                  </Button>
                </View>
              </View>
            ) : (
              <>
                {item.attachments?.map(attachment => (
                  <TouchableOpacity
                    key={attachment.id}
                    onPress={() => openAvatarViewer(attachment.uri, 'Message attachment')}
                    activeOpacity={0.9}
                  >
                    <Image
                      source={{ uri: attachment.uri }}
                      style={styles.messageAttachment}
                      resizeMode="contain"
                    />
                  </TouchableOpacity>
                ))}
                {!isUser && remoteCharacterMedia[item.id] && (
                  <ExpoImage
                    source={{ uri: remoteCharacterMedia[item.id].uri }}
                    style={styles.remoteCharacterMedia}
                    contentFit="contain"
                    cachePolicy="none"
                    autoplay
                    transition={150}
                    accessibilityLabel={remoteCharacterMedia[item.id].title || 'Character image'}
                    onError={() => setRemoteCharacterMedia(current => {
                      const next = { ...current };
                      delete next[item.id];
                      return next;
                    })}
                  />
                )}
                {!!item.content && (
                  <Paragraph style={[
                    styles.messageText,
                    isUser ? styles.userMessageText : styles.assistantMessageText
                  ]}>
                    {item.content}
                  </Paragraph>
                )}
                {!isUser && item.id === teachingMessageId && unknownPrompt && (
                  <View style={styles.inlineTeaching}>
                    <Paragraph style={styles.replyCount}>معاينة الرد المقترح — اختار مكان حفظه قبل الإرسال:</Paragraph>
                    <TextInput
                      value={teachingResponse}
                      onChangeText={setTeachingResponse}
                      placeholder="اكتب الرد المناسب..."
                      mode="outlined"
                      dense
                      multiline
                      style={styles.inlineTeachingInput}
                    />
                    {!!teachingResponse.trim() && (
                      <Paragraph style={styles.replyCount}>المعاينة: {teachingResponse.trim()}</Paragraph>
                    )}
                    <SegmentedButtons
                      value={teachingScope || ''}
                      onValueChange={value => setTeachingScope(value as 'shared' | 'character')}
                      buttons={[
                        { value: 'shared', label: 'مشترك لكل الشخصيات' },
                        { value: 'character', label: 'خاص بالشخصية دي' },
                      ]}
                    />
                    <Button
                      compact
                      mode="contained"
                      onPress={saveTaughtReply}
                      disabled={!teachingResponse.trim() || !teachingScope}
                      style={styles.inlineTeachingButton}
                    >
                      حفظ الرد
                    </Button>
                  </View>
                )}
              </>
            )}
          </Card.Content>
        </Card>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView 
        style={styles.flex} 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <IconButton
            icon="chevron-left"
            size={24}
            onPress={() => navigation.navigate('Characters')}
            style={styles.chevronButton}
          />
          <TouchableOpacity
            onPress={() => selectedCharacter?.avatar && openAvatarViewer(selectedCharacter.avatar, selectedCharacter.name)}
            disabled={!selectedCharacter?.avatar || selectedCharacter.avatar === 'default_asset'}
          >
            {selectedCharacter && selectedCharacter.avatar ? (
              <Avatar.Image
                size={40}
                source={selectedCharacter.avatar === 'default_asset' 
                  ? require('../../assets/default.png') 
                  : { uri: selectedCharacter.avatar }}
                style={styles.headerAvatar}
              />
            ) : (
              <Avatar.Text
                size={40}
                label={selectedCharacter ? selectedCharacter.name.charAt(0) : 'C'}
                style={styles.headerAvatar}
              />
            )}
          </TouchableOpacity>
        </View>
        
        <View style={styles.headerCenter}>
          <TouchableOpacity 
            onPress={() => selectedCharacter && navigation.navigate('CharacterDetail', { characterId: selectedCharacter.id })}
            disabled={!selectedCharacter}
          >
            <Title style={styles.headerTitle}>
              {selectedCharacter ? selectedCharacter.name : 'Chat'}
            </Title>
          </TouchableOpacity>
          {conversationSearch && (conversationSearch.status === 'searching' || conversationSearch.status === 'reading') && (
            <Paragraph style={styles.searchingIndicator}>بتبحث على الإنترنت</Paragraph>
          )}
        </View>
        
        <View style={styles.headerRight}>
          <Menu
            visible={menuVisible}
            onDismiss={() => setMenuVisible(false)}
            anchor={
              <IconButton
                icon="menu"
                size={24}
                onPress={() => setMenuVisible(true)}
              />
            }
          >
            <Menu.Item
              onPress={() => {
                setMenuVisible(false);
                navigation.navigate('Home');
              }}
              title="Home"
              leadingIcon="home"
            />
            <Menu.Item
              onPress={() => {
                setMenuVisible(false);
                navigation.navigate('Profile');
              }}
              title="Profile"
              leadingIcon="account"
            />
            <Menu.Item
              onPress={() => {
                setMenuVisible(false);
                navigation.navigate('Characters');
              }}
              title="Manage Characters"
              leadingIcon="account-group"
            />
            <Menu.Item
              onPress={() => {
                setMenuVisible(false);
                navigation.navigate('Books');
              }}
              title="Interactive Books"
              leadingIcon="book-multiple"
            />
            <Menu.Item
              onPress={() => {
                setMenuVisible(false);
                navigation.navigate('Settings');
              }}
              title="Settings"
              leadingIcon="cog"
            />
            <Menu.Item
              onPress={() => {
                setMenuVisible(false);
                clearChat();
              }}
              title="Clear Chat"
              leadingIcon="delete"
            />
          </Menu>
        </View>
      </View>

      {messages.length === 0 ? (
        <View style={styles.emptyContainer}>
          {selectedCharacter ? (
            <>
              <TouchableOpacity
                onPress={() => selectedCharacter.avatar && openAvatarViewer(selectedCharacter.avatar, selectedCharacter.name)}
                disabled={!selectedCharacter.avatar || selectedCharacter.avatar === 'default_asset'}
              >
                {selectedCharacter.avatar ? (
                  <Avatar.Image
                    size={120}
                    source={selectedCharacter.avatar === 'default_asset' 
                      ? require('../../assets/default.png') 
                      : { uri: selectedCharacter.avatar }}
                    style={styles.largeAvatar}
                  />
                ) : (
                  <Avatar.Text
                    size={120}
                    label={selectedCharacter.name.charAt(0)}
                    style={styles.largeAvatar}
                  />
                )}
              </TouchableOpacity>
              
              <Title style={styles.characterTitle}>
                {selectedCharacter.name}
              </Title>
              
              <Paragraph style={styles.characterSubtitle}>
                AI Character
              </Paragraph>
              
              <Paragraph style={styles.greetingText}>
                Say Hello to {selectedCharacter.name}
              </Paragraph>
            </>
          ) : (
            <>
              <Title style={styles.noCharacterTitle}>
                No Character Selected
              </Title>
              <Paragraph style={styles.noCharacterText}>
                Select a character from the menu to start chatting
              </Paragraph>
            </>
          )}

        </View>
      ) : (
        <FlatList
          ref={flatListRef}
          data={messages}
          renderItem={renderMessage}
          keyExtractor={(item) => item.id}
          style={styles.messagesList}
          contentContainerStyle={styles.messagesContent}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd()}
        />
      )}

      {conversationSearch && selectedCharacter?.id === searchCharacterRef.current && (
        <View style={styles.conversationSearchBrowser}>
          <ConversationSearchBrowser
            key={`${conversationSearch.requestId}:${conversationSearch.status}`}
            initialUrl={conversationSearch.initialUrl}
            selectedResultUrl={conversationSearch.selectedResultUrl}
            onPageMessage={(message, pageUrl) => handleConversationSearchPageMessage(
              conversationSearch.requestId,
              searchCharacterRef.current || '',
              message,
              pageUrl
            )}
            onError={() => {
              const supportCategory = searchSupportCategoryRef.current;
              if (supportCategory) {
                const triggerByCategory: Record<ConversationSupportCategory, string> = {
                  stress: 'قلقان', sadness: 'متضايق', anger: 'متضايق',
                  confusion: 'مش عارف', loneliness: 'حاسس بالوحدة',
                  encouragement: 'محتاج تشجيع',
                };
                void ReplyFactoryService.findReply(
                  searchCharacterRef.current || '',
                  triggerByCategory[supportCategory],
                  selectedCharacter?.card.data.conversationStyle === 'bold' ? 'bold' : 'shy'
                ).then(match => appendConversationSearchMessage(
                  conversationSearch.requestId,
                  searchCharacterRef.current || '',
                  match
                    ? match.reply.text
                    : 'مش عايزة أفترض تفاصيل مش واضحة. تحب تحكيلي أكتر؟'
                ));
              } else {
                void appendConversationSearchMessage(
                  conversationSearch.requestId,
                  searchCharacterRef.current || '',
                  'تعذر إكمال البحث. ممكن تعيد المحاولة أو تسألني بصياغة مختلفة؟'
                );
              }
            }}
          />
        </View>
      )}

      {/* Teaching stays inside the unanswered assistant bubble; no extra chat row or dialog. */}

      <View style={styles.inputContainer}>
        <TextInput
          label="Type a message..."
          value={inputText}
          onChangeText={setInputText}
          mode="outlined"
          style={styles.textInput}
          multiline
          onSubmitEditing={sendMessage}
          disabled={loading}
        />
        <IconButton
          icon={loading ? "loading" : "send"}
          mode="contained"
          onPress={sendMessage}
          disabled={!inputText.trim() || loading || !selectedCharacter}
          style={styles.sendButton}
          iconColor="#fff"
          containerColor="#2196f3"
        />
      </View>

      {loading && (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" />
          <Paragraph style={styles.loadingText}>
            {selectedCharacter?.name || 'Assistant'} is writing...
          </Paragraph>
        </View>
      )}



      <ImageViewerModal
        visible={imageViewerVisible}
        imageUri={selectedAvatarUri}
        title={selectedAvatarName ? `${selectedAvatarName}'s Avatar` : 'Avatar'}
        onClose={closeAvatarViewer}
      />
      {imageSearchRequests.map(request => (
        <WebImageSearchBridge key={request.id} request={request} onResult={handleCharacterMediaResult} />
      ))}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BookColors.surface,
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: BookColors.surface,
    elevation: 4,
    shadowColor: BookColors.shadow,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    borderBottomWidth: 1,
    borderBottomColor: BookColors.primaryLight,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 60,
  },
  chevronButton: {
    marginRight: 0,
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
  },
  headerRight: {
    width: 60,
    alignItems: 'flex-end',
  },
  headerAvatar: {
    marginLeft: 8,
    // No additional styles needed
  },
  searchingIndicator: {
    fontSize: 10,
    color: BookColors.onSurfaceVariant,
    marginLeft: 6,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    fontFamily: BookTypography.serif,
    color: BookColors.onSurface,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  largeAvatar: {
    marginBottom: 24,
  },
  characterTitle: {
    fontSize: 28,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 8,
    color: '#000',
  },
  characterSubtitle: {
    fontSize: 16,
    textAlign: 'center',
    color: '#666',
    marginBottom: 32,
  },
  greetingText: {
    fontSize: 18,
    textAlign: 'center',
    color: '#333',
    marginBottom: 24,
  },
  noCharacterTitle: {
    fontSize: 24,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 8,
    color: '#333',
  },
  noCharacterText: {
    fontSize: 16,
    textAlign: 'center',
    color: '#666',
    marginBottom: 32,
    paddingHorizontal: 16,
  },
  modelInfo: {
    textAlign: 'center',
    color: '#999',
    fontSize: 14,
    position: 'absolute',
    bottom: 100,
  },
  messagesList: {
    flex: 1,
  },
  messagesContent: {
    padding: 8,
  },
  messageContainer: {
    marginBottom: 16,
    maxWidth: '85%',
  },
  userMessageContainer: {
    alignSelf: 'flex-end',
  },
  assistantMessageContainer: {
    alignSelf: 'flex-start',
  },
  messageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
    justifyContent: 'space-between',
  },
  messageName: {
    marginLeft: 8,
    fontSize: 12,
    fontWeight: 'bold',
    color: '#666',
    flex: 1,
  },
  messageCardContent: {
    position: 'relative',
  },
  messageMenuContainer: {
    position: 'absolute',
    top: 8,
    right: 8,
    zIndex: 1,
  },
  messageMenuButton: {
    margin: 0,
    width: 24,
    height: 24,
    opacity: 0.7,
  },
  editContainer: {
    width: '100%',
  },
  editInput: {
    marginBottom: 12,
    minHeight: 60,
  },
  editActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  editingAttachments: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  editingAttachment: {
    position: 'relative',
  },
  editingAttachmentImage: {
    width: 76,
    height: 76,
    borderRadius: 8,
  },
  removeAttachmentButton: {
    position: 'absolute',
    top: -10,
    right: -10,
    margin: 0,
    backgroundColor: '#fff',
  },
  remoteCharacterMedia: {
    width: 220,
    height: 190,
    borderRadius: 10,
    marginBottom: 8,
    backgroundColor: '#eee',
  },
  messageAttachment: {
    width: 220,
    height: 190,
    borderRadius: 10,
    marginBottom: 8,
    backgroundColor: '#eee',
  },
  editActionButton: {
    minWidth: 80,
  },
  messageCard: {
    marginLeft: 40,
  },
  userMessage: {
    backgroundColor: '#2196f3',
  },
  assistantMessage: {
    backgroundColor: '#fff',
  },
  messageText: {
    fontSize: 16,
  },
  inlineTeaching: {
    marginTop: 6,
    width: 220,
    maxWidth: '100%',
    gap: 4,
  },
  inlineTeachingInput: {
    minHeight: 38,
    maxHeight: 72,
    backgroundColor: '#fff',
  },
  replyCount: {
    color: BookColors.onSurfaceVariant,
    fontSize: 12,
    lineHeight: 18,
  },
  inlineTeachingButton: {
    alignSelf: 'flex-end',
    minHeight: 30,
  },
  userMessageText: {
    color: '#fff',
  },
  assistantMessageText: {
    color: '#000',
  },
  inputContainer: {
    flexDirection: 'row',
    padding: 16,
    backgroundColor: '#fff',
    alignItems: 'flex-end',
  },
  textInput: {
    flex: 1,
    marginRight: 8,
    maxHeight: 100,
  },
  sendButton: {
    borderRadius: 24,
    alignSelf: 'flex-end',
  },
  conversationSearchContainer: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: BookColors.primaryLight,
  },
  conversationSearchHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  conversationSearchLabel: {
    flex: 1,
    color: BookColors.onSurfaceVariant,
  },
  conversationSearchSource: {
    fontWeight: '600',
    marginBottom: 4,
  },
  conversationSearchBrowser: {
    position: 'absolute',
    width: 1,
    height: 1,
    opacity: 0,
    overflow: 'hidden',
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
    backgroundColor: '#fff',
  },
  loadingText: {
    marginLeft: 8,
    color: '#666',
  },
});