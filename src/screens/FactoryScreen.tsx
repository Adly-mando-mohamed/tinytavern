import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, IconButton, Paragraph, Title } from 'react-native-paper';
import { ReplyFactoryPanel } from '../components/ReplyFactoryPanel';
import { ConversationQuestionBankPanel } from '../components/ConversationQuestionBankPanel';
import { TeachingQuestionBankPanel } from '../components/TeachingQuestionBankPanel';
import { ReplyFactoryService } from '../services/replyFactory';
import { BookColors, BookTypography } from '../styles/theme';

interface Props {
  navigation: any;
}

type FactorySection = 'home' | 'library' | 'conversationQuestions' | 'teachingQuestions';

export const FactoryScreen: React.FC<Props> = ({ navigation }) => {
  const [section, setSection] = useState<FactorySection>('home');
  const [entryCount, setEntryCount] = useState<number | null>(null);

  useEffect(() => {
    let mounted = true;
    ReplyFactoryService.getEntries()
      .then(entries => {
        if (mounted) setEntryCount(entries.length);
      })
      .catch(error => console.error('Could not load factory summary:', error));
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <IconButton
          icon={section !== 'home' ? 'arrow-right' : 'arrow-left'}
          onPress={() => section !== 'home' ? setSection('home') : navigation.goBack()}
          iconColor={BookColors.onSurface}
        />
        <Title style={styles.headerTitle}>
          {section === 'library' ? 'مكتبة المعرفة' : section === 'conversationQuestions' ? 'بنك أسئلة المحادثة' : section === 'teachingQuestions' ? 'بنك أسئلة التعليم' : 'Read my mind! 📚'}
        </Title>
        <View style={styles.headerSpacer} />
      </View>

      {section === 'library' ? (
        <ReplyFactoryPanel />
      ) : section === 'conversationQuestions' ? (
        <ConversationQuestionBankPanel />
      ) : section === 'teachingQuestions' ? (
        <TeachingQuestionBankPanel />
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <Card style={styles.introCard}>
            <Card.Content>
              <Title style={styles.title}>Read my mind! 📚</Title>
              <Paragraph style={styles.description}>
                نظّم الكلمات والردود والموضوعات في مكان واحد. تظل هوية كل شخصية وذكرياتها الخاصة منفصلة عن المكتبة المشتركة.
              </Paragraph>
              <View style={styles.statRow}>
                <View>
                  <Paragraph style={styles.statLabel}>مدخلات المكتبة</Paragraph>
                  <Title style={styles.statValue}>{entryCount === null ? '—' : entryCount}</Title>
                </View>
                <Button mode="contained" icon="book-open" onPress={() => setSection('library')}>
                  فتح المكتبة
                </Button>
              </View>
            </Card.Content>
          </Card>

          <Title style={styles.sectionTitle}>أقسام Read my mind!</Title>
          <Card style={styles.sectionCard}>
            <Card.Content style={styles.sectionContent}>
              <View style={styles.sectionIcon}><IconButton icon="book-edit-outline" size={25} /></View>
              <View style={styles.sectionText}>
                <Title style={styles.sectionName}>مكتبة الردود والمعرفة</Title>
                <Paragraph style={styles.sectionDescription}>إضافة وتعديل الكلمات والردود والموضوعات والمعلومات.</Paragraph>
              </View>
              <IconButton icon="chevron-left" onPress={() => setSection('library')} />
            </Card.Content>
          </Card>

          <Card style={styles.sectionCard} onPress={() => setSection('conversationQuestions')}>
            <Card.Content style={styles.sectionContent}>
              <View style={styles.sectionIcon}><IconButton icon="comment-question-outline" size={25} /></View>
              <View style={styles.sectionText}>
                <Title style={styles.sectionName}>بنك أسئلة المحادثة</Title>
                <Paragraph style={styles.sectionDescription}>إضافة وتعديل وحذف الأسئلة وتفعيلها أو إيقافها، بعيدًا عن أسئلة التعليم.</Paragraph>
              </View>
              <IconButton icon="chevron-left" onPress={() => setSection('conversationQuestions')} />
            </Card.Content>
          </Card>

          <Card style={styles.sectionCard} onPress={() => setSection('teachingQuestions')}>
            <Card.Content style={styles.sectionContent}>
              <View style={styles.sectionIcon}><IconButton icon="school-outline" size={25} /></View>
              <View style={styles.sectionText}>
                <Title style={styles.sectionName}>بنك أسئلة التعليم</Title>
                <Paragraph style={styles.sectionDescription}>صياغات تسأل بها الشخصية المستخدم عن الرد المناسب، منفصلة عن أسئلة فتح الحوار.</Paragraph>
              </View>
              <IconButton icon="chevron-left" onPress={() => setSection('teachingQuestions')} />
            </Card.Content>
          </Card>

          <Card style={styles.sectionCard}>
            <Card.Content style={styles.sectionContent}>
              <View style={styles.sectionIcon}><IconButton icon="inbox-arrow-down-outline" size={25} /></View>
              <View style={styles.sectionText}>
                <Title style={styles.sectionName}>مقترحات تحتاج مراجعة</Title>
                <Paragraph style={styles.sectionDescription}>لن تُضاف أي إجابة يتعلمها التطبيق للمكتبة تلقائيًا؛ الاعتماد يظل بقرار منك.</Paragraph>
              </View>
            </Card.Content>
          </Card>

          <Card style={styles.sectionCard}>
            <Card.Content style={styles.sectionContent}>
              <View style={styles.sectionIcon}><IconButton icon="account-group-outline" size={25} /></View>
              <View style={styles.sectionText}>
                <Title style={styles.sectionName}>استخدام الشخصيات</Title>
                <Paragraph style={styles.sectionDescription}>المكتبة مشتركة، لكن ذاكرة كل شخصية ومعلوماتها الخاصة لا تُعرض هنا.</Paragraph>
              </View>
            </Card.Content>
          </Card>
          <Paragraph style={styles.note}>الأقسام غير المتاحة بعد معروضة للتوضيح فقط، ولن تفتح شاشات فارغة.</Paragraph>
        </ScrollView>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: BookColors.background },
  header: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: BookColors.surface,
    borderBottomWidth: 1,
    borderBottomColor: BookColors.primaryLight,
    paddingHorizontal: 8,
  },
  headerTitle: { flex: 1, fontFamily: BookTypography.serif, color: BookColors.onSurface, fontSize: 19 },
  headerSpacer: { width: 48 },
  content: { padding: 16, paddingBottom: 32 },
  introCard: {
    marginBottom: 22,
    backgroundColor: BookColors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: BookColors.primaryLight,
  },
  title: { color: BookColors.onSurface, fontFamily: BookTypography.serif, marginBottom: 8 },
  description: { color: BookColors.onSurfaceVariant, lineHeight: 22 },
  statRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 18 },
  statLabel: { color: BookColors.onSurfaceVariant, fontSize: 12 },
  statValue: { color: BookColors.onSurface, fontSize: 25 },
  sectionTitle: { color: BookColors.onSurface, fontFamily: BookTypography.serif, marginBottom: 10, fontSize: 20 },
  sectionCard: {
    marginBottom: 10,
    backgroundColor: BookColors.surface,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: BookColors.primaryLight,
  },
  sectionContent: { flexDirection: 'row', alignItems: 'center', paddingVertical: 5 },
  sectionIcon: { marginRight: 2 },
  sectionText: { flex: 1 },
  sectionName: { color: BookColors.onSurface, fontSize: 16, fontFamily: BookTypography.serif },
  sectionDescription: { color: BookColors.onSurfaceVariant, fontSize: 12, lineHeight: 18 },
  note: { color: BookColors.onSurfaceVariant, fontSize: 11, lineHeight: 17, marginTop: 8 },
});
