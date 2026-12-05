import React, { useEffect, useState } from 'react';
import { Alert, Image, ScrollView, StyleSheet, View } from 'react-native';
import {
  Button,
  Card,
  Chip,
  IconButton,
  Paragraph,
  SegmentedButtons,
  TextInput,
  Title,
} from 'react-native-paper';
import * as ImagePicker from 'expo-image-picker';
import { MessageAttachment } from '../types';
import { ReplyFactoryService, FactoryEntry, FactoryEntryKind, FactoryContentStatus } from '../services/replyFactory';
import { CharacterStorageService } from '../services/characterStorage';
import { StoredCharacter } from '../types';
import { BookColors, BookTypography } from '../styles/theme';

const kindLabels: Record<FactoryEntryKind, string> = {
  phrase: 'كلمة / جملة',
  topic: 'موضوع',
  fact: 'معلومة',
};

const originLabels: Record<string, string> = {
  built_in: 'أساسي', user_taught: 'متعلّم منك', editor_created: 'إضافة يدوية', imported: 'مستورد', legacy_unclassified: 'قديم غير محدد المصدر',
};
const statusLabels: Record<string, string> = {
  draft: 'مسودة', pending_review: 'قيد المراجعة', approved: 'معتمد', disabled: 'معطّل', archived: 'مؤرشف',
};

