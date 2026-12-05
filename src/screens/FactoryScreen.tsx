import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, IconButton, Paragraph, Title } from 'react-native-paper';
import { ReplyFactoryPanel } from '../components/ReplyFactoryPanel';
import { ConversationLibraryPanel } from '../components/ConversationLibraryPanel';
import { ConversationQuestionBankPanel } from '../components/ConversationQuestionBankPanel';
import { TeachingQuestionBankPanel } from '../components/TeachingQuestionBankPanel';
import { TeachingSuggestionReviewPanel } from '../components/TeachingSuggestionReviewPanel';
import { ReplyFactoryService } from '../services/replyFactory';
import { BookColors, BookTypography } from '../styles/theme';

interface Props {
  navigation: any;
}

type FactorySection = 'home' | 'library' | 'openings' | 'conversationQuestions' | 'teachingQuestions' | 'suggestions' | 'usage';

export const FactoryScreen: React.FC<Props> = ({ navigation }) => {
  const [section, setSection] = useState<FactorySection>('home');
  const [entryCount, setEntryCount] = useState<number | null>(null);

  useEffect(() => {
    if (section !== 'home') return;
    let mounted = true;
    ReplyFactoryService.getEntries()
      .then(entries => {
        if (mounted) setEntryCount(entries.filter(entry => entry.normalizedTrigger !== ReplyFactoryService.normalize('اسألني سؤال')).length);
      })
      .catch(error => console.error('Could not load factory summary:', error));
    return () => {
      mounted = false;
    };
  }, [section]);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <IconButton
          icon={section !== 'home' ? 'arrow-right' : 'arrow-left'}
          onPress={() => section !== 'home' ? setSection('home') : navigation.goBack()}
          iconColor={BookColors.onSurface}
        />
        <Title style={styles.headerTitle}>
          {section === 'library' ? 'مكتبة المعرفة' : section === 'openings' ? 'رسائل البداية' : section === 'conversationQuestions' ? 'بنك أسئلة المحادثة' : section === 'teachingQuestions' ? 'بنك أسئلة التعليم' : section === 'suggestions' ? 'مقترحات تحتاج مراجعة' : section === 'usage' ? 'استخدام الشخصيات' : 'Read my mind! 📚'}
        </Title>
        <View style={styles.headerSpacer} />
      </View>

      {section === 'library' ? (
        <ReplyFactoryPanel />
      ) : section === 'openings' ? (
        <ConversationLibraryPanel />
      ) : section === 'conversationQuestions' ? (
        <ConversationQuestionBankPanel />
      ) : section === 'teachingQuestions' ? (
        <TeachingQuestionBankPanel />
      ) : section === 'suggestions' ? (
        <TeachingSuggestionReviewPanel />
      ) : section === 'usage' ? (
        <ScrollView contentContainerStyle={styles.content}>
          <Card style={styles.introCard}><Card.Content>
            <Title style={styles.title}>إزاي الشخصيات بتستخدم المكتبة؟</Title>
            <Paragraph style={styles.description}>المكتبة المشتركة بتوفر كلمات وموضوعات وردود عامة لكل الشخصيات، لكنها لا تخلط ذكرياتهم أو هويتهم.</Paragraph>
          </Card.Content></Card>
          <Card style={styles.sectionCard}><Card.Content>
            <Title style={styles.sectionName}>المحتوى المشترك</Title>
            <Paragraph style={styles.sectionDescription}>كل شخصية تقدر تستخدم الردود العامة المعتمدة. المسودات والمقترحات المعلّقة والمعطّلة والمؤرشفة لا تدخل في المطابقة.</Paragraph>
          </Card.Content></Card>
          <Card style={styles.sectionCard}><Card.Content>
            <Title style={styles.sectionName}>ذاكرة كل شخصية</Title>
            <Paragraph style={styles.sectionDescription}>أي رد تعلّمه لشخصية يدخل مراجعة مستقلة، وبعد اعتماده يظل في مساحة تخزين مرتبطة بمعرّفها ولا يظهر في مكتبة الشخصيات الأخرى.</Paragraph>
          </Card.Content></Card>
          <Card style={styles.sectionCard}><Card.Content>
            <Title style={styles.sectionName}>هوية الشخصية</Title>
            <Paragraph style={styles.sectionDescription}>الاسم والسمات وطريقة المخاطبة تأتي من بطاقة الشخصية. المكتبة لا تنشئ للشخصية ماضيًا أو تفضيلات أو معلومات شخصية من عندها.</Paragraph>
          </Card.Content></Card>
          <Card style={styles.sectionCard}><Card.Content>
            <Title style={styles.sectionName}>مراجعة المقترحات</Title>
            <Paragraph style={styles.sectionDescription}>كل ما تتعلمه شخصية يدخل قائمة المراجعة أولًا. بعد الاعتماد يظل خاصًا بها؛ أما الاقتراحات المشتركة فلا تستخدمها أي شخصية إلا بعد اعتمادها في المكتبة المشتركة.</Paragraph>
          </Card.Content></Card>
        </ScrollView>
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

          <Card style={styles.sectionCard} onPress={() => setSection('openings')}>
            <Card.Content style={styles.sectionContent}>
              <View style={styles.sectionIcon}><IconButton icon="message-text-outline" size={25} /></View>
              <View style={styles.sectionText}>
                <Title style={styles.sectionName}>رسائل البداية</Title>
                <Paragraph style={styles.sectionDescription}>إدارة الرسائل الافتتاحية للشخصيات في قسم مستقل عن الردود وأسئلة المحادثة.</Paragraph>
              </View>
              <IconButton icon="chevron-left" onPress={() => setSection('openings')} />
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

          <Card style={styles.sectionCard} onPress={() => setSection('suggestions')}>
            <Card.Content style={styles.sectionContent}>
              <View style={styles.sectionIcon}><IconButton icon="inbox-arrow-down-outline" size={25} /></View>
              <View style={styles.sectionText}>
                <Title style={styles.sectionName}>مقترحات تحتاج مراجعة</Title>
                <Paragraph style={styles.sectionDescription}>راجع الردود التي اقترحها المستخدم قبل إتاحتها لكل الشخصيات.</Paragraph>
              </View>
              <IconButton icon="chevron-left" onPress={() => setSection('suggestions')} />
            </Card.Content>
          </Card>

          <Card style={styles.sectionCard} onPress={() => setSection('usage')}>
            <Card.Content style={styles.sectionContent}>
              <View style={styles.sectionIcon}><IconButton icon="account-group-outline" size={25} /></View>
              <View style={styles.sectionText}>
                <Title style={styles.sectionName}>استخدام الشخصيات</Title>
                <Paragraph style={styles.sectionDescription}>افهم الفرق بين المكتبة المشتركة وذاكرة كل شخصية الخاصة.</Paragraph>
              </View>
              <IconButton icon="chevron-left" onPress={() => setSection('usage')} />
            </Card.Content>
          </Card>
          <Paragraph style={styles.note}>ذاكرة كل شخصية تظل خاصة بها. المقترحات المشتركة لا تصبح متاحة إلا بعد اعتمادها يدويًا.</Paragraph>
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
