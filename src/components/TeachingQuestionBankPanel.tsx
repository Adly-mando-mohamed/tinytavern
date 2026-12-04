import React, { useCallback, useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, IconButton, Paragraph, TextInput, Title } from 'react-native-paper';
import { TeachingQuestion, TeachingQuestionBankService } from '../services/teachingQuestionBank';
import { BookColors, BookTypography } from '../styles/theme';

export const TeachingQuestionBankPanel: React.FC = () => {
  const [questions, setQuestions] = useState<TeachingQuestion[]>([]);
  const [draft, setDraft] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try { setQuestions(await TeachingQuestionBankService.getQuestions()); }
    catch (error) { Alert.alert('تعذر تحميل الأسئلة', error instanceof Error ? error.message : 'حصل خطأ غير متوقع.'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const save = async () => {
    try {
      if (editingId) await TeachingQuestionBankService.updateQuestion(editingId, draft);
      else await TeachingQuestionBankService.addQuestion(draft);
      setDraft(''); setEditingId(null); await load();
    } catch (error) { Alert.alert('تعذر حفظ الصياغة', error instanceof Error ? error.message : 'حصل خطأ غير متوقع.'); }
  };

  const remove = (question: TeachingQuestion) => Alert.alert('حذف الصياغة', 'هيتم حذفها من بنك التعليم فقط.', [
    { text: 'إلغاء', style: 'cancel' },
    { text: 'حذف', style: 'destructive', onPress: async () => {
      try { await TeachingQuestionBankService.deleteQuestion(question.id); await load(); }
      catch (error) { Alert.alert('تعذر حذف الصياغة', error instanceof Error ? error.message : 'حصل خطأ غير متوقع.'); }
    } },
  ]);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Title style={styles.title}>بنك أسئلة التعليم</Title>
      <Paragraph style={styles.note}>دي صياغات بتظهر لما الشخصية تقف قدام رسالة مش عارفة ترد عليها. {'{{input}}'} بتتبدل تلقائيًا برسالة المستخدم. إجابة المستخدم تفضل اقتراحًا، ومش بتتحفظ إلا بعد اختيار نطاق الحفظ صراحةً.</Paragraph>
      <Card style={styles.editor}><Card.Content>
        <TextInput mode="outlined" multiline value={draft} onChangeText={setDraft} placeholder="مثال: ممكن تعلّمني أرد إزاي على: {{input}}؟" />
        <View style={styles.actions}>
          <Button mode="contained" onPress={save} disabled={!draft.trim()}>{editingId ? 'حفظ التعديل' : 'إضافة صياغة'}</Button>
          {editingId ? <Button onPress={() => { setEditingId(null); setDraft(''); }}>إلغاء</Button> : null}
        </View>
      </Card.Content></Card>
      <Paragraph style={styles.count}>الصياغات: {questions.length} • المفعّلة: {questions.filter(item => item.isEnabled).length}</Paragraph>
      {questions.map(question => (
        <Card key={question.id} style={styles.card}><Card.Content>
          <Paragraph style={styles.question}>{question.text}</Paragraph>
          <View style={styles.actions}>
            <Button compact onPress={async () => {
              try { await TeachingQuestionBankService.setEnabled(question.id, !question.isEnabled); await load(); }
              catch (error) { Alert.alert('تعذر تحديث الصياغة', error instanceof Error ? error.message : 'حصل خطأ غير متوقع.'); }
            }}>{question.isEnabled ? 'إيقاف' : 'تفعيل'}</Button>
            <Button compact onPress={() => { setEditingId(question.id); setDraft(question.text); }}>تعديل</Button>
            <IconButton icon="delete-outline" onPress={() => remove(question)} />
          </View>
          <Paragraph style={styles.meta}>{question.origin === 'built_in' ? 'صياغة أساسية' : 'أضافها المستخدم'}</Paragraph>
        </Card.Content></Card>
      ))}
      {!loading && questions.length === 0 ? <Paragraph style={styles.note}>مفيش صياغات مفعّلة أو محفوظة. أضف صياغة جديدة.</Paragraph> : null}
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
