import React, { useState } from 'react';
import { Alert, Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, HelperText, IconButton, Paragraph, TextInput, Title } from 'react-native-paper';
import * as ImagePicker from 'expo-image-picker';
import { BookStorageService } from '../services/bookStorage';
import { BookColors, BookTypography } from '../styles/theme';

interface Props {
  navigation: any;
}

export const StoryCreateScreen: React.FC<Props> = ({ navigation }) => {
  const [intention, setIntention] = useState('');
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const pickImage = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (permission.status !== 'granted') {
        Alert.alert('مطلوب إذن', 'اسمح للتطبيق بالوصول إلى الصور لاختيار صورة بداية القصة.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [3, 4],
        quality: 0.85,
      });
      if (!result.canceled && result.assets?.[0]?.uri) setImageUri(result.assets[0].uri);
    } catch (error) {
      console.error('Story seed image selection failed:', error);
      Alert.alert('تعذر اختيار الصورة', 'حاول اختيار الصورة مرة تانية.');
    }
  };

  const createStory = async () => {
    const trimmed = intention.trim();
    if (!trimmed || !imageUri || saving) return;
    try {
      setSaving(true);
      const story = await BookStorageService.createStory(trimmed, imageUri);
      navigation.replace('StoryPreparation', { bookId: story.id });
    } catch (error) {
      console.error('Story creation failed:', error);
      Alert.alert('تعذر حفظ القصة', error instanceof Error ? error.message : 'حصلت مشكلة أثناء حفظ صورة وفكرة القصة.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <IconButton icon="arrow-left" onPress={() => navigation.goBack()} disabled={saving} />
        <Title style={styles.headerTitle}>إنشاء قصة جديدة</Title>
        <View style={styles.headerSpacer} />
      </View>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Card style={styles.card}>
            <Card.Content>
              <Title style={styles.sectionTitle}>صورة بداية الحكاية</Title>
              <Paragraph style={styles.hint}>
                اختار صورة من جهازك تلهم اتجاه القصة. دي صورة مرجعية محلية تختارها بنفسك، وليست صورة يتم جلبها من الإنترنت.
              </Paragraph>
              <TouchableOpacity onPress={pickImage} style={styles.imagePicker} disabled={saving}>
                {imageUri ? (
                  <Image source={{ uri: imageUri }} style={styles.preview} resizeMode="cover" />
                ) : (
                  <View style={styles.placeholder}>
                    <IconButton icon="image-plus" size={38} iconColor={BookColors.secondary} />
                    <Paragraph style={styles.hint}>اضغط لاختيار صورة بداية القصة</Paragraph>
                  </View>
                )}
              </TouchableOpacity>
              {imageUri ? <Button mode="text" onPress={pickImage} disabled={saving} icon="image-edit">تغيير الصورة</Button> : null}
              <TextInput
                label="فكرة القصة في جملة قصيرة"
                value={intention}
                onChangeText={setIntention}
                mode="outlined"
                multiline
                numberOfLines={3}
                maxLength={240}
                style={styles.intention}
                placeholder="مثلاً: حكاية فيها شوق ولقاء غير متوقع"
                disabled={saving}
              />
              <HelperText type="info">اكتب الاتجاه أو الجو العام فقط؛ مش مطلوب منك تكتب الأحداث أو الحوار.</HelperText>
            </Card.Content>
          </Card>
          <View style={styles.actions}>
            <Button mode="contained" onPress={createStory} loading={saving}
              disabled={saving || !imageUri || !intention.trim()}>
              حفظ وبدء تجهيز القصة
            </Button>
            <Button mode="outlined" onPress={() => navigation.goBack()} disabled={saving}>إلغاء</Button>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: BookColors.background },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 4, backgroundColor: BookColors.surface, borderBottomWidth: 1, borderBottomColor: BookColors.primaryLight },
  headerTitle: { flex: 1, textAlign: 'center', color: BookColors.onSurface, fontFamily: BookTypography.serif, fontSize: 18 },
  headerSpacer: { width: 48 },
  content: { padding: 16 },
  card: { marginBottom: 16, backgroundColor: BookColors.surface, borderRadius: 12, borderWidth: 1, borderColor: BookColors.primaryLight },
  sectionTitle: { color: BookColors.onSurface, marginBottom: 8, fontSize: 18 },
  hint: { color: BookColors.onSurfaceVariant, lineHeight: 22, marginBottom: 12, textAlign: 'right' },
  imagePicker: { width: '100%', minHeight: 190, borderRadius: 12, borderWidth: 1, borderStyle: 'dashed', borderColor: BookColors.primaryLight, backgroundColor: BookColors.surfaceVariant, overflow: 'hidden', marginBottom: 16 },
  preview: { width: '100%', height: 220 },
  placeholder: { minHeight: 190, justifyContent: 'center', alignItems: 'center', padding: 16 },
  intention: { marginTop: 12, textAlign: 'right', writingDirection: 'rtl' },
  actions: { gap: 12, marginBottom: 32 },
});
