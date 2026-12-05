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
} from 'react-native-paper';
import { StorageService } from '../utils/storage';
import { CharacterStorageService } from '../services/characterStorage';
import { Message, MessageAttachment, StoredCharacter } from '../types';
import { BookColors, BookTypography } from '../styles/theme';
import { replaceCharacterVariables } from '../utils/variableReplacement';
import { ImageViewerModal } from '../components/ImageViewerModal';
import * as ImagePicker from 'expo-image-picker';
import { ReplyFactoryService } from '../services/replyFactory';
import { ConversationQuestionBankService } from '../services/conversationQuestionBank';
import { ConversationLibraryService } from '../services/conversationLibrary';
import { WebResearchBridge, WebResearchRequest, WebResearchResult } from '../components/WebResearchBridge';
import { Image as ExpoImage } from 'expo-image';
import { WebImageSearchBridge } from '../components/WebImageSearchBridge';
import { buildCharacterMediaQuery, CharacterMediaRequest, RemoteCharacterMedia } from '../utils/characterMediaContext';

const isLikelyResearchQuestion = (value: string): boolean => {
  const text = value.trim();
  if (!text || text.length < 5) return false;
  const startsWithQuestion = /^(ما|ماذا|مين|من|متى|أين|اين|فين|ازاي|كيف|ليه|لماذا|كم|هل|ايه|إيه)(?:\s|$)/i.test(text) ||
    /^(what|who|when|where|why|how)\b/i.test(text);
  const directRequest = /^(عايز|عايزة|ممكن|ابحث|دور|هات|اعرف|معلومات|find|search)(?:\s|$)/i.test(text);
  const questionLike = /[؟?]/.test(text) || startsWithQuestion || directRequest;
  const informationLike = /(النهارده|اليوم|دلوقتي|حاليًا|حاليا|آخر|اخر|تاريخ|سعر|نتيجة|مباراة|ماتش|أخبار|اخبار|خبر|معلومة|معلومات|عاصمة|رئيس|قانون|موعد|طقس|بحث|ابحث|فوائد|شرح|معنى|تعريف|طريقة|استخدام|weather|today|latest|price|score|news|capital|president|history|benefits|definition|explain)/i.test(text);
  const personalConversation = /(مين انت|من انت|عاملة ايه|عامل ايه|بتحبني|بتحب|بتحبي|وحشتني|وحشتك|حاسس|حاسه|زعلان|مبسوط)/i.test(text);
  if (personalConversation) return false;
  return questionLike && (informationLike || startsWithQuestion);
};

const buildResearchReply = (
  result: WebResearchResult,
  style: 'shy' | 'bold',
  characterName: string,
  userName: string,
  botGender: 'female' | 'male',
  userAddressGender: 'masculine' | 'feminine' | 'neutral'
): string => {
  const cleaned = result.text
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const sentences = cleaned.split(/(?<=[.!؟?])\s+/)
    .map(part => part.trim())
    .filter(part => part.length > 35 && !/(cookie|subscribe|sign in|privacy policy|skip to content|menu)/i.test(part));
  const summary = (sentences.slice(0, 2).join(' ') || result.snippet || cleaned).slice(0, 650);
  const intro = style === 'bold'
    ? 'دورت لك ولقيت المعلومة دي:'
    : 'بحثت شوية ولقيت معلومة ممكن تفيدك:';
  const sourceLabel = result.title.replace(/https?:\/\/\S+/gi, '').replace(/[\r\n]+/g, ' ').trim();
  const body = summary || 'ملقتش نص كفاية أقدر أعتمد عليه من نتيجة البحث دي.';
  const reply = sourceLabel
    ? `${intro}\n\n${body}\n\nالمصدر: ${sourceLabel}`
    : `${intro}\n\n${body}`;
  return replaceCharacterVariables(reply, characterName, userName, botGender, userAddressGender);
};