export const ReplyFactoryPanel: React.FC = () => {
  const [trigger, setTrigger] = useState('');
  const [response, setResponse] = useState('');
  const [kind, setKind] = useState<FactoryEntryKind>('phrase');
  const [attachments, setAttachments] = useState<MessageAttachment[]>([]);
  const [entries, setEntries] = useState<FactoryEntry[]>([]);
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | FactoryEntryKind>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | FactoryContentStatus>('all');
  const [loadingEntries, setLoadingEntries] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(30);
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [editingReply, setEditingReply] = useState<{ entryId: string; replyId: string; text: string; attachments: MessageAttachment[] } | null>(null);
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [characters, setCharacters] = useState<StoredCharacter[]>([]);
  const [mediaReply, setMediaReply] = useState<{ entryId: string; replyId: string } | null>(null);
  const [mediaCharacterId, setMediaCharacterId] = useState<string | null>(null);
  const [mediaMode, setMediaMode] = useState<'inherit' | 'custom' | 'none'>('inherit');
  const [mediaAttachments, setMediaAttachments] = useState<MessageAttachment[]>([]);
  const [savingMedia, setSavingMedia] = useState(false);


  const loadEntries = async () => {
    try {
      setEntries(await ReplyFactoryService.getEntries());
      setLoadError(null);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'تعذر تحميل المكتبة.');
      console.error('Could not load shared reply factory:', error);
      Alert.alert('خطأ', 'تعذر قراءة بيانات المصنع. لم يتم تغيير أي بيانات.');
    } finally {
      setLoadingEntries(false);
    }
  };

  useEffect(() => {
    loadEntries();
  }, []);
  useEffect(() => {
    CharacterStorageService.getAllCharacters()
      .then(setCharacters)
      .catch(error => console.error('Could not load characters for reply media:', error));
  }, []);

  const openReplyMediaEditor = async (entryId: string, replyId: string) => {
    void ReplyFactoryService.discardAttachmentsIfUnreferenced(mediaAttachments);
    setMediaReply({ entryId, replyId });
    setMediaAttachments([]);
    setMediaMode('inherit');
    const initialCharacterId = mediaCharacterId || characters[0]?.id || null;
    setMediaCharacterId(initialCharacterId);
    if (!initialCharacterId) return;
    try {
      const override = await ReplyFactoryService.getCharacterReplyMediaOverride(initialCharacterId, replyId);
      setMediaMode(override?.mode || 'inherit');
      setMediaAttachments(override?.attachments || []);
    } catch (error) {
      Alert.alert('تعذر تحميل الصور', error instanceof Error ? error.message : 'لم يتم تغيير أي بيانات.');
    }
  };

  const selectMediaCharacter = async (characterId: string) => {
    void ReplyFactoryService.discardAttachmentsIfUnreferenced(mediaAttachments);
    setMediaCharacterId(characterId);
    setMediaMode('inherit');
    setMediaAttachments([]);
    if (!mediaReply) return;
    try {
      const override = await ReplyFactoryService.getCharacterReplyMediaOverride(characterId, mediaReply.replyId);
      setMediaMode(override?.mode || 'inherit');
      setMediaAttachments(override?.attachments || []);
    } catch (error) {
      Alert.alert('تعذر تحميل الصور', error instanceof Error ? error.message : 'لم يتم تغيير أي بيانات.');
    }
  };

  const pickCharacterReplyMedia = async () => {
    if (!mediaCharacterId) return;
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsMultipleSelection: true,
        allowsEditing: false,
        selectionLimit: 5,
        quality: 1,
      });
      if (result.canceled || !result.assets?.length) return;
      const remaining = Math.max(0, 5 - mediaAttachments.length);
      if (!remaining) {
        Alert.alert('حد الصور', 'يمكن ربط خمس صور كحد أقصى بالرد لكل شخصية.');
        return;
      }
      const saved = await ReplyFactoryService.saveCharacterPickedAttachments(mediaCharacterId, result.assets.slice(0, remaining));
      setMediaAttachments(current => [...current, ...saved]);
      setMediaMode('custom');
    } catch (error) {
      Alert.alert('تعذر إضافة الصور', error instanceof Error ? error.message : 'حصل خطأ أثناء حفظ الصور.');
    }
  };

  const saveCharacterReplyMedia = async () => {
    if (!mediaReply || !mediaCharacterId) return;
    setSavingMedia(true);
    try {
      if (mediaMode === 'inherit') {
        await ReplyFactoryService.clearCharacterReplyMediaOverride(mediaCharacterId, mediaReply.replyId);
      } else {
        await ReplyFactoryService.setCharacterReplyMediaOverride(
          mediaCharacterId,
          mediaReply.replyId,
          mediaMode,
          mediaAttachments
        );
      }
      await ReplyFactoryService.discardAttachmentsIfUnreferenced(mediaAttachments);
      setMediaReply(null);
      setMediaAttachments([]);
      Alert.alert('تم الحفظ', 'تم حفظ اختيار الصور لهذه الشخصية فقط.');
    } catch (error) {
      Alert.alert('تعذر الحفظ', error instanceof Error ? error.message : 'لم يتم تغيير تخصيص الصور.');
    } finally {
      setSavingMedia(false);
    }
  };


  const manageReply = async (
    entryId: string,
    replyId: string,
    action: 'favorite' | 'enable' | 'disable' | 'up' | 'down',
    currentValue?: boolean
  ) => {
    try {
      if (action === 'favorite') await ReplyFactoryService.setReplyFavorite(entryId, replyId, !currentValue);
      else if (action === 'enable' || action === 'disable') {
        await ReplyFactoryService.setReplyEnabled(entryId, replyId, action === 'enable');
      } else {
        await ReplyFactoryService.moveReply(entryId, replyId, action);
      }
      await loadEntries();
    } catch (error) {
      Alert.alert('خطأ', error instanceof Error ? error.message : 'تعذر تحديث إعدادات الرد.');
    }
  };



  const chooseLifecycleStatus = (
    scope: 'entry' | 'reply',
    entryId: string,
    replyId?: string
  ) => {
    const choices: Array<{ status: FactoryContentStatus; label: string }> = [
      { status: 'draft', label: 'مسودة' },
      { status: 'pending_review', label: 'قيد المراجعة' },
      { status: 'approved', label: 'اعتماد وإتاحة للمحادثات' },
      { status: 'disabled', label: 'تعطيل' },
      { status: 'archived', label: 'أرشفة' },
    ];
    Alert.alert('تغيير حالة المحتوى', 'اختار الحالة الجديدة. المحتوى لا يدخل في ردود المحادثة إلا لو حالته «معتمد».', [
      ...choices.map(choice => ({
        text: choice.label,
        onPress: () => Alert.alert(
          'تأكيد تغيير الحالة',
          choice.status === 'approved'
            ? 'هيظهر المحتوى للشخصيات في المحادثات المشتركة. هل تريد اعتماده؟'
            : choice.status === 'archived'
              ? 'هيتأرشف المحتوى ويختفي من الردود، مع الاحتفاظ به وإمكانية استعادته لاحقًا. متأكد؟'
              : 'المحتوى هيخرج من الردود المشتركة لحد ما تعتمده مرة تانية. هل تريد المتابعة؟',
          [
            { text: 'إلغاء', style: 'cancel' },
            {
              text: 'تأكيد',
              style: choice.status === 'archived' || choice.status === 'disabled' ? 'destructive' : 'default',
              onPress: async () => {
                try {
                  if (scope === 'entry') await ReplyFactoryService.setEntryStatus(entryId, choice.status);
                  else if (replyId) await ReplyFactoryService.setReplyStatus(entryId, replyId, choice.status);
                  await loadEntries();
                } catch (error) {
                  Alert.alert('تعذر تغيير الحالة', error instanceof Error ? error.message : 'حصل خطأ أثناء تحديث الحالة.');
                }
              },
            },
          ]
        ),
      })),
      { text: 'إلغاء', style: 'cancel' },
    ]);
  };

  const normalizedSearch = ReplyFactoryService.normalize(search);
  // Legacy conversation questions are migrated into their own bank and are not shared replies.
  const libraryEntries = entries.filter(entry =>
    entry.normalizedTrigger !== ReplyFactoryService.normalize('اسألني سؤال')
  );
  const filteredEntries = libraryEntries.filter(entry => {
    if (kindFilter !== 'all' && entry.kind !== kindFilter) return false;
    if (statusFilter !== 'all') {
      const entryStatus = entry.status || 'approved';
      if (entryStatus !== 'approved') {
        if (entryStatus !== statusFilter) return false;
      } else if (!entry.replies.some(reply => (reply.status || 'approved') === statusFilter)) {
        return false;
      }
    }
    if (!normalizedSearch) return true;
    const searchableText = ReplyFactoryService.normalize([entry.trigger, ...entry.replies.map(reply => reply.text || '')].join(' '));
    return searchableText.includes(normalizedSearch);
  });
  const visibleEntries = filteredEntries.slice(0, visibleCount);

  const pickAttachments = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsMultipleSelection: true,
        allowsEditing: false,
        selectionLimit: 5,
        quality: 1,
      });
      if (result.canceled || !result.assets?.length) return;
      const remaining = Math.max(0, 5 - attachments.length);
      if (remaining === 0) {
        Alert.alert('حد الوسائط', 'يمكن ربط خمسة ملفات كحد أقصى بكل رد.');
        return;
      }
      const saved = await ReplyFactoryService.savePickedAttachments(result.assets.slice(0, remaining));
      setAttachments(current => [...current, ...saved]);
    } catch (error) {
      console.error('Could not add factory media:', error);
      Alert.alert('خطأ', 'تعذر إضافة الصور المحددة.');
    }
  };

  const addReply = async () => {
    if (!trigger.trim() || (!editingEntryId && !response.trim() && attachments.length === 0)) return;
    setSaving(true);
    try {
      if (editingEntryId) {
        await ReplyFactoryService.updateEntry(editingEntryId, trigger, kind);
        setEditingEntryId(null);
        setTrigger('');
        await loadEntries();
        Alert.alert('تم التعديل', 'تم تحديث الكلمة أو الموضوع.');
        return;
      }
      const requiresMediaReview = attachments.length > 0;
      const savedEntry = await ReplyFactoryService.addReply(
        trigger,
        response,
        attachments,
        kind,
        'editor_created',
        requiresMediaReview ? 'pending_review' : 'approved'
      );
      if (!savedEntry) throw new Error('لم يتم حفظ الرد؛ راجع الكلمة أو المرفقات.');
      await ReplyFactoryService.discardAttachmentsIfUnreferenced(attachments);
      setResponse('');
      setAttachments([]);
      await loadEntries();
      if (requiresMediaReview) {
        Alert.alert('تم إرسال الرد للمراجعة', 'الرد المرفق بوسائط مش هيظهر لأي شخصية إلا بعد مراجعته واعتماده من قسم «مقترحات تحتاج مراجعة».');
      } else {
        Alert.alert('تم الحفظ', 'اتضاف الرد النصي للمصنع وأصبح متاحًا لكل الشخصيات.');
      }
    } catch (error) {
      await ReplyFactoryService.discardAttachmentsIfUnreferenced(attachments);
      console.error('Could not save factory reply:', error);
      Alert.alert('خطأ', error instanceof Error ? error.message : 'تعذر حفظ الرد. البيانات السابقة لم يتم حذفها.');
    } finally {
      setSaving(false);
    }
  };

  const removeEntry = (entry: FactoryEntry) => {
    Alert.alert(
      'حذف الإدخال',
      'هل تريد حذف الكلمة أو الموضوع وكل الردود المرتبطة به من المصنع المشترك؟',
      [
        { text: 'إلغاء', style: 'cancel' },
        {
          text: 'حذف',
          style: 'destructive',
          onPress: async () => {
            try {
              await ReplyFactoryService.deleteEntry(entry.id);
              await loadEntries();
            } catch (error) {
              Alert.alert('خطأ', 'تعذر حذف الإدخال.');
            }
          },
        },
      ]
    );
  };

  const selectedEntry = entries.find(entry => entry.id === selectedEntryId) || null;

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      {selectedEntry ? (
        <>
          <View style={styles.detailHeader}>
            <IconButton icon="arrow-right" onPress={() => {
              void ReplyFactoryService.discardAttachmentsIfUnreferenced([
                ...attachments,
                ...(editingReply?.attachments || []),
                ...mediaAttachments,
              ]);
              setSelectedEntryId(null);
              setEditingReply(null);
              setMediaReply(null);
              setMediaAttachments([]);
              setTrigger('');
              setResponse('');
              setAttachments([]);
              setEditingEntryId(null);
            }} />
            <Title style={styles.detailTitle}>تفاصيل المدخل</Title>
          </View>
          <Card style={styles.card}>
            <Card.Content>
              <Title style={styles.title}>بيانات المدخل</Title>
              <Paragraph style={styles.replyCount}>المصدر: {originLabels[selectedEntry.origin || 'legacy_unclassified']} • الحالة: {statusLabels[selectedEntry.status || 'approved']}</Paragraph>
              <Button compact mode="outlined" icon="clipboard-edit-outline" onPress={() => chooseLifecycleStatus('entry', selectedEntry.id)}>
                تغيير حالة المدخل
              </Button>
              <SegmentedButtons
                value={kind}
                onValueChange={value => setKind(value as FactoryEntryKind)}
                buttons={[
                  { value: 'phrase', label: 'كلمة / جملة' },
                  { value: 'topic', label: 'موضوع' },
                  { value: 'fact', label: 'معلومة' },
                ]}
                style={styles.kindSelector}
              />
              <TextInput label="الكلمة أو الموضوع" value={trigger} onChangeText={setTrigger} mode="outlined" style={styles.input} />
              <Button mode="contained" icon="content-save-outline" onPress={async () => {
                try {
                  await ReplyFactoryService.updateEntry(selectedEntry.id, trigger, kind);
                  await loadEntries();
                  Alert.alert('تم الحفظ', 'تم تحديث بيانات المدخل.');
                } catch (error) {
                  Alert.alert('تعذر الحفظ', error instanceof Error ? error.message : 'حصل خطأ أثناء التعديل.');
                }
              }} disabled={!trigger.trim()}>حفظ بيانات المدخل</Button>
            </Card.Content>
          </Card>

          <Card style={styles.card}>
            <Card.Content>
              <Title style={styles.title}>إضافة رد جديد</Title>
              <TextInput label="نص الرد" value={response} onChangeText={setResponse} mode="outlined" multiline numberOfLines={4} style={styles.input} />
              <View style={styles.attachmentRow}>
                <Button mode="outlined" icon="image-plus" onPress={pickAttachments}>إضافة صور</Button>
                <Paragraph style={styles.attachmentCount}>{attachments.length}/5</Paragraph>
              </View>
              {attachments.length > 0 && (
                <View style={styles.attachments}>
                  {attachments.map(item => (
                    <View key={item.id} style={styles.attachment}>
                      <Image source={{ uri: item.uri }} style={styles.preview} />
                      <IconButton icon="close-circle" size={18} onPress={() => {
                        void ReplyFactoryService.discardAttachmentsIfUnreferenced([item]);
                        setAttachments(items => items.filter(value => value.id !== item.id));
                      }} />
                    </View>
                  ))}
                </View>
              )}
              <Button mode="contained" icon="plus" onPress={addReply} loading={saving} disabled={saving || !trigger.trim() || (!response.trim() && attachments.length === 0)} style={styles.addButton}>إضافة الرد للمدخل</Button>
            </Card.Content>
          </Card>

          <Title style={styles.listTitle}>الردود المحفوظة ({selectedEntry.replies.length})</Title>
          {selectedEntry.replies.length > 0 && !selectedEntry.replies.some(reply => reply.isEnabled !== false) && (
            <Card style={styles.card}>
              <Card.Content>
                <Paragraph style={styles.empty}>كل الردود هنا معطّلة حاليًا؛ المدخل ده مش هيستخدم في المحادثات لحد ما تفعّل رد واحد على الأقل.</Paragraph>
              </Card.Content>
            </Card>
          )}
          {selectedEntry.replies.map(reply => (
            <Card key={reply.id} style={styles.entryCard}>
              <Card.Content>
                {editingReply?.entryId === selectedEntry.id && editingReply.replyId === reply.id ? (
                  <>
                    <TextInput value={editingReply.text} onChangeText={value => setEditingReply(current => current ? { ...current, text: value } : current)} mode="outlined" multiline style={styles.input} />
                    <View style={styles.attachmentRow}>
                      <Button compact mode="outlined" icon="image-plus" onPress={async () => {
                        try {
                          const result = await ImagePicker.launchImageLibraryAsync({
                            mediaTypes: ImagePicker.MediaTypeOptions.Images,
                            allowsMultipleSelection: true,
                            allowsEditing: false,
                            selectionLimit: 5,
                            quality: 1,
                          });
                          if (result.canceled || !result.assets?.length) return;
                          const remaining = Math.max(0, 5 - editingReply.attachments.length);
                          if (!remaining) {
                            Alert.alert('حد الصور', 'يمكن ربط خمس صور كحد أقصى بالرد.');
                            return;
                          }
                          const saved = await ReplyFactoryService.savePickedAttachments(result.assets.slice(0, remaining));
                          setEditingReply(current => current ? { ...current, attachments: [...current.attachments, ...saved] } : current);
                        } catch (error) {
                          Alert.alert('تعذر إضافة الصور', error instanceof Error ? error.message : 'حصل خطأ أثناء حفظ الصور.');
                        }
                      }}>إضافة صور مشتركة</Button>
                      <Paragraph style={styles.attachmentCount}>{editingReply.attachments.length}/5</Paragraph>
                    </View>
                    <View style={styles.attachments}>
                      {editingReply.attachments.map(item => (
                        <View key={item.id} style={styles.attachment}>
                          <Image source={{ uri: item.uri }} style={styles.preview} />
                          <IconButton icon="close-circle" size={18} onPress={() => {
                            void ReplyFactoryService.discardAttachmentsIfUnreferenced([item]);
                            setEditingReply(current => current ? { ...current, attachments: current.attachments.filter(value => value.id !== item.id) } : current);
                          }} />
                        </View>
                      ))}
                    </View>
                    <View style={styles.replyActions}>
                      <Button compact onPress={() => {
                        if (editingReply) void ReplyFactoryService.discardAttachmentsIfUnreferenced(editingReply.attachments);
                        setEditingReply(null);
                      }}>إلغاء</Button>
                      <Button compact mode="contained" onPress={async () => {
                        try {
                          await ReplyFactoryService.updateReply(selectedEntry.id, reply.id, editingReply.text, editingReply.attachments);
                          setEditingReply(null);
                          await loadEntries();
                        } catch (error) {
                          Alert.alert('تعذر حفظ الرد', error instanceof Error ? error.message : 'حصل خطأ أثناء تحديث الرد.');
                        }
                      }} disabled={!editingReply.text.trim()}>حفظ</Button>
                    </View>
                  </>
                ) : (
                  <>
                    <Paragraph style={styles.replyCount}>المصدر: {originLabels[reply.origin || 'legacy_unclassified']} • الحالة: {statusLabels[reply.status || 'approved']}</Paragraph>
                    <Button compact mode="outlined" icon="clipboard-edit-outline" onPress={() => chooseLifecycleStatus('reply', selectedEntry.id, reply.id)}>
                      تغيير حالة الرد
                    </Button>
                    <Paragraph style={styles.replyText}>{reply.text || 'رد مرتبط بوسائط'}</Paragraph>
                    {reply.attachments.length > 0 && (
                      <View style={styles.attachments}>
                        {reply.attachments.map(item => <Image key={item.id} source={{ uri: item.uri }} style={styles.preview} />)}
                      </View>
                    )}
                    <Button compact icon="image-multiple-outline" onPress={() => openReplyMediaEditor(selectedEntry.id, reply.id)}>
                      تخصيص صور الشخصيات
                    </Button>
                    {mediaReply?.entryId === selectedEntry.id && mediaReply.replyId === reply.id && (
                      <Card style={styles.card}>
                        <Card.Content>
                          <Title style={styles.title}>صور الرد حسب الشخصية</Title>
                          <Paragraph style={styles.description}>اختار شخصية وحدد هل تستخدم الصورة المشتركة أو صورًا خاصة بها أو بدون صورة.</Paragraph>
                          <View style={styles.filterRow}>
                            {characters.map(character => (
                              <Chip key={character.id} compact selected={mediaCharacterId === character.id} onPress={() => selectMediaCharacter(character.id)}>
                                {character.name}
                              </Chip>
                            ))}
                          </View>
                          {mediaCharacterId && (
                            <>
                              <SegmentedButtons
                                value={mediaMode}
                                onValueChange={value => setMediaMode(value as 'inherit' | 'custom' | 'none')}
                                buttons={[
                                  { value: 'inherit', label: 'الصورة المشتركة' },
                                  { value: 'custom', label: 'صور مخصصة' },
                                  { value: 'none', label: 'بدون صورة' },
                                ]}
                                style={styles.kindSelector}
                              />
                              {mediaMode === 'custom' && (
                                <>
                                  <Button mode="outlined" icon="image-plus" onPress={pickCharacterReplyMedia}>إضافة صور للشخصية</Button>
                                  <View style={styles.attachments}>
                                    {mediaAttachments.map(item => (
                                      <View key={item.id} style={styles.attachment}>
                                        <Image source={{ uri: item.uri }} style={styles.preview} />
                                        <IconButton icon="close-circle" size={18} onPress={() => {
                          void ReplyFactoryService.discardAttachmentsIfUnreferenced([item]);
                          setMediaAttachments(current => current.filter(value => value.id !== item.id));
                        }} />
                                      </View>
                                    ))}
                                  </View>
                                  <Paragraph style={styles.attachmentCount}>{mediaAttachments.length}/5</Paragraph>
                                </>
                              )}
                              <View style={styles.replyActions}>
                                <Button compact onPress={() => {
                                  void ReplyFactoryService.discardAttachmentsIfUnreferenced(mediaAttachments);
                                  setMediaReply(null);
                                  setMediaAttachments([]);
                                }}>إلغاء</Button>
                                <Button compact mode="contained" loading={savingMedia} disabled={savingMedia || (mediaMode === 'custom' && mediaAttachments.length === 0)} onPress={saveCharacterReplyMedia}>حفظ تخصيص الصور</Button>
                              </View>
                            </>
                          )}
                          {!characters.length && <Paragraph style={styles.empty}>لا توجد شخصيات محفوظة حاليًا.</Paragraph>}
                        </Card.Content>
                      </Card>
                    )}
                    <View style={styles.replyActions}>
                      <Button compact icon="pencil-outline" onPress={() => setEditingReply({ entryId: selectedEntry.id, replyId: reply.id, text: reply.text, attachments: reply.attachments || [] })}>تعديل الرد</Button>
                      <Button compact icon={reply.isFavorite ? 'star' : 'star-outline'} onPress={() => manageReply(selectedEntry.id, reply.id, 'favorite', !!reply.isFavorite)}>{reply.isFavorite ? 'مفضل' : 'تفضيل'}</Button>
                      <Button compact icon={reply.isEnabled === false ? 'play-circle-outline' : 'pause-circle-outline'} onPress={() => manageReply(selectedEntry.id, reply.id, reply.isEnabled === false ? 'enable' : 'disable')}>{reply.isEnabled === false ? 'تفعيل' : 'تعطيل'}</Button>
                      <IconButton size={18} icon="arrow-up" disabled={selectedEntry.replies[0]?.id === reply.id} onPress={() => manageReply(selectedEntry.id, reply.id, 'up')} />
                      <IconButton size={18} icon="arrow-down" disabled={selectedEntry.replies[selectedEntry.replies.length - 1]?.id === reply.id} onPress={() => manageReply(selectedEntry.id, reply.id, 'down')} />
                      <Button compact icon="delete-outline" textColor={BookColors.error} onPress={() => Alert.alert('حذف الرد', 'هل تريد حذف الرد ده فقط؟', [
                        { text: 'إلغاء', style: 'cancel' },
                        { text: 'حذف', style: 'destructive', onPress: async () => {
                          try {
                            await ReplyFactoryService.deleteReply(selectedEntry.id, reply.id);
                            await loadEntries();
                          } catch (error) {
                            Alert.alert('تعذر حذف الرد', error instanceof Error ? error.message : 'لم يتم تغيير البيانات.');
                          }
                        } },
                      ])}>حذف</Button>
                    </View>
                  </>
                )}
              </Card.Content>
            </Card>
          ))}
          {selectedEntry.replies.length === 0 && <Paragraph style={styles.empty}>مفيش ردود محفوظة للمدخل ده لسه.</Paragraph>}
        </>
      ) : (
        <>
      <Card style={styles.card}>
        <Card.Content>
          <Title style={styles.title}>Read my mind! 📚</Title>
          <Paragraph style={styles.description}>
            اكتب كلمة أو جملة أو موضوعًا، ثم أضف الردود التي تريد أن تتعلمها الشخصيات كلها.
            يمكنك إضافة أكثر من رد لنفس الإدخال، وسيتم اختيار رد منها عند المحادثة.
            المصنع مشترك؛ أما المعلومات الشخصية الواضحة مثل الاسم أو العمر أو التفضيلات فتحفظها الدردشة في ذاكرة الشخصية وحدها.
          </Paragraph>

          <SegmentedButtons
            value={kind}
            onValueChange={value => setKind(value as FactoryEntryKind)}
            buttons={[
              { value: 'phrase', label: 'كلمة / جملة' },
              { value: 'topic', label: 'موضوع' },
              { value: 'fact', label: 'معلومة' },
            ]}
            style={styles.kindSelector}
          />

          <TextInput
            label={kind === 'topic' ? 'اسم الموضوع أو الكلمات المفتاحية' : kind === 'fact' ? 'الكلمة أو الموضوع المرتبط بالمعلومة' : 'الكلمة أو الجملة'}
            value={trigger}
            onChangeText={setTrigger}
            mode="outlined"
            style={styles.input}
          />
          <TextInput
            label={kind === 'fact' ? 'المعلومة أو الرد المحفوظ' : 'الرد الذي تقوله الشخصية'}
            value={response}
            onChangeText={setResponse}
            mode="outlined"
            multiline
            numberOfLines={4}
            style={styles.input}
          />

          <View style={styles.attachmentRow}>
            <Button mode="outlined" icon="image-plus" onPress={pickAttachments}>
              إضافة صور
            </Button>
            <Paragraph style={styles.attachmentCount}>{attachments.length}/5</Paragraph>
          </View>

          {attachments.length > 0 && (
            <View style={styles.attachments}>
              {attachments.map(item => (
                <View key={item.id} style={styles.attachment}>
                  <Image source={{ uri: item.uri }} style={styles.preview} />
                  <IconButton
                    icon="close-circle"
                    size={18}
                    onPress={() => setAttachments(current => current.filter(value => value.id !== item.id))}
                  />
                </View>
              ))}
            </View>
          )}

          <Button
            mode="contained"
            icon="plus"
            onPress={addReply}
            loading={saving}
            disabled={saving || !trigger.trim() || (!editingEntryId && !response.trim() && attachments.length === 0)}
            style={styles.addButton}
          >
            {editingEntryId ? 'حفظ تعديل المدخل' : 'إضافة الرد للمصنع'}
          </Button>
          <Paragraph style={styles.hint}>
            {editingEntryId ? 'عدّل الكلمة أو الموضوع ثم احفظ. الردود المرتبطة بها ستظل محفوظة.' : 'لإضافة رد آخر لنفس الكلمة، اترك الكلمة كما هي وغيّر نص الرد ثم اضغط إضافة مرة ثانية.'}
          </Paragraph>
        </Card.Content>
      </Card>

      <Title style={styles.listTitle}>المعرفة المحفوظة ({filteredEntries.length} من {libraryEntries.length})</Title>
      <TextInput
        label="ابحث في الكلمات والردود"
        value={search}
        onChangeText={value => { setSearch(value); setVisibleCount(30); }}
        mode="outlined"
        left={<TextInput.Icon icon="magnify" />}
        style={styles.searchInput}
      />
      <View style={styles.filterRow}>
        {([
          { value: 'all', label: 'الكل' },
          { value: 'phrase', label: 'كلمات' },
          { value: 'topic', label: 'موضوعات' },
          { value: 'fact', label: 'معلومات' },
        ] as const).map(option => (
          <Chip
            key={option.value}
            compact
            selected={kindFilter === option.value}
            onPress={() => { setKindFilter(option.value); setVisibleCount(30); }}
            style={styles.filterChip}
          >
            {option.label}
          </Chip>
        ))}
      </View>
      <View style={styles.filterRow}>
        {([
          { value: 'all', label: 'كل الحالات' },
          { value: 'approved', label: 'معتمد' },
          { value: 'pending_review', label: 'مراجعة' },
          { value: 'draft', label: 'مسودة' },
          { value: 'disabled', label: 'معطّل' },
          { value: 'archived', label: 'مؤرشف' },
        ] as const).map(option => (
          <Chip
            key={option.value}
            compact
            selected={statusFilter === option.value}
            onPress={() => { setStatusFilter(option.value); setVisibleCount(30); }}
            style={styles.filterChip}
          >
            {option.label}
          </Chip>
        ))}
      </View>
      {loadingEntries ? (
        <Card style={styles.card}><Card.Content><Paragraph style={styles.empty}>جاري تحميل المكتبة…</Paragraph></Card.Content></Card>
      ) : loadError ? (
        <Card style={styles.card}><Card.Content><Paragraph style={styles.empty}>تعذر تحميل المكتبة: {loadError}</Paragraph><Button onPress={loadEntries}>إعادة المحاولة</Button></Card.Content></Card>
      ) : entries.length === 0 ? (
        <Card style={styles.card}>
          <Card.Content>
            <Paragraph style={styles.empty}>المصنع لسه فاضي. أول إدخال تضيفه هيكون متاحًا لكل الشخصيات.</Paragraph>
          </Card.Content>
        </Card>
      ) : filteredEntries.length === 0 ? (
        <Card style={styles.card}>
          <Card.Content>
            <Paragraph style={styles.empty}>مفيش نتائج مطابقة. جرّب كلمة تانية أو غيّر نوع المحتوى أو الحالة.</Paragraph>
          </Card.Content>
        </Card>
      ) : visibleEntries.map(entry => (
        <Card key={entry.id} style={styles.entryCard} onPress={() => {
            void ReplyFactoryService.discardAttachmentsIfUnreferenced(attachments);
            if (editingReply) void ReplyFactoryService.discardAttachmentsIfUnreferenced(editingReply.attachments);
            setSelectedEntryId(entry.id);
            setTrigger(entry.trigger);
            setKind(entry.kind);
            setResponse('');
            setAttachments([]);
            setEditingEntryId(null);
            setEditingReply(null);
          }}>
          <Card.Content>
            <View style={styles.entryHeader}>
              <View style={styles.entryTitle}>
                <Title style={styles.entryTrigger}>{entry.trigger}</Title>
                <Chip compact>{kindLabels[entry.kind] || 'كلمة / جملة'}</Chip>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <IconButton icon="pencil-outline" onPress={() => {
                  setEditingEntryId(entry.id);
                  setTrigger(entry.trigger);
                  setKind(entry.kind);
                  setResponse('');
                  setAttachments([]);
                }} />
                <IconButton icon="delete-outline" onPress={() => removeEntry(entry)} />
              </View>
            </View>
            <Paragraph style={styles.replyCount}>المصدر: {originLabels[entry.origin || 'legacy_unclassified']} • {statusLabels[entry.status || 'approved']}</Paragraph>
            <Paragraph style={styles.replyCount}>
              {entry.replies.filter(reply => reply.isEnabled !== false).length} فعال • {entry.replies.filter(reply => reply.isEnabled === false).length} معطّل • {entry.replies.length} إجمالي
            </Paragraph>
            {entry.replies.length > 0 && !entry.replies.some(reply => reply.isEnabled !== false) && (
              <Paragraph style={styles.empty}>كل الردود معطّلة؛ المدخل غير مستخدم في المحادثات حاليًا.</Paragraph>
            )}
            {entry.replies.length === 0 && (
              <Paragraph style={styles.empty}>مفيش ردود لسه؛ افتح المدخل لإضافة أول رد.</Paragraph>
            )}
            {entry.replies.map(reply => (
              <View key={reply.id} style={{ marginTop: 6 }}>
                {editingReply?.entryId === entry.id && editingReply.replyId === reply.id ? (
                  <>
                    <TextInput
                      value={editingReply.text}
                      onChangeText={value => setEditingReply(current => current ? { ...current, text: value } : current)}
                      mode="outlined"
                      multiline
                      style={styles.input}
                    />
                    <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
                      <Button compact onPress={() => {
                        if (editingReply) void ReplyFactoryService.discardAttachmentsIfUnreferenced(editingReply.attachments);
                        setEditingReply(null);
                      }}>إلغاء</Button>
                      <Button compact mode="contained" onPress={async () => {
                        try {
                          await ReplyFactoryService.updateReply(entry.id, reply.id, editingReply.text);
                          setEditingReply(null);
                          await loadEntries();
                        } catch (error) {
                          Alert.alert('تعذر حفظ الرد', error instanceof Error ? error.message : 'حصل خطأ أثناء تحديث الرد.');
                        }
                      }} disabled={!editingReply.text.trim()}>حفظ</Button>
                    </View>
                  </>
                ) : (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' }}>
                    <Paragraph style={[styles.replyText, { flex: 1, minWidth: '100%' }]}>
                      • {reply.text || 'رد مرتبط بوسائط'} {reply.isEnabled === false ? ' (معطّل)' : ''} {reply.isFavorite ? ' ★' : ''} {reply.attachments.length > 0 ? '(' + reply.attachments.length + ' وسائط)' : ''}
                    </Paragraph>
                    <IconButton icon={reply.isFavorite ? 'star' : 'star-outline'} size={17} onPress={() => manageReply(entry.id, reply.id, 'favorite', !!reply.isFavorite)} />
                    <IconButton icon={reply.isEnabled === false ? 'play-circle-outline' : 'pause-circle-outline'} size={17} onPress={() => manageReply(entry.id, reply.id, reply.isEnabled === false ? 'enable' : 'disable')} />
                    <IconButton icon="arrow-up" size={17} disabled={entry.replies[0]?.id === reply.id} onPress={() => manageReply(entry.id, reply.id, 'up')} />
                    <IconButton icon="arrow-down" size={17} disabled={entry.replies[entry.replies.length - 1]?.id === reply.id} onPress={() => manageReply(entry.id, reply.id, 'down')} />
                    <IconButton icon="pencil-outline" size={17} onPress={() => setEditingReply({ entryId: entry.id, replyId: reply.id, text: reply.text, attachments: reply.attachments || [] })} />
                    <IconButton icon="delete-outline" size={17} onPress={() => Alert.alert('حذف الرد', 'تحذف الرد ده بس؟', [
                      { text: 'إلغاء', style: 'cancel' },
                      { text: 'حذف', style: 'destructive', onPress: async () => {
                        try { await ReplyFactoryService.deleteReply(entry.id, reply.id); await loadEntries(); }
                        catch (error) { Alert.alert('تعذر حذف الرد', error instanceof Error ? error.message : 'حصل خطأ غير متوقع.'); }
                      } },
                    ])} />
                  </View>
                )}
              </View>
            ))}
          </Card.Content>
        </Card>
      ))}
      {visibleCount < filteredEntries.length && (
        <Button mode="outlined" icon="chevron-down" onPress={() => setVisibleCount(count => count + 30)} style={styles.loadMoreButton}>
          عرض 30 مدخل كمان ({filteredEntries.length - visibleCount} متبقي)
        </Button>
      )}
        </>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 32 },
  card: {
    marginBottom: 18,
    backgroundColor: BookColors.surface,
    borderRadius: 16,
    borderColor: BookColors.primaryLight,
    borderWidth: 1,
  },
  title: { fontFamily: BookTypography.serif, color: BookColors.onSurface, marginBottom: 8 },
  description: { color: BookColors.onSurfaceVariant, lineHeight: 21, marginBottom: 16 },
  kindSelector: { marginBottom: 14 },
  input: { marginBottom: 12, backgroundColor: BookColors.surface },
  attachmentRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  attachmentCount: { color: BookColors.onSurfaceVariant },
  attachments: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 },
  attachment: { flexDirection: 'row', alignItems: 'center', marginRight: 8 },
  preview: { width: 54, height: 54, borderRadius: 8 },
  addButton: { marginTop: 12 },
  hint: { color: BookColors.onSurfaceVariant, marginTop: 10, fontSize: 12 },
  listTitle: { fontFamily: BookTypography.serif, color: BookColors.onSurface, marginBottom: 10 },
  detailHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  detailTitle: { color: BookColors.onSurface, fontFamily: BookTypography.serif, fontSize: 19 },
  replyActions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-start', alignItems: 'center', marginTop: 8 },
  searchInput: { marginBottom: 10, backgroundColor: BookColors.surface },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 14 },
  filterChip: { marginRight: 6, marginBottom: 6 },
  loadMoreButton: { marginTop: 4, marginBottom: 16 },
  entryCard: {
    marginBottom: 10,
    backgroundColor: BookColors.surface,
    borderRadius: 12,
    borderColor: BookColors.primaryLight,
    borderWidth: 1,
  },
  entryHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  entryTitle: { flex: 1 },
  entryTrigger: { fontSize: 17, color: BookColors.onSurface },
  replyCount: { color: BookColors.onSurfaceVariant, fontSize: 12, marginBottom: 5 },
  replyText: { color: BookColors.onSurface, lineHeight: 20, marginTop: 4 },
  empty: { color: BookColors.onSurfaceVariant },
});
