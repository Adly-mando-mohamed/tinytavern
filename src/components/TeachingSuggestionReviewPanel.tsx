import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Image, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Paragraph, Title } from 'react-native-paper';
import { FactoryEntry, FactoryReply, ReplyFactoryService } from '../services/replyFactory';
import { CharacterStorageService } from '../services/characterStorage';
import { BookColors, BookTypography } from '../styles/theme';

interface PendingSuggestion {
  entry: FactoryEntry;
  reply: FactoryReply;
  scope: 'shared' | 'character';
  characterId?: string;
  characterName?: string;
  duplicateWarning: boolean;
}

export const TeachingSuggestionReviewPanel: React.FC = () => {
  const [items, setItems] = useState<PendingSuggestion[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const [sharedEntries, characters] = await Promise.all([
        ReplyFactoryService.getEntries(),
        CharacterStorageService.getAllCharacters(),
      ]);
      const shared = sharedEntries.flatMap(entry => entry.replies
        .filter(reply => reply.status === 'pending_review')
        .map(reply => ({ entry, reply, scope: 'shared' as const, duplicateWarning: false })));
      const privateGroups = await Promise.all(characters.map(async character => ({
        character,
        suggestions: await ReplyFactoryService.getPendingCharacterReplies(character.id),
      })));
      const privateItems = privateGroups.flatMap(({ character, suggestions }) => suggestions.map(item => ({
        ...item,
        scope: 'character' as const,
        characterId: character.id,
        characterName: character.name,
        duplicateWarning: false,
      })));
      const all: PendingSuggestion[] = [...shared, ...privateItems];
      setItems(all.map(item => ({
        ...item,
        duplicateWarning: all.some(other =>
          !(other.entry.id === item.entry.id && other.reply.id === item.reply.id &&
            other.characterId === item.characterId && other.scope === item.scope) &&
          other.scope === item.scope &&
          other.characterId === item.characterId &&
          other.entry.normalizedTrigger === item.entry.normalizedTrigger &&
          ReplyFactoryService.normalize(other.reply.text) === ReplyFactoryService.normalize(item.reply.text)
        ),
      })));
    } catch (error) {
      Alert.alert('تعذر تحميل المقترحات', error instanceof Error ? error.message : 'حصل خطأ غير متوقع.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const updateStatus = async (item: PendingSuggestion, status: 'approved' | 'archived') => {
    try {
      if (item.scope === 'character' && item.characterId) {
        await ReplyFactoryService.setCharacterReplyStatus(item.characterId, item.entry.id, item.reply.id, status);
      } else {
        await ReplyFactoryService.setReplyStatus(item.entry.id, item.reply.id, status);
      }
      await load();
    } catch (error) {
      Alert.alert(status === 'approved' ? 'تعذر الاعتماد' : 'تعذر الأرشفة',
        error instanceof Error ? error.message : 'حصل خطأ غير متوقع.');
    }
  };

  const confirm = (item: PendingSuggestion, status: 'approved' | 'archived') => Alert.alert(
    status === 'approved' ? 'اعتماد الاقتراح' : 'رفض الاقتراح',
    status === 'approved'
      ? item.scope === 'character'
        ? 'الرد هيصبح متاحًا للشخصية دي وحدها، ومش هيتشارك مع أي شخصية تانية. هل تريد اعتماده؟'
        : 'بعد الاعتماد، قد تستخدم كل الشخصيات هذا الرد. تأكد أنه عام ولا يحتوي على معلومات شخصية.'
      : 'هيتم أرشفة الاقتراح والاحتفاظ به خارج الردود المستخدمة. تقدر تستعيده لاحقًا.',
    [
      { text: 'رجوع', style: 'cancel' },
      { text: status === 'approved' ? 'اعتماد' : 'أرشفة', style: status === 'archived' ? 'destructive' : 'default',
        onPress: () => { void updateStatus(item, status); } },
    ]
  );

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Title style={styles.title}>مقترحات تحتاج مراجعة</Title>
      <Paragraph style={styles.note}>كل اقتراح يظل غير مستخدم لحد ما تراجعه وتعتمده. اقتراحات الشخصيات تفضل خاصة بالشخصية، والمقترحات المشتركة فقط هي اللي تقدر كل الشخصيات تستخدمها.</Paragraph>
      <Paragraph style={styles.count}>المقترحات المعلّقة: {items.length}</Paragraph>
      {items.map(item => (
        <Card key={item.scope + '_' + (item.characterId || 'shared') + '_' + item.reply.id} style={styles.card}>
          <Card.Content>
            <Paragraph style={styles.meta}>
              {item.scope === 'character' ? 'ذاكرة شخصية: ' + (item.characterName || 'شخصية') : 'المكتبة المشتركة'}
            </Paragraph>
            <Paragraph style={styles.label}>العبارة التي أدت إلى الاقتراح</Paragraph>
            <Paragraph style={styles.trigger}>{item.entry.trigger}</Paragraph>
            <Paragraph style={styles.label}>الرد المقترح</Paragraph>
            <Paragraph style={styles.reply}>{item.reply.text || 'رد مرفق بوسائط فقط'}</Paragraph>
            {item.reply.attachments?.length ? (
              <View style={styles.attachments}>
                {item.reply.attachments.map(attachment => (
                  <Image key={attachment.id} source={{ uri: attachment.uri }}
                    style={styles.attachmentImage} resizeMode="cover" accessibilityLabel="وسيط مرفق بالاقتراح" />
                ))}
              </View>
            ) : null}
            {item.duplicateWarning ? <Paragraph style={styles.warning}>تنبيه: يوجد اقتراح مطابق في نفس نطاق المعرفة؛ راجع التكرار قبل الاعتماد.</Paragraph> : null}
            <View style={styles.actions}>
              <Button mode="contained" onPress={() => confirm(item, 'approved')}>اعتماد</Button>
              <Button textColor={BookColors.error} onPress={() => confirm(item, 'archived')}>رفض وأرشفة</Button>
            </View>
          </Card.Content>
        </Card>
      ))}
      {!loading && items.length === 0 ? <Paragraph style={styles.note}>مفيش اقتراحات معلّقة حاليًا.</Paragraph> : null}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 32 },
  title: { color: BookColors.onSurface, fontFamily: BookTypography.serif, marginBottom: 8 },
  note: { color: BookColors.onSurfaceVariant, lineHeight: 21, marginBottom: 12 },
  count: { color: BookColors.onSurfaceVariant, marginBottom: 10 },
  card: { backgroundColor: BookColors.surface, marginBottom: 10 },
  label: { color: BookColors.onSurfaceVariant, fontSize: 12, marginTop: 5 },
  trigger: { color: BookColors.onSurface, fontWeight: 'bold', marginBottom: 7 },
  reply: { color: BookColors.onSurface, lineHeight: 22 },
  attachments: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  attachmentImage: { width: 104, height: 104, borderRadius: 10, backgroundColor: BookColors.surfaceVariant },
  meta: { color: BookColors.onSurfaceVariant, fontSize: 11, marginTop: 9 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', marginTop: 10 },
  warning: { color: BookColors.error, fontSize: 12, lineHeight: 18, marginTop: 7 },
});
