import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, Share, StyleSheet, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import { Button, Card, Chip, IconButton, Paragraph, SegmentedButtons, TextInput, Title } from 'react-native-paper';
import { ConversationLibraryService, OpeningCategory, OpeningMessage } from '../services/conversationLibrary';
import { BookColors, BookTypography } from '../styles/theme';

const categories: Array<{ value: OpeningCategory; label: string }> = [
  { value: 'friendly', label: 'ترحيب' },
  { value: 'return', label: 'عودة' },
  { value: 'playful', label: 'مرح' },
  { value: 'reflective', label: 'تأمل' },
  { value: 'morning', label: 'صباح' },
  { value: 'evening', label: 'مساء' },
  { value: 'romantic', label: 'رومانسي' },
  { value: 'calm', label: 'هادئ' },
  { value: 'spontaneous', label: 'عفوي' },
  { value: 'creative', label: 'إبداع' },
  { value: 'resume', label: 'استكمال' },
];

export const ConversationLibraryPanel: React.FC = () => {
  const [entries, setEntries] = useState<OpeningMessage[]>([]);
  const [text, setText] = useState('');
  const [category, setCategory] = useState<OpeningCategory>('friendly');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'enabled' | 'favorites'>('all');

  const load = async () => {
    try { setEntries(await ConversationLibraryService.getOpeningMessages()); }
    catch (error) { Alert.alert('خطأ', 'تعذر تحميل مكتبة الرسائل الافتتاحية.'); }
  };

  useEffect(() => { load(); }, []);

  const save = async () => {
    if (!text.trim()) return;
    try {
      if (editingId) await ConversationLibraryService.updateOpeningMessage(editingId, { text: text.trim(), category });
      else await ConversationLibraryService.addOpeningMessage(text, category);
      setText('');
      setEditingId(null);
      await load();
    } catch (error) {
      Alert.alert('خطأ', error instanceof Error ? error.message : 'تعذر حفظ الرسالة.');
    }
  };

  const edit = (item: OpeningMessage) => {
    setEditingId(item.id);
    setText(item.text);
    setCategory(item.category);
  };

  const remove = (item: OpeningMessage) => Alert.alert(
    'حذف الرسالة',
    'متأكد إنك عايز تحذف الرسالة الافتتاحية دي؟',
    [{ text: 'إلغاء', style: 'cancel' }, { text: 'حذف', style: 'destructive', onPress: async () => {
      try {
        await ConversationLibraryService.deleteOpeningMessage(item.id);
        await load();
      } catch (error) {
        Alert.alert('تعذر الحذف', error instanceof Error ? error.message : 'حصل خطأ أثناء حذف الرسالة.');
      }
    }}]
  );

  const visible = entries.filter(item =>
    filter === 'enabled' ? item.enabled :
    filter === 'favorites' ? item.favorite : true
  );

  const exportLibrary = async () => {
    try {
      const json = await ConversationLibraryService.exportOpeningMessages();
      await Share.share({ title: 'مكتبة الرسائل الافتتاحية', message: json });
    } catch (error) {
      Alert.alert('خطأ', 'تعذر تجهيز نسخة التصدير.');
    }
  };

  const importLibrary = async () => {
    try {
      const picked = await DocumentPicker.getDocumentAsync({ type: 'application/json', copyToCacheDirectory: true });
      if (picked.canceled || !picked.assets?.[0]) return;
      if (typeof picked.assets[0].size === 'number' && picked.assets[0].size > 2_000_000) {
        Alert.alert('الملف كبير جدًا', 'الحد الأقصى لاستيراد مكتبة الرسائل هو 2 ميجابايت.');
        return;
      }
      const json = await FileSystem.readAsStringAsync(picked.assets[0].uri);
      const count = await ConversationLibraryService.importOpeningMessages(json);
      await load();
      Alert.alert('تم الاستيراد', 'تم استيراد ' + count + ' رسالة.');
    } catch (error) {
      Alert.alert('تعذر الاستيراد', error instanceof Error ? error.message : 'تأكد إن الملف JSON صحيح.');
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Card style={styles.card}>
        <Card.Content>
          <Title style={styles.title}>مكتبة الرسائل الافتتاحية</Title>
          <Paragraph style={styles.description}>
            مكتبة مستقلة عن الردود العادية. فيها رسائل لبداية محادثة جديدة، والترحيب عند العودة، واستكمال الكلام السابق. تقدر تعدّل أي رسالة أو توقفها أو تحذفها وتضيف رسائلك.
          </Paragraph>
          <TextInput label="نص الرسالة الافتتاحية" value={text} onChangeText={setText} multiline mode="outlined" style={styles.input} />
          <Paragraph style={styles.label}>التصنيف</Paragraph>
          <View style={styles.categoryWrap}>
            {categories.map(item => (
              <Chip key={item.value} selected={category === item.value} onPress={() => setCategory(item.value)} style={styles.chip}>{item.label}</Chip>
            ))}
          </View>
          <View style={styles.actions}>
            <Button mode="contained" onPress={save} disabled={!text.trim()} icon={editingId ? 'content-save' : 'plus'}>
              {editingId ? 'حفظ التعديل' : 'إضافة للمكتبة'}
            </Button>
            {editingId && <Button mode="text" onPress={() => { setEditingId(null); setText(''); }}>إلغاء</Button>}
          </View>
        </Card.Content>
      </Card>

      <View style={styles.listHeader}>
        <Title style={styles.title}>الرسائل ({entries.length})</Title>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button compact mode="outlined" icon="upload" onPress={importLibrary}>استيراد JSON</Button>
          <Button compact mode="outlined" icon="share-variant" onPress={exportLibrary}>تصدير</Button>
        </View>
        <SegmentedButtons
          value={filter}
          onValueChange={value => setFilter(value as 'all' | 'enabled' | 'favorites')}
          buttons={[
            { value: 'all', label: 'الكل' },
            { value: 'enabled', label: 'مفعّلة' },
            { value: 'favorites', label: 'المفضلة' },
          ]}
        />
      </View>
      {visible.map(item => (
        <Card key={item.id} style={styles.entry}>
          <Card.Content>
            <View style={styles.entryTop}>
              <Chip compact>{categories.find(value => value.value === item.category)?.label || item.category}</Chip>
              <View style={styles.iconActions}>
                <IconButton icon={item.favorite ? 'star' : 'star-outline'} size={19} onPress={async () => {
                  try {
                    await ConversationLibraryService.updateOpeningMessage(item.id, { favorite: !item.favorite });
                    await load();
                  } catch (error) {
                    Alert.alert('تعذر تحديث المفضلة', error instanceof Error ? error.message : 'حصل خطأ أثناء تحديث الرسالة.');
                  }
                }} />
                <IconButton icon={item.enabled ? 'eye' : 'eye-off'} size={19} onPress={async () => {
                  try {
                    await ConversationLibraryService.updateOpeningMessage(item.id, { enabled: !item.enabled });
                    await load();
                  } catch (error) {
                    Alert.alert('تعذر تحديث الحالة', error instanceof Error ? error.message : 'حصل خطأ أثناء تحديث الرسالة.');
                  }
                }} />
                <IconButton icon="pencil-outline" size={19} onPress={() => edit(item)} />
                <IconButton icon="delete-outline" size={19} onPress={() => remove(item)} />
              </View>
            </View>
            <Paragraph style={styles.message}>{item.text}</Paragraph>
            {!item.enabled && <Paragraph style={styles.disabled}>متوقفة — لن تظهر في المحادثات</Paragraph>}
          </Card.Content>
        </Card>
      ))}
      {visible.length === 0 && <Paragraph style={styles.empty}>مفيش رسائل في الاختيار ده.</Paragraph>}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 32 },
  card: { marginBottom: 18, backgroundColor: BookColors.surface, borderRadius: 16, borderColor: BookColors.primaryLight, borderWidth: 1 },
  title: { fontFamily: BookTypography.serif, color: BookColors.onSurface, marginBottom: 8 },
  description: { color: BookColors.onSurfaceVariant, lineHeight: 21, marginBottom: 14 },
  input: { marginBottom: 12, backgroundColor: BookColors.surface },
  label: { color: BookColors.onSurface, marginBottom: 8 },
  categoryWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: { marginBottom: 4 },
  actions: { flexDirection: 'row', alignItems: 'center', marginTop: 14, gap: 8 },
  listHeader: { gap: 10, marginBottom: 12 },
  entry: { marginBottom: 9, backgroundColor: BookColors.surface, borderRadius: 12, borderColor: BookColors.primaryLight, borderWidth: 1 },
  entryTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  iconActions: { flexDirection: 'row', alignItems: 'center' },
  message: { color: BookColors.onSurface, lineHeight: 23, marginTop: 7 },
  disabled: { color: BookColors.onSurfaceVariant, fontSize: 12, marginTop: 5 },
  empty: { color: BookColors.onSurfaceVariant, padding: 12 },
});