const buildResearchFailureReply = (
  style: 'shy' | 'bold',
  characterName: string,
  userName: string,
  botGender: 'female' | 'male',
  userAddressGender: 'masculine' | 'feminine' | 'neutral'
): string => {
  const reply = style === 'bold'
    ? 'دورت لك، بس {{char:لاقي|لاقية}} مصدر أقدر أعتمد عليه دلوقتي. {{user:حابب|حابة|حابب}} نجرب صياغة تانية للسؤال؟'
    : 'بحثت شوية، لكن {{char:لاقي|لاقية}} نتيجة واضحة أقدر أأكدها. {{user:حابب|حابة|حابب}} نجرب السؤال بطريقة تانية؟';
  return replaceCharacterVariables(reply, characterName, userName, botGender, userAddressGender);
};
const buildNaturalUnknownReply = (
  style: 'shy' | 'bold',
  botGender: 'female' | 'male'
): string => {
  const wantToUnderstand = botGender === 'male' ? 'عايز' : 'عايزة';
  const options = style === 'bold'
    ? [
        `استنى، شوقتني أعرف أكتر... ${wantToUnderstand} أفهم قصدك صح.`,
        'دي نقطة لفتت انتباهي، احكيلي تفاصيل أكتر.',
      ]
    : [
        `ممكن تحكيلي أكتر؟ ${wantToUnderstand} أفهم قصدك صح.`,
        botGender === 'male' ? 'حاسس إن فيه تفاصيل ناقصة، احكيلي براحتك.' : 'حاسّة إن فيه تفاصيل ناقصة، احكيلي براحتك.',
      ];
  return options[Math.floor(Math.random() * options.length)];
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
  const flatListRef = useRef<FlatList>(null);
  const characterLoadRequestRef = useRef(0);
  const characterSelectionRequestRef = useRef(0);
  const sendInProgressRef = useRef(false);
  const [researchRequest, setResearchRequest] = useState<WebResearchRequest | null>(null);
  const [imageSearchRequests, setImageSearchRequests] = useState<CharacterMediaRequest[]>([]);
  const [remoteCharacterMedia, setRemoteCharacterMedia] = useState<Record<string, RemoteCharacterMedia>>({});
  const researchResolverRef = useRef<((result: WebResearchResult | null) => void) | null>(null);


  useEffect(() => {
    // A character switch must release any pending WebView research promise;
    // otherwise the outgoing turn can remain suspended after its context changes.
    if (researchResolverRef.current) {
      const resolve = researchResolverRef.current;
      researchResolverRef.current = null;
      setResearchRequest(null);
      resolve(null);
    }
    loadSettings(route?.params?.characterId || undefined);

    return () => {
      const resolve = researchResolverRef.current;
      researchResolverRef.current = null;
      resolve?.(null);
    };
  }, [route?.params?.characterId]);

  useEffect(() => {
    loadUserProfile();
  }, []);

  // Ignore stale asynchronous loads so a fast character switch cannot show another character's chat.
  useEffect(() => {
    const requestId = ++characterLoadRequestRef.current;
    setLoading(false);
    setImageSearchRequests([]);
    setRemoteCharacterMedia({});
    setMessages([]);
    setInputText('');
    setImageViewerVisible(false);
    setSelectedAvatarUri(null);
    setSelectedAvatarName(null);
    setEditingMessage(null);
    setMessageMenuVisible(null);
    setMenuVisible(false);
    if (selectedCharacter) {
      loadMessagesWithFirstMessage(selectedCharacter.id, requestId);
    }
    return () => {
      characterLoadRequestRef.current += 1;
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

  const requestWebResearch = (query: string): Promise<WebResearchResult | null> => {
    return new Promise(resolve => {
      if (researchResolverRef.current) {
        resolve(null);
        return;
      }
      const request = { id: `research_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, query };
      researchResolverRef.current = resolve;
      setResearchRequest(request);
    });
  };

  const handleWebResearchResult = (requestId: string, result: WebResearchResult | null) => {
    if (!researchRequest || researchRequest.id !== requestId) return;
    const resolve = researchResolverRef.current;
    researchResolverRef.current = null;
    setResearchRequest(null);
    resolve?.(result);
  };

  const handleCharacterMediaResult = (requestId: string, result: RemoteCharacterMedia | null) => {
    const request = imageSearchRequests.find(item => item.id === requestId);
    setImageSearchRequests(current => current.filter(item => item.id !== requestId));
    if (!request || !result || selectedCharacter?.id !== request.characterId) return;
    if (!messages.some(message => message.id === request.messageId && message.role === 'assistant')) return;
    setRemoteCharacterMedia(current => ({ ...current, [request.messageId]: result }));
  };

  const sendMessage = async () => {
    if (!inputText.trim() || !selectedCharacter || sendInProgressRef.current) return;
    sendInProgressRef.current = true;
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
      await saveMessages(newMessages, characterId);
      let responseContent = '';
      let responseAttachments: MessageAttachment[] = [];
      let replyScope: 'shared' | 'character' | undefined;

      const normalizedUserMessage = ReplyFactoryService.normalize(userMessage.content);
      if (['اسالني سؤال', 'اسال سؤال', 'اسالني'].includes(normalizedUserMessage)) {
        const question = await ConversationQuestionBankService.getRandomQuestion();
        responseContent = question?.text || 'لسه مفيش أسئلة محادثة مفعّلة. تقدر تضيف أسئلة من Read my mind! 📚.';
      }

      const learnedReply = responseContent
        ? null
        : await ReplyFactoryService.findReply(selectedCharacter.id, userMessage.content, selectedCharacter.card.data.conversationStyle === 'bold' ? 'bold' : 'shy');
      if (learnedReply) {
        responseContent = replaceCharacterVariables(
          learnedReply.reply.text,
          selectedCharacter.name,
          userProfile?.name || 'User',
          selectedCharacter.card.data.botGender || 'female',
          selectedCharacter.card.data.userAddressGender || 'neutral'
        );
        responseAttachments = await ReplyFactoryService.resolveReplyAttachments(learnedReply.reply, selectedCharacter.id);
        replyScope = learnedReply.scope;
      } else if (!responseContent) {
        const conversationStyle = selectedCharacter.card.data.conversationStyle === 'bold' ? 'bold' : 'shy';
        if (isLikelyResearchQuestion(userMessage.content)) {
          const researchResult = await requestWebResearch(userMessage.content);
          if (requestId !== characterLoadRequestRef.current) return;
          if (researchResult) {
            responseContent = buildResearchReply(
              researchResult,
              conversationStyle,
              selectedCharacter.name,
              userProfile?.name || 'User',
              selectedCharacter.card.data.botGender || 'female',
              selectedCharacter.card.data.userAddressGender || 'neutral'
            );
          } else {
            responseContent = buildResearchFailureReply(
              conversationStyle,
              selectedCharacter.name,
              userProfile?.name || 'User',
              selectedCharacter.card.data.botGender || 'female',
              selectedCharacter.card.data.userAddressGender || 'neutral'
            );
          }
        }

        if (!responseContent) {
          const normalized = ReplyFactoryService.normalize(userMessage.content);
          const tokens = normalized.split(' ').filter(Boolean);
          const ambiguous = normalized.length <= 2 ||
            (tokens.length === 1 && normalized.length <= 3) ||
            /^(ده|دي|دا|هو|هي|اه|آه|لا|طيب|كده|هناك|هنا)$/.test(normalized);
          if (ambiguous) {
            responseContent = 'ممكن توضحلي تقصد إيه؟ اديني تفاصيل أكتر عشان أفهمك وأرد عليك بشكل مناسب.';
          } else {
            responseContent = buildNaturalUnknownReply(
              conversationStyle,
              selectedCharacter.card.data.botGender || 'female'
            );
          }
        }
      }

      // A short pause gives the other side a natural typing moment without any model call.
      await new Promise(resolve => setTimeout(resolve, 550));

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: responseContent,
        timestamp: new Date(),
        ...(responseAttachments.length > 0 ? { attachments: responseAttachments } : {}),
        ...(replyScope ? { replyScope } : {}),
      };

      const finalMessages = [...newMessages, assistantMessage];
      if (requestId === characterLoadRequestRef.current) setMessages(finalMessages);
      await saveMessages(finalMessages, characterId);

      // Media is an optional companion task: the text reply is already saved and visible.
      if (requestId === characterLoadRequestRef.current && selectedCharacter?.id === characterId) {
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
          setImageSearchRequests(current => [...current, mediaRequest]);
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
            try {
              await StorageService.clearMessages(targetCharacterId);
              await ReplyFactoryService.discardAttachmentsIfUnreferenced(attachmentsBeingCleared);
              if (requestId !== characterLoadRequestRef.current || selectedCharacter?.id !== targetCharacterId) return;
              setMessages([]);
              setImageSearchRequests([]);
              setRemoteCharacterMedia({});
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
            const deletedIndex = messageSnapshot.findIndex(msg => msg.id === messageId);
            const relatedAssistantId = messageSnapshot[deletedIndex + 1]?.role === 'assistant'
              ? messageSnapshot[deletedIndex + 1].id
              : null;
            const invalidatedMediaIds = [messageId, ...(relatedAssistantId ? [relatedAssistantId] : [])];
            const updatedMessages = messageSnapshot.filter(msg => msg.id !== messageId);
            const removedAttachments = messageSnapshot
              .filter(msg => msg.id === messageId)
              .flatMap(msg => msg.attachments || []);
            try {
              await saveMessages(updatedMessages, targetCharacterId);
              await ReplyFactoryService.discardAttachmentsIfUnreferenced(removedAttachments);
              if (requestId === characterLoadRequestRef.current && selectedCharacter?.id === targetCharacterId) {
                setMessages(updatedMessages);
                setRemoteCharacterMedia(current => {
                  const next = { ...current };
                  invalidatedMediaIds.forEach(id => delete next[id]);
                  return next;
                });
                setImageSearchRequests(current => current.filter(item => !invalidatedMediaIds.includes(item.messageId)));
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
        ? {
            ...msg,
            content,
            attachments: editingMessage.attachments,
            ...(msg.role === 'assistant' && !msg.replyScope ? { replyScope: 'character' as const } : {}),
          }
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
            : await ReplyFactoryService.findReply(targetCharacter?.id || '', content, targetCharacter?.card.data.conversationStyle === 'bold' ? 'bold' : 'shy');
          if (requestId !== characterLoadRequestRef.current) return;
          let responseContent: string;
          let responseAttachments: MessageAttachment[] = [];
          let replyScope: 'shared' | 'character' | undefined;

          if (conversationQuestion) {
            responseContent = conversationQuestion.text;
          } else if (normalizedEditedMessage === 'اسالني سؤال' || normalizedEditedMessage === 'اسال سؤال' || normalizedEditedMessage === 'اسالني') {
            responseContent = 'لسه مفيش أسئلة محادثة مفعّلة. تقدر تضيف أسئلة من Read my mind! 📚.';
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
          } else {
            const normalized = ReplyFactoryService.normalize(content);
            const tokens = normalized.split(' ').filter(Boolean);
            const ambiguous = normalized.length <= 2 ||
              (tokens.length === 1 && normalized.length <= 3) ||
              /^(ده|دي|دا|هو|هي|اه|آه|لا|طيب|كده|هناك|هنا)$/.test(normalized);
            if (ambiguous) {
              responseContent = 'ممكن توضحلي تقصد إيه؟ اديني تفاصيل أكتر عشان أفهمك وأرد عليك بشكل مناسب.';
            } else {
              responseContent = buildNaturalUnknownReply(
                targetCharacter?.card.data.conversationStyle === 'bold' ? 'bold' : 'shy',
                targetCharacter?.card.data.botGender || 'female'
              );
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
        const invalidatedMediaIds = [editingMessage.id, ...(pairedAssistantSnapshot?.role === 'assistant' ? [pairedAssistantSnapshot.id] : [])];
        setRemoteCharacterMedia(current => {
          const next = { ...current };
          invalidatedMediaIds.forEach(id => delete next[id]);
          return next;
        });
        setImageSearchRequests(current => current.filter(item => !invalidatedMediaIds.includes(item.messageId)));

        // Editing either side of a turn invalidates its old remote media.
        // Recreate an optional request from the updated turn without persisting the result.
        if (targetCharacter && requestId === characterLoadRequestRef.current) {
          const assistantMessage = originalMessage.role === 'assistant'
            ? updatedMessages[messageIndex]
            : updatedMessages[messageIndex + 1]?.role === 'assistant'
              ? updatedMessages[messageIndex + 1]
              : null;
          let userPrompt = originalMessage.role === 'user' ? content : '';
          if (originalMessage.role === 'assistant') {
            for (let index = messageIndex - 1; index >= 0; index -= 1) {
              if (messages[index].role === 'user') {
                userPrompt = messages[index].content;
                break;
              }
            }
          }
          if (assistantMessage?.role === 'assistant' && userPrompt.trim()) {
            const mediaQuery = buildCharacterMediaQuery(
              userPrompt,
              assistantMessage.content,
              targetCharacter.card.data.conversationStyle === 'bold' ? 'bold' : 'shy',
              targetCharacter.card.data.botGender || 'female'
            );
            if (mediaQuery) {
              const mediaRequest: CharacterMediaRequest = {
                id: `character_media_${assistantMessage.id}_edit_${Date.now()}`,
                messageId: assistantMessage.id,
                characterId: targetCharacter.id,
                query: mediaQuery,
              };
              setImageSearchRequests(current => [...current, mediaRequest]);
            }
          }
        }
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
          try {
            if (originalMessage.replyScope === 'shared') {
              await ReplyFactoryService.addReply(
                originalPrompt,
                content,
                editingMessage.attachments,
                'phrase',
                'user_taught',
                'pending_review'
              );
            } else {
              // Unknown/fallback replies are kept private to this character and wait for review.
              await ReplyFactoryService.addCharacterReply(
                targetCharacter.id,
                originalPrompt,
                content,
                editingMessage.attachments
              );
            }
          } catch (knowledgeError) {
            Alert.alert(
              'تم تعديل المحادثة، لكن لم يُحفظ الاقتراح',
              knowledgeError instanceof Error
                ? knowledgeError.message
                : 'تم حفظ تعديل الرسالة في المحادثة، لكن تعذر حفظ الاقتراح في مساحة المعرفة.'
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
              title="Providers"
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
      <WebResearchBridge request={researchRequest} onResult={handleWebResearchResult} />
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