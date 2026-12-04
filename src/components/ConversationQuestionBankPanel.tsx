import React, { useCallback, useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, IconButton, Paragraph, TextInput, Title } from 'react-native-paper';
import { ConversationQuestion, ConversationQuestionBankService } from '../services/conversationQuestionBank';
import { BookColors, BookTypography } from '../styles/theme';

export const ConversationQuestionBankPanel: React.FC = () => {
  const [questions, setQuestions] = useState<ConversationQuestion[]>([]);
  const [draft, setDraft] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try { setQuestions(await ConversationQuestionBankService.getQuestions()); }
    catch (error) { Alert.alert('تعذر تحميل الأسئلة', error instanceof Error ? error.message : 'حصل خطأ غير متوقع.'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const save = async () => {
    try {
      if (editingId) await ConversationQuestionBankService.updateQuestion(editingId, draft);
      else await ConversationQuestionBankService.addQuestion(draft);
      setDraft('');
      setEditingId(null);
      await load();
    } catch (error) { Alert.alert('تعذر حفظ السؤال', error instanceof Error ? error.message : 'حصل خطأ غير متوقع.'); }
  };

  const remove = (question: ConversationQuestion) => Alert.alert('حذف السؤال', 'هيتحذف السؤال من بنك المحادثة فقط، من غير ما يؤثر على ذاكرة أي شخصية.', [
    { text: 'إلغاء', style: 'cancel' },
    { text: 'حذف', style: 'destructive', onPress: async () => {
      try { await ConversationQuestionBankService.deleteQuestion(question.id); await load(); }
      catch (error) { Alert.alert('تعذر حذف السؤال', error instanceof Error ? error.message : 'حصل خطأ غير متوقع.'); }
    } },
  ]);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Title style={styles.title}>بنك أسئلة المحادثة</Title>
      <Paragraph style={styles.note}>أسئلة لفتح الحوار ومتابعته فقط. منفصلة تمامًا عن أسئلة تعليم الشخصية وعن رسائل المستخدم غير المفهومة.</Paragraph>
      <Card style={styles.editor}><Card.Content>
        <TextInput mode="outlined" multiline value={draft} onChangeText={setDraft} placeholder="اكتب سؤالًا لفتح الحوار..." />
        <View style={styles.actions}>
          <Button mode="contained" onPress={save} disabled={!draft.trim()}>{editingId ? 'حفظ التعديل' : 'إضافة سؤال'}</Button>
          {editingId ? <Button onPress={() => { setEditingId(null); setDraft(''); }}>إلغاء</Button> : null}
        </View>
      </Card.Content></Card>
      <Paragraph style={styles.count}>الأسئلة: {questions.length} • المفعّلة: {questions.filter(item => item.isEnabled).length}</Paragraph>
      {questions.map(question => (
        <Card key={question.id} style={styles.card}><Card.Content>
          <Paragraph style={styles.question}>{question.text}</Paragraph>
          <View style={styles.actions}>
            <Button compact onPress={async () => {
              try { await ConversationQuestionBankService.setEnabled(question.id, !question.isEnabled); await load(); }
              catch (error) { Alert.alert('تعذر تحديث السؤال', error instanceof Error ? error.message : 'حصل خطأ غير متوقع.'); }
            }}>{question.isEnabled ? 'إيقاف' : 'تفعيل'}</Button>
            <Button compact onPress={() => { setEditingId(question.id); setDraft(question.text); }}>تعديل</Button>
            <IconButton icon="delete-outline" onPress={() => remove(question)} />
          </View>
          <Paragraph style={styles.meta}>{question.origin === 'legacy_migrated' ? 'سؤال قديم تم نقله تلقائيًا' : question.origin === 'built_in' ? 'سؤال أساسي' : 'أضافه المستخدم'}</Paragraph>
        </Card.Content></Card>
      ))}
      {!loading && questions.length === 0 ? <Paragraph style={styles.note}>لسه مفيش أسئلة. أضف أول سؤال من فوق.</Paragraph> : null}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 32 },
  title: { color: BookColors.onSurface, fontFamily: BookTypography.serif, marginBottom: 8 },
  note: { color: BookColors.onSurfaceVariant, lineHeight: 21, marginBottom: 12 },
  editor: { backgroundColor: BookColors.surface, marginBottom: 14 },
  card: { backgroundColor: BookColors.surface, marginBottom: 9 },
  question: { color: BookColors.onSurface, lineHeight: 23 },
  count: { color: BookColors.onSurfaceVariant, marginBottom: 10 },
  meta: { color: BookColors.onSurfaceVariant, fontSize: 11 },
  actions: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', marginTop: 8 },
});
