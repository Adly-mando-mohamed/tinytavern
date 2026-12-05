import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Alert,
  TouchableOpacity,
  Image,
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
import { BookStorageService } from '../services/bookStorage';
import { replaceBookVariables } from '../utils/variableReplacement';
import { Message, StoredBook } from '../types';
import { BookColors, BookTypography } from '../styles/theme';
import { ImageStorageService } from '../services/imageStorage';
import { StoryEngineService } from '../services/storyEngine';
import { StoryPreparationService } from '../services/storyPreparation';

interface Props {
  navigation: any;
  route?: { params?: { bookId?: string } };
}

export const BookChatScreen: React.FC<Props> = ({ navigation, route }) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [selectedBook, setSelectedBook] = useState<StoredBook | null>(null);
  const [userProfile, setUserProfile] = useState<{ name: string; avatar?: string } | null>(null);
  const [menuVisible, setMenuVisible] = useState(false);
  const [messageMenuVisible, setMessageMenuVisible] = useState<string | null>(null);
  const [editingMessage, setEditingMessage] = useState<{ id: string; content: string } | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [illustrationMenuVisible, setIllustrationMenuVisible] = useState<string | null>(null);
  const flatListRef = useRef<FlatList>(null);
  const bookLoadRequestRef = useRef(0);
  const storyInProgressRef = useRef(false);

  const selectionLoadRequestRef = useRef(0);

  useEffect(() => {
    const requestId = ++selectionLoadRequestRef.current;
    // Clear the previous book immediately so its messages cannot remain
    // actionable while a different route parameter is being resolved.
    setSelectedBook(null);
    setMessages([]);
    setCurrentPage(1);
    setLoading(false);
    loadSettings(requestId);
    return () => {
      selectionLoadRequestRef.current += 1;
    };
  }, [route?.params?.bookId]);

  useEffect(() => {
    loadUserProfile();
  }, []);

  // A book can be deleted from another screen while this route remains mounted.
  // Revalidate its route/settings selection whenever BookChat regains focus.
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      const requestId = ++selectionLoadRequestRef.current;
      setSelectedBook(null);
      setMessages([]);
      setCurrentPage(1);
      loadSettings(requestId);
    });
    return unsubscribe;
  }, [navigation, route?.params?.bookId]);

  // Load a book's history once per book selection; profile hydration must not reload it.
  useEffect(() => {
    const requestId = ++bookLoadRequestRef.current;
    setLoading(false);
    if (selectedBook) {
      loadMessagesWithFirstPage(selectedBook, requestId);
    } else {
      setMessages([]);
      setCurrentPage(1);
    }
    return () => {
      bookLoadRequestRef.current += 1;
    };
  }, [selectedBook]);

  const loadMessagesWithFirstPage = async (book: StoredBook, requestId: number) => {
    let fallbackMessages: Message[] = [];
    try {
      const savedMessages = await StorageService.getMessages(book.id);
      fallbackMessages = savedMessages;
      if (requestId !== bookLoadRequestRef.current) return;

      if (book.story?.status === 'ready') {
        const openingMessage = StoryPreparationService.getOpeningMessage(book);
        if (openingMessage && !savedMessages.some(message => message.id === openingMessage.id)) {
          const restoredMessages = [openingMessage, ...savedMessages];
          await StorageService.saveMessages(restoredMessages, book.id);
          if (requestId !== bookLoadRequestRef.current) return;
          setMessages(restoredMessages);
          setCurrentPage(Math.ceil(restoredMessages.length / 2) || 1);
          return;
        }
      }

      if (savedMessages.length === 0) {
        if (!book.story && book.card.data.first_page) {
          const firstPageMessage: Message = {
            id: 'first_page',
            role: 'assistant',
            content: book.card.data.first_page,
            timestamp: new Date(),
          };
          await StorageService.saveMessages([firstPageMessage], book.id);
          if (requestId !== bookLoadRequestRef.current) return;
          setMessages([firstPageMessage]);
          setCurrentPage(1);
          return;
        }
      }

      setMessages(savedMessages);
      setCurrentPage(savedMessages.length > 0 ? Math.ceil(savedMessages.length / 2) : 1);
    } catch (error) {
      console.error('Error loading messages with first page:', error);
      if (requestId === bookLoadRequestRef.current) setMessages(fallbackMessages);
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

  const loadSettings = async (requestId: number) => {
    try {
      const savedSettings = await StorageService.getSettings();
      if (requestId !== selectionLoadRequestRef.current) return;

      const routeBookId = route?.params?.bookId;
      const requestedBookId = routeBookId ?? savedSettings?.selectedBook;
      let book = requestedBookId ? await BookStorageService.getBookById(requestedBookId) : null;
      if (requestId !== selectionLoadRequestRef.current) return;

      // An explicit navigation target must never silently fall back to a
      // different book if it was deleted while the screen was opening.
      if (!book && routeBookId) {
        await StorageService.clearSelectedBookIfMatches(routeBookId);
        if (requestId === selectionLoadRequestRef.current) setSelectedBook(null);
        return;
      }

      if (!book) {
        const allBooks = await BookStorageService.getAllBooks();
        if (requestId !== selectionLoadRequestRef.current) return;
        book = allBooks[0] || null;
      }
      if (requestId !== selectionLoadRequestRef.current) return;

      if (!book) {
        if (requestedBookId) await StorageService.clearSelectedBookIfMatches(requestedBookId);
        if (requestId === selectionLoadRequestRef.current) setSelectedBook(null);
        return;
      }
      if (book.story && book.story.status !== 'ready') {
        navigation.replace('BookDetail', { bookId: book.id });
        return;
      }

      // Revalidate and persist the choice atomically with book deletion.
      const selected = await BookStorageService.selectBook(book.id);
      if (requestId !== selectionLoadRequestRef.current) return;
      if (!selected) {
        setSelectedBook(null);
        return;
      }
      setSelectedBook(selected);
    } catch (error) {
      if (requestId === selectionLoadRequestRef.current) {
        console.error('Error loading selected book:', error);
      }
    }
  };

  const saveMessages = async (newMessages: Message[], bookId: string | undefined = selectedBook?.id) => {
    try {
      await StorageService.saveMessages(newMessages, bookId);
    } catch (error) {
      console.error('Error saving messages:', error);
      throw error;
    }
  };

  const continueStory = async () => {
    const choice = inputText.trim();
    const bookAtStart = selectedBook;
    const bookId = bookAtStart?.id;
    const requestId = bookLoadRequestRef.current;
    if (!choice || !bookAtStart || loading || storyInProgressRef.current) return;
    if (bookAtStart.story && bookAtStart.story.status !== 'ready') {
      Alert.alert('القصة لسه بتتجهز', 'ارجع لتفاصيل القصة علشان تتابع حالة التجهيز.');
      return;
    }

    storyInProgressRef.current = true;
    setLoading(true);
    const userMessage: Message = {
      id: `story_choice_${Date.now()}`,
      role: 'user',
      content: choice,
      timestamp: new Date(),
    };
    try {
      const previousMessages = messages;
      const result = StoryEngineService.continueStory(bookAtStart, bookAtStart.storyState, choice);
      const updatedMessages = [...previousMessages, userMessage, result.message];
      await saveMessages(updatedMessages, bookId);
      let updatedBook: StoredBook;
      try {
        updatedBook = await BookStorageService.updateBook(bookAtStart.id, { storyState: result.state });
      } catch (stateError) {
        try {
          await saveMessages(previousMessages, bookId);
        } catch (rollbackError) {
          console.error('Story turn rollback could not restore the previous history:', rollbackError);
        }
        throw stateError;
      }
      if (requestId === bookLoadRequestRef.current && selectedBook?.id === bookId) {
        setSelectedBook(updatedBook);
        setMessages(updatedMessages);
        setInputText('');
        setCurrentPage(Math.ceil(updatedMessages.length / 2) || 1);
      }
    } catch (error) {
      Alert.alert('تعذر متابعة القصة', error instanceof Error ? error.message : 'المشهد الجديد ما اتحفظش.');
    } finally {
      storyInProgressRef.current = false;
      setLoading(false);
    }
  };

  const clearStory = async () => {
    const bookAtStart = selectedBook;
    const bookId = bookAtStart?.id;
    const requestId = bookLoadRequestRef.current;
    if (!bookAtStart || !bookId) return;
    if (storyInProgressRef.current) {
      Alert.alert('Story is still being generated', 'Wait for the current chapter to finish before restarting the story.');
      return;
    }
    Alert.alert(
      'Clear Story',
      `Are you sure you want to restart "${bookAtStart.title}"? This will return you to the first page.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Restart',
          style: 'destructive',
          onPress: async () => {
            if (requestId !== bookLoadRequestRef.current || selectedBook?.id !== bookId) return;
            const previousMessages = messages;
            const openingMessage = bookAtStart.story
              ? StoryPreparationService.getOpeningMessage(bookAtStart)
              : bookAtStart.card.data.first_page
                ? {
                    id: 'first_page',
                    role: 'assistant' as const,
                    content: bookAtStart.card.data.first_page,
                    timestamp: new Date(),
                  }
                : null;
            const resetMessages = openingMessage ? [openingMessage] : [];

            try {
              if (resetMessages.length > 0) {
                await saveMessages(resetMessages, bookId);
              } else {
                await StorageService.clearMessages(bookId);
              }
              if (requestId !== bookLoadRequestRef.current || selectedBook?.id !== bookId) return;

              let resetBook = bookAtStart;
              if (bookAtStart.story) {
                try {
                  resetBook = await BookStorageService.updateBook(bookId, {
                    storyState: {
                      version: 1,
                      sceneNumber: 1,
                      tone: StoryEngineService.classifyTone(bookAtStart.story.intention),
                      unresolvedHook: bookAtStart.story.openingScene?.slice(-240),
                      updatedAt: new Date().toISOString(),
                    },
                  });
                } catch (stateError) {
                  await saveMessages(previousMessages, bookId);
                  throw stateError;
                }
              }

              if (requestId === bookLoadRequestRef.current && selectedBook?.id === bookId) {
                setSelectedBook(resetBook);
                setMessages(resetMessages);
                setCurrentPage(resetMessages.length > 0 ? 1 : 1);
              }
            } catch (error) {
              Alert.alert('Unable to restart story', error instanceof Error ? error.message : 'The story could not be cleared.');
            }
          },
        },
      ]
    );
  };

  const deleteMessage = async (messageId: string) => {
    if (selectedBook?.story?.openingMessageId === messageId) {
      Alert.alert('مشهد البداية محفوظ', 'مشهد البداية هو مرجع استمرار القصة؛ تقدر تعدّل نصه لكن مش هنحذفه.');
      return;
    }
    const bookId = selectedBook?.id;
    const requestId = bookLoadRequestRef.current;
    const messageSnapshot = messages;
    if (storyInProgressRef.current) {
      Alert.alert('Story is still being generated', 'Wait for the current chapter to finish before deleting a message.');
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
            if (requestId !== bookLoadRequestRef.current || selectedBook?.id !== bookId) return;
            const targetIndex = messageSnapshot.findIndex(msg => msg.id === messageId);
            const removeIds = new Set([messageId]);
            if (selectedBook?.story && targetIndex >= 0) {
              const target = messageSnapshot[targetIndex];
              if (target.role === 'user') {
                const next = messageSnapshot[targetIndex + 1];
                if (next?.role === 'assistant' && next.id.startsWith('story_scene_')) removeIds.add(next.id);
              } else if (target.role === 'assistant' && target.id.startsWith('story_scene_')) {
                const previous = messageSnapshot[targetIndex - 1];
                if (previous?.role === 'user') removeIds.add(previous.id);
              }
            }
            const updatedMessages = messageSnapshot.filter(msg => !removeIds.has(msg.id));
            try {
              await saveMessages(updatedMessages, bookId);
              let updatedBook = selectedBook;
              if (selectedBook?.story) {
                try {
                  const storyState = StoryEngineService.rebuildContinuity(selectedBook, updatedMessages);
                  updatedBook = await BookStorageService.updateBook(selectedBook.id, { storyState });
                } catch (stateError) {
                  await saveMessages(messageSnapshot, bookId);
                  throw stateError;
                }
              }
              if (requestId === bookLoadRequestRef.current && selectedBook?.id === bookId) {
                if (updatedBook) setSelectedBook(updatedBook);
                setMessages(updatedMessages);
                setCurrentPage(Math.ceil(updatedMessages.length / 2) || 1);
              }
            } catch (error) {
              Alert.alert('Unable to delete message', error instanceof Error ? error.message : 'The change could not be saved.');
            }
          },
        },
      ]
    );
  };

  const startEditMessage = (messageId: string, content: string) => {
    setEditingMessage({ id: messageId, content });
  };

  const saveEditMessage = async () => {
    if (!editingMessage || storyInProgressRef.current) return;
    const bookId = selectedBook?.id;
    const requestId = bookLoadRequestRef.current;
    const messageId = editingMessage.id;
    const messageSnapshot = messages;
    const updatedMessages = messageSnapshot.map(msg =>
      msg.id === messageId
        ? { ...msg, content: editingMessage.content.trim() }
        : msg
    );

    try {
      await saveMessages(updatedMessages, bookId);
      const editedOriginal = messageSnapshot.find(msg => msg.id === messageId);
      if (selectedBook?.story && editedOriginal?.role === 'user') {
        try {
          const storyState = StoryEngineService.rebuildContinuity(selectedBook, updatedMessages);
          const updatedBook = await BookStorageService.updateBook(selectedBook.id, { storyState });
          if (requestId === bookLoadRequestRef.current && selectedBook?.id === bookId) {
            setSelectedBook(updatedBook);
          }
        } catch (stateError) {
          await saveMessages(messageSnapshot, bookId);
          throw stateError;
        }
      }
      if (selectedBook?.story && messageId === selectedBook.story.openingMessageId) {
        try {
          const editedOpening = editingMessage.content.trim();
          const updatedBook = await BookStorageService.updateBook(selectedBook.id, {
            story: { ...selectedBook.story, openingScene: editedOpening },
            storyState: selectedBook.storyState
              ? { ...selectedBook.storyState, unresolvedHook: editedOpening.slice(-240) }
              : undefined,
          });
          if (requestId === bookLoadRequestRef.current && selectedBook?.id === bookId) {
            setSelectedBook(updatedBook);
          }
        } catch (stateError) {
          await saveMessages(messageSnapshot, bookId);
          throw stateError;
        }
      }
      if (requestId === bookLoadRequestRef.current && selectedBook?.id === bookId) {
        setMessages(updatedMessages);
        setEditingMessage(null);
      }
    } catch (error) {
      Alert.alert('Unable to save edit', error instanceof Error ? error.message : 'The edited message could not be saved.');
    }
  };

  const cancelEditMessage = () => {
    setEditingMessage(null);
  };

  const stripImageMarkdown = (content: string): string => {
    // Remove image markdown syntax but keep the content clean
    const imageRegex = /!\[([^\]]*)\]\(([^)]+)\)/g;
    return content.replace(imageRegex, '').replace(/\n\n+/g, '\n\n').trim();
  };

  const renderMessageContent = (content: string, isUserChoice: boolean, messageId: string) => {
    // Split content by image markdown pattern
    const imageRegex = /!\[([^\]]*)\]\(([^)]+)\)/g;
    const parts: Array<
      | { type: 'text'; content: string; key: string }
      | { type: 'image'; alt: string; uri: string; key: string; messageId: string }
    > = [];
    let lastIndex = 0;
    let match;

    while ((match = imageRegex.exec(content)) !== null) {
      // Add text before the image
      if (match.index > lastIndex) {
        const textContent = content.substring(lastIndex, match.index);
        if (textContent.trim()) {
          parts.push({
            type: 'text',
            content: textContent,
            key: `text-${lastIndex}`
          });
        }
      }

      // Add the image
      parts.push({
        type: 'image',
        alt: match[1] ?? '',
        uri: match[2] ?? '',
        key: `image-${match.index}`,
        messageId: messageId
      });

      lastIndex = match.index + match[0].length;
    }

    // Add remaining text after the last image
    if (lastIndex < content.length) {
      const textContent = content.substring(lastIndex);
      if (textContent.trim()) {
        parts.push({
          type: 'text',
          content: textContent,
          key: `text-${lastIndex}`
        });
      }
    }

    // If no images found, just render as text
    if (parts.length === 0) {
      const userName = userProfile?.name || 'Reader';
      const translatedContent = selectedBook ? 
        replaceBookVariables(content, selectedBook.title, userName, selectedBook.card.data.author || '') : 
        content;
      
      return (
        <Paragraph style={[
          styles.pageText,
          isUserChoice ? styles.choiceText : styles.storyText
        ]}>
          {translatedContent}
        </Paragraph>
      );
    }

    // Render mixed content
    return (
      <View>
        {parts.map((part) => {
          if (part.type === 'text') {
            const userName = userProfile?.name || 'Reader';
            const translatedContent = selectedBook ? 
              replaceBookVariables(part.content, selectedBook.title, userName, selectedBook.card.data.author || '') : 
              part.content;
            
            return (
              <Paragraph
                key={part.key}
                style={[
                  styles.pageText,
                  isUserChoice ? styles.choiceText : styles.storyText
                ]}
              >
                {translatedContent}
              </Paragraph>
            );
          } else if (part.type === 'image') {
            const menuKey = `${part.messageId}-${part.uri}`;
            return (
              <View key={part.key} style={styles.illustrationContainer}>
                <Image
                  source={{ uri: part.uri }}
                  style={styles.illustrationImage}
                  resizeMode="cover"
                />
                {part.alt && (
                  <Paragraph style={styles.illustrationCaption}>
                    {part.alt}
                  </Paragraph>
                )}
                
                {/* Three-dot menu for illustration */}
                <View style={styles.illustrationMenuContainer}>
                  <Menu
                    visible={illustrationMenuVisible === menuKey}
                    onDismiss={() => setIllustrationMenuVisible(null)}
                    anchor={
                      <IconButton
                        icon="dots-vertical"
                        size={20}
                        iconColor="rgba(255, 255, 255, 0.8)"
                        onPress={() => setIllustrationMenuVisible(menuKey)}
                        style={styles.illustrationMenuButton}
                      />
                    }
                  >
                    <Menu.Item
                      onPress={() => {
                        if (part.messageId && part.uri) deleteIllustration(part.messageId, part.uri);
                      }}
                      title="Delete"
                      leadingIcon="trash-can"
                    />
                  </Menu>
                </View>
              </View>
            );
          }
          return null;
        })}
      </View>
    );
  };

  const deleteIllustration = async (messageId: string, imageUri: string) => {
    const bookId = selectedBook?.id;
    const requestId = bookLoadRequestRef.current;
    const messageSnapshot = messages;
    if (storyInProgressRef.current) return;
    Alert.alert(
      'Delete Illustration',
      'Are you sure you want to delete this illustration?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            if (requestId !== bookLoadRequestRef.current || selectedBook?.id !== bookId) return;
            try {
              // Match the actual alt text instead of assuming every illustration
              // uses the same caption. Keep the URI comparison exact.
              const targetMessage = messageSnapshot.find(msg => msg.id === messageId);
              let removedReference = false;
              if (!targetMessage) {
                throw new Error('The illustration message no longer exists.');
              }
              const updatedContent = targetMessage.content.replace(
                /!\[([^\]]*)\]\(([^)]+)\)/g,
                (markdown, _alt, uri) => {
                  if (uri === imageUri) {
                    removedReference = true;
                    return '';
                  }
                  return markdown;
                }
              );
              if (!removedReference) {
                throw new Error('The illustration reference is no longer present in this message.');
              }
              const updatedMessages = messageSnapshot.map(msg => msg.id === messageId
                ? {
                    ...msg,
                    content: updatedContent.replace(/\n\n+/g, '\n\n').trim(),
                  }
                : msg
              );

              // Persist the message change before asking storage to clean up the file.
              await saveMessages(updatedMessages, bookId);
              if (requestId === bookLoadRequestRef.current && selectedBook?.id === bookId) {
                setMessages(updatedMessages);
                setIllustrationMenuVisible(null);
              }

              // Keep the gallery entry and file when another message in this
              // book still uses the same URI. The shared reference scanner remains
              // the final guard for references in other persisted app data.
              const stillUsedInBook = updatedMessages.some(msg => msg.content.includes(imageUri));
              if (!stillUsedInBook) {
                try {
                  await ImageStorageService.deleteImageByUri(imageUri);
                } catch (error) {
                  console.warn('Failed to delete image file:', error);
                }
              }
            } catch (error) {
              console.error('Error deleting illustration:', error);
              Alert.alert('Error', 'Failed to delete illustration');
            }
          },
        },
      ]
    );
  };

  const renderMessage = ({ item, index }: { item: Message; index: number }) => {
    const isUserChoice = item.role === 'user';
    const pageNumber = Math.ceil((index + 1) / 2);
    const isFirstStoryPage = index === 0 && !isUserChoice;
    const isEditing = editingMessage?.id === item.id;

    return (
      <View style={styles.pageContainer}>
        {/* Book Cover - Only show before first story page */}
        {isFirstStoryPage && selectedBook && (
          <View style={styles.bookCoverContainer}>
            {selectedBook.cover ? (
              <Image
                source={selectedBook.cover === 'default_book_asset' 
                  ? require('../../assets/default.png') 
                  : { uri: selectedBook.cover }}
                style={styles.bookCover}
              />
            ) : (
              <View style={styles.bookCoverPlaceholder}>
                <Avatar.Icon
                  size={80}
                  icon="book"
                  style={styles.bookCoverIcon}
                />
              </View>
            )}
            <Title style={styles.bookCoverTitle}>{selectedBook.title}</Title>
            <Paragraph style={styles.bookCoverAuthor}>by {selectedBook.card.data.author}</Paragraph>
          </View>
        )}

        {/* Page Header */}
        <View style={styles.pageHeader}>
          <Paragraph style={styles.pageNumber}>
            {isUserChoice ? `Your Choice - Page ${pageNumber}` : `Page ${pageNumber}`}
          </Paragraph>
          <Paragraph style={styles.bookTitle}>
            {selectedBook?.title || 'Interactive Story'}
          </Paragraph>
        </View>

        {/* Page Content */}
        <Card style={[
          styles.pageCard,
          isUserChoice ? styles.choiceCard : styles.storyCard
        ]}>
          <Card.Content style={styles.pageContent}>
            {/* Dropdown Menu - Top Right Corner */}
            {!isEditing && (
              <View style={styles.messageMenuContainer}>
                <Menu
                  visible={messageMenuVisible === item.id}
                  onDismiss={() => setMessageMenuVisible(null)}
                  anchor={
                    <IconButton
                      icon="dots-vertical"
                      size={20}
                      iconColor="#999"
                      accessibilityLabel="خيارات الرسالة"
                      onPress={() => setMessageMenuVisible(item.id)}
                      style={styles.messageMenuButton}
                    />
                  }
                >
                  <Menu.Item
                    onPress={() => {
                      setMessageMenuVisible(null);
                      startEditMessage(item.id, item.content);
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
                    leadingIcon="trash-can"
                  />
                </Menu>
              </View>
            )}

            {isUserChoice && !isEditing && (
              <View style={styles.choiceHeader}>
                <Avatar.Text 
                  size={24} 
                  label="You" 
                  style={styles.choiceAvatar}
                />
                <Paragraph style={styles.choiceLabel}>Your Choice:</Paragraph>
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
                <View style={styles.editActions}>
                  <IconButton
                    icon="close"
                    mode="outlined"
                    accessibilityLabel="إلغاء تعديل الرسالة"
                    onPress={cancelEditMessage}
                    style={styles.editActionButton}
                  />
                  <IconButton
                    icon="check"
                    mode="contained"
                    accessibilityLabel="حفظ تعديل الرسالة"
                    onPress={saveEditMessage}
                    disabled={!editingMessage.content.trim()}
                    style={styles.editActionButton}
                  />
                </View>
              </View>
            ) : (
              <View>
                {renderMessageContent(item.content, isUserChoice, item.id)}
              </View>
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
              accessibilityLabel="العودة إلى الكتب"
              onPress={() => navigation.navigate('Books')}
              style={styles.chevronButton}
            />
            <TouchableOpacity 
              onPress={() => selectedBook && navigation.navigate('BookDetail', { bookId: selectedBook.id })}
              disabled={!selectedBook}
            >
              <Title style={styles.headerTitle}>
                {selectedBook ? selectedBook.title : 'Interactive Story'}
              </Title>
            </TouchableOpacity>
          </View>
          
          <View style={styles.headerRight}>
            <Paragraph style={styles.pageCounter}>
              Page {currentPage}
            </Paragraph>
            <Menu
              visible={menuVisible}
              onDismiss={() => setMenuVisible(false)}
              anchor={
                <IconButton
                  icon="menu"
                  size={24}
                  accessibilityLabel="قائمة المحادثة"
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
                  navigation.navigate('Books');
                }}
                title="Manage Books"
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
                  clearStory();
                }}
                title="Restart Story"
                leadingIcon="restart"
              />
            </Menu>
          </View>
        </View>

        {messages.length === 0 ? (
          <View style={styles.emptyContainer}>
            {selectedBook ? (
              <>
                {selectedBook.cover ? (
                  <Avatar.Image
                    size={120}
                    source={selectedBook.cover === 'default_book_asset' 
                      ? require('../../assets/default.png') 
                      : { uri: selectedBook.cover }}
                    style={styles.largeCover}
                  />
                ) : (
                  <Avatar.Icon
                    size={120}
                    icon="book"
                    style={styles.largeCover}
                  />
                )}
                
                <Title style={styles.bookTitleLarge}>
                  {selectedBook.title}
                </Title>
                
                <Paragraph style={styles.bookAuthor}>
                  by {selectedBook.card.data.author}
                </Paragraph>
                
                <Paragraph style={styles.readyText}>
                  Ready to begin your interactive adventure?
                </Paragraph>
              </>
            ) : (
              <>
                <Title style={styles.noBookTitle}>
                  No Book Selected
                </Title>
                <Paragraph style={styles.noBookText}>
                  Select a book from the menu to start reading
                </Paragraph>
              </>
            )}
            
            <Paragraph style={styles.modelInfo}>
              اكتب ردّك أو اختيارك، والقصة هتكمل من نفس أحداثها المحفوظة.
            </Paragraph>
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
            showsVerticalScrollIndicator={false}
          />
        )}

        <View style={styles.inputContainer}>
          <TextInput
            accessibilityLabel={selectedBook?.story ? "اكتب اختيارك أو ردك لمتابعة القصة" : "What happens next?"}
            label="What happens next?"
            value={inputText}
            onChangeText={setInputText}
            mode="outlined"
            style={[styles.textInput, selectedBook?.story ? styles.storyInputText : null]}
            multiline
            onSubmitEditing={continueStory}
            disabled={!selectedBook || loading || (!!selectedBook.story && selectedBook.story.status !== 'ready')}
            placeholder="اكتب ردّك أو اختيارك…"
          />
          <IconButton
            icon={loading ? "loading" : "arrow-right"}
            accessibilityLabel="إرسال الاختيار ومتابعة القصة"
            mode="contained"
            onPress={continueStory}
            disabled={!inputText.trim() || !selectedBook || loading || (!!selectedBook.story && selectedBook.story.status !== 'ready')}
            style={styles.continueButton}
            iconColor="#fff"
            containerColor="#2196f3"
          />
        </View>

        {loading && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="small" />
            <Paragraph style={styles.loadingText}>
              Writing the next part of your story...
            </Paragraph>
          </View>
        )}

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
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    borderBottomWidth: 1,
    borderBottomColor: BookColors.primaryLight,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  chevronButton: {
    marginRight: 0,
  },
  headerTitle: {
    marginTop: 12,
    fontSize: 18,
    fontWeight: '600',
    marginLeft: 8,
    flex: 1,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  pageCounter: {
    fontSize: 14,
    color: '#666',
    marginRight: 8,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  largeCover: {
    marginBottom: 24,
  },
  bookTitleLarge: {
    fontSize: 28,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 8,
    color: '#000',
  },
  bookAuthor: {
    fontSize: 16,
    textAlign: 'center',
    color: '#666',
    marginBottom: 32,
  },
  readyText: {
    fontSize: 18,
    textAlign: 'center',
    color: '#333',
    marginBottom: 24,
  },
  noBookTitle: {
    fontSize: 24,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 8,
    color: '#333',
  },
  noBookText: {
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
    padding: 16,
  },
  pageContainer: {
    marginBottom: 24,
  },
  pageHeader: {
    alignItems: 'center',
    marginBottom: 12,
  },
  pageNumber: {
    fontSize: 14,
    color: '#888',
    fontWeight: 'bold',
  },
  bookTitle: {
    fontSize: 12,
    color: '#aaa',
    fontStyle: 'italic',
  },
  pageCard: {
    elevation: 4,
    shadowColor: BookColors.shadow,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    borderRadius: 12,
    backgroundColor: BookColors.surface,
    borderWidth: 1,
    borderColor: BookColors.primaryLight,
  },
  storyCard: {
    backgroundColor: BookColors.parchment,
    borderLeftWidth: 6,
    borderLeftColor: BookColors.primary,
  },
  choiceCard: {
    backgroundColor: BookColors.surfaceVariant,
    borderLeftWidth: 6,
    borderLeftColor: BookColors.accent,
  },
  pageContent: {
    padding: 20,
  },
  choiceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  choiceAvatar: {
    backgroundColor: '#ff9800',
    marginRight: 8,
  },
  choiceLabel: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#ff9800',
  },
  pageText: {
    fontSize: 18,
    lineHeight: 28,
    fontFamily: BookTypography.serif,
  },
  storyText: {
    color: BookColors.onSurface,
  },
  choiceText: {
    color: BookColors.onSurfaceVariant,
    fontStyle: 'italic',
  },
  bookCoverContainer: {
    alignItems: 'center',
    marginBottom: 24,
    paddingVertical: 20,
    backgroundColor: BookColors.surface,
    borderRadius: 16,
    elevation: 3,
    shadowColor: BookColors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    borderWidth: 1,
    borderColor: BookColors.primaryLight,
  },
  bookCover: {
    width: 200,
    height: 300,
    borderRadius: 12,
    marginBottom: 16,
    elevation: 4,
    shadowColor: BookColors.cardShadow,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    borderWidth: 2,
    borderColor: BookColors.primary,
  },
  bookCoverPlaceholder: {
    width: 200,
    height: 300,
    borderRadius: 12,
    backgroundColor: BookColors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    elevation: 4,
    shadowColor: BookColors.cardShadow,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    borderWidth: 2,
    borderColor: BookColors.primary,
  },
  bookCoverIcon: {
    backgroundColor: 'transparent',
  },
  bookCoverTitle: {
    fontSize: 24,
    fontFamily: BookTypography.serif,
    fontWeight: '700',
    color: BookColors.onSurface,
    textAlign: 'center',
    marginBottom: 8,
  },
  bookCoverAuthor: {
    fontSize: 16,
    fontFamily: BookTypography.serif,
    color: BookColors.onSurfaceVariant,
    textAlign: 'center',
    fontStyle: 'italic',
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
  storyInputText: {
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  continueButton: {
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
  messageMenuContainer: {
    position: 'absolute',
    top: 8,
    right: 8,
    zIndex: 1,
  },
  messageMenuButton: {
    margin: 0,
    width: 44,
    height: 44,
  },
  editContainer: {
    width: '100%',
  },
  editInput: {
    marginBottom: 12,
    minHeight: 60,
    backgroundColor: '#fff',
  },
  editActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  editActionButton: {
    width: 44,
    height: 44,
  },
  illustrationContainer: {
    marginVertical: 16,
    alignItems: 'center',
  },
  illustrationImage: {
    width: '100%',
    height: 200,
    borderRadius: 12,
    elevation: 3,
    shadowColor: BookColors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  illustrationCaption: {
    marginTop: 8,
    fontSize: 12,
    fontFamily: BookTypography.serif,
    color: BookColors.onSurfaceVariant,
    fontStyle: 'italic',
    textAlign: 'center',
  },
  illustrationMenuContainer: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    borderRadius: 20,
    elevation: 4,
    shadowColor: BookColors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  illustrationMenuButton: {
    margin: 0,
    width: 32,
    height: 32,
  },
});