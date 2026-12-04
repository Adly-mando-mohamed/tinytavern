import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Image, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Paragraph, Title } from 'react-native-paper';
import { FactoryEntry, FactoryReply, ReplyFactoryService } from '../services/replyFactory';
import { BookColors, BookTypography } from '../styles/theme';

interface PendingSuggestion {
  entry: FactoryEntry;
  reply: FactoryReply;
  duplicateWarning: boolean;
}

export const TeachingSuggestionReviewPanel: React.FC = () => {
  const [items, setItems] = useState<PendingSuggestion[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const entries = await ReplyFactoryService.getEntries();
      const pending = entries.flatMap(entry => entry.replies
        .filter(reply => reply.status === 'pending_review')
        .map(reply => ({ entry, reply })));
      setItems(pending.map(item => ({
        ...item,
        duplicateWarning: entries.some(entry => entry.replies.some(reply =>
          !(entry.id === item.entry.id && reply.id === item.reply.id) &&
          entry.normalizedTrigger === item.entry.normalizedTrigger &&
          ReplyFactoryService.normalize(reply.text) === ReplyFactoryService.normalize(item.reply.text)
        )),
      })));
    } catch (error) {
      Alert.alert('تعذر تحميل المقترحات', error instanceof Error ? error.message : 'حصل خطأ غير متوقع.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const approve = (item: PendingSuggestion) => Alert.alert(
    'اعتماد الاقتراح',
    item.entry.status === 'disabled' || item.entry.status === 'archived'
      ? 'الرد سيُعتمد، لكن المدخل نفسه معطّل أو مؤرشف؛ لن يظهر في المحادثات حتى تستعيد المدخل من المكتبة. هل راجعت أن الرد عام؟'
      : 'بعد الاعتماد، قد تستخدم كل الشخصيات هذا الرد عند ورود العبارة نفسها. هل راجعت أنه عام ولا يحتوي على معلومات شخصية؟',
    [
      { text: 'رجوع', style: 'cancel' },
      { text: 'اعتماد', onPress: async () => {
        try {
          // Review only this suggestion. Never approve the whole entry as a side effect.
          await ReplyFactoryService.setReplyStatus(item.entry.id, item.reply.id, 'approved');
          await load();
        } catch (error) { Alert.alert('تعذر الاعتماد', error instanceof Error ? error.message : 'حصل خطأ غير متوقع.'); }
      } },
    ]
  );

  const reject = (item: PendingSuggestion) => Alert.alert(
    'رفض الاقتراح',
    'هيتم أرشفته والاحتفاظ به خارج الردود المستخدمة. تقدر تستعيده لاحقًا من المكتبة.',
    [
      { text: 'إلغاء', style: 'cancel' },
      { text: 'أرشفة الاقتراح', style: 'destructive', onPress: async () => {
        try {
          // Archive only this suggestion; sibling replies and entry status stay unchanged.
          await ReplyFactoryService.setReplyStatus(item.entry.id, item.reply.id, 'archived');
          await load();
        } catch (error) { Alert.alert('تعذر أرشفة الاقتراح', error instanceof Error ? error.message : 'حصل خطأ غير متوقع.'); }
      } },
    ]
  );

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Title style={styles.title}>مقترحات تحتاج مراجعة</Title>
      <Paragraph style={styles.note}>الردود هنا غير متاحة لأي شخصية حتى تعتمدها. راجع العبارة والرد معًا، وتأكد أن المحتوى عام ولا يكشف تفاصيل شخصية.</Paragraph>
      <Paragraph style={styles.count}>المقترحات المعلّقة: {items.length}</Paragraph>
      {items.map(item => (
        <Card key={item.reply.id} style={styles.card}><Card.Content>
          <Paragraph style={styles.label}>العبارة التي أدت إلى الاقتراح</Paragraph>
          <Paragraph style={styles.trigger}>{item.entry.trigger}</Paragraph>
          <Paragraph style={styles.label}>الرد المقترح</Paragraph>
          <Paragraph style={styles.reply}>{item.reply.text || 'رد مرفق بوسائط فقط'}</Paragraph>
          {item.reply.attachments?.length ? (
            <View style={styles.attachments}>
              {item.reply.attachments.map(attachment => (
                <Image
                  key={attachment.id}
                  source={{ uri: attachment.uri }}
                  style={styles.attachmentImage}
                  resizeMode="cover"
                  accessibilityLabel="وسيط مرفق بالاقتراح"
                />
              ))}
            </View>
          ) : null}
          <Paragraph style={styles.meta}>{item.reply.sourceLabel || 'محتوى يحتاج مراجعة'} • النطاق: المكتبة المشتركة</Paragraph>
          {item.duplicateWarning ? <Paragraph style={styles.warning}>تنبيه: يوجد رد مطابق أو بنفس العبارة في المكتبة؛ راجع التكرار قبل الاعتماد.</Paragraph> : null}
          {item.entry.status === 'disabled' || item.entry.status === 'archived' ? <Paragraph style={styles.warning}>المدخل الأساسي {item.entry.status === 'archived' ? 'مؤرشف' : 'معطّل'}؛ اعتماد الرد وحده لن يفعّله.</Paragraph> : null}
          {item.entry.status === 'pending_review' || item.entry.status === 'draft' ? <Paragraph style={styles.warning}>حالة المدخل نفسه «{item.entry.status === 'draft' ? 'مسودة' : 'قيد المراجعة'}»؛ مراجعة الرد هنا لا تعتمد المدخل تلقائيًا.</Paragraph> : null}
          <View style={styles.actions}>
            <Button mode="contained" onPress={() => approve(item)}>
              {item.entry.status === 'approved' ? 'اعتماد الرد' : 'اعتماد الرد فقط'}
            </Button>
            <Button textColor={BookColors.error} onPress={() => reject(item)}>رفض وأرشفة</Button>
          </View>
        </Card.Content></Card>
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
