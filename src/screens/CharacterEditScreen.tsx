import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
  Image,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  TextInput,
  Button,
  Card,
  Title,
  Paragraph,
  IconButton,
  ActivityIndicator,
  SegmentedButtons,
  Switch,
} from 'react-native-paper';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system';
import { CharacterStorageService } from '../services/characterStorage';
import { FileReferenceStorage } from '../services/fileReferenceStorage';
import { StorageService } from '../utils/storage';
import { CharacterCardService } from '../services/characterCard';
import { StoredCharacter } from '../types';

interface Props {
  navigation: any;
  route: {
    params: {
      characterId: string | null;
    };
  };
}

const cleanupGeneratedAvatar = async (uri?: string | null): Promise<void> => {
  const documentDirectory = FileSystem.documentDirectory;
  const prefix = documentDirectory ? documentDirectory + 'generated_avatar_' : '';
  if (!uri || !documentDirectory || !prefix || !uri.startsWith(prefix) || uri.slice(prefix.length).includes('/')) return;
  try { await FileReferenceStorage.deleteIfUnreferenced(uri, documentDirectory); } catch (error) {
    console.warn('Generated avatar temporary cleanup failed:', error);
  }
};

export const CharacterEditScreen: React.FC<Props> = ({ navigation, route }) => {
  const { characterId } = route.params;
  const isEditing = characterId !== null;

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [character, setCharacter] = useState<StoredCharacter | null>(null);
  
  // Form fields
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [personality, setPersonality] = useState('');
  const [scenario, setScenario] = useState('');
  const [firstMessage, setFirstMessage] = useState('');
  const [messageExample, setMessageExample] = useState('');
  const [creator, setCreator] = useState('');
  const [tags, setTags] = useState('');
  const [botGender, setBotGender] = useState<'female' | 'male'>('female');
  const [userAddressGender, setUserAddressGender] = useState<'masculine' | 'feminine' | 'neutral'>('neutral');
  const [conversationStyle, setConversationStyle] = useState<'shy' | 'bold'>('shy');
  const [adultContentEnabled, setAdultContentEnabled] = useState(false);
  const [avatarUri, setAvatarUri] = useState<string | null>(null);

  useEffect(() => {
    if (isEditing) {
      loadCharacter();
    }
  }, [characterId]);

  const loadCharacter = async () => {
    if (!characterId) return;
    
    try {
      setLoading(true);
      const char = await CharacterStorageService.getCharacterById(characterId);
      if (char) {
        setCharacter(char);
        setName(char.card.data.name);
        setDescription(char.card.data.description);
        setPersonality(char.card.data.personality);
        setScenario(char.card.data.scenario);
        setFirstMessage(char.card.data.first_mes);
        setMessageExample(char.card.data.mes_example);
        setCreator(char.card.data.creator || '');
        setTags(char.card.data.tags?.join(', ') || '');
        setBotGender(char.card.data.botGender || 'female');
        setUserAddressGender(char.card.data.userAddressGender || 'neutral');
        setConversationStyle(char.card.data.conversationStyle === 'bold' ? 'bold' : 'shy');
        setAdultContentEnabled(char.card.data.adultContentEnabled === true);
        setAvatarUri(char.avatar || null);
      } else {
        Alert.alert('Error', 'Character not found');
        navigation.goBack();
      }
    } catch (error) {
      console.error('Error loading character:', error);
      Alert.alert('Error', 'Failed to load character');
      navigation.goBack();
    } finally {
      setLoading(false);
    }
  };

  const pickAvatarFromGallery = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets?.[0]) {
        const previousUri = avatarUri;
        setAvatarUri(result.assets[0].uri);
        if (previousUri !== result.assets[0].uri) await cleanupGeneratedAvatar(previousUri);
      }
    } catch (error) {
      console.error('Error picking avatar:', error);
      Alert.alert('Error', 'Failed to pick avatar');
    }
  };

  const showImageSourceChoice = () => {
    void pickAvatarFromGallery();
  };

  const saveCharacter = async () => {
    // Validation
    if (!name.trim()) {
      Alert.alert('Validation Error', 'Character name is required');
      return;
    }
    if (!description.trim()) {
      Alert.alert('Validation Error', 'Character description is required');
      return;
    }
    if (!personality.trim()) {
      Alert.alert('Validation Error', 'Character personality is required');
      return;
    }
    if (!scenario.trim()) {
      Alert.alert('Validation Error', 'Character scenario is required');
      return;
    }
    if (!firstMessage.trim()) {
      Alert.alert('Validation Error', 'First message is required');
      return;
    }

    let newlySavedAvatarUri: string | undefined;
    try {
      setSaving(true);

      // Parse tags
      const tagArray = tags
        .split(',')
        .map(tag => tag.trim())
        .filter(tag => tag.length > 0);

      // Create character card
      const characterCard = CharacterCardService.createCharacterCard({
        name: name.trim(),
        description: description.trim(),
        personality: personality.trim(),
        scenario: scenario.trim(),
        first_mes: firstMessage.trim(),
        mes_example: messageExample.trim() || 'No example provided.',
        creator: creator.trim() || 'User',
        tags: tagArray,
        botGender,
        userAddressGender,
        conversationStyle,
        adultContentEnabled,
      });

      if (isEditing && characterId) {
        // Update existing character
        let finalAvatarUri: string | undefined = character?.avatar;
        
        if (avatarUri && avatarUri !== character?.avatar) {
          const savedAvatarUri = await CharacterStorageService.saveCharacterAvatar(characterId, avatarUri);
          if (!savedAvatarUri) {
            throw new Error('تعذر حفظ الصورة الجديدة؛ احتفظنا بالصورة والبيانات القديمة بدون تغيير.');
          }
          finalAvatarUri = savedAvatarUri;
          newlySavedAvatarUri = savedAvatarUri;
        }

        const updatedCharacter = await CharacterStorageService.updateCharacter(characterId, {
          name: name.trim(),
          card: characterCard,
          avatar: finalAvatarUri,
        });
        if (!updatedCharacter) throw new Error('Character update could not be saved.');

        await cleanupGeneratedAvatar(avatarUri);
        newlySavedAvatarUri = undefined;

        Alert.alert('Success', 'Character updated successfully!', [
          { text: 'OK', onPress: () => navigation.goBack() }
        ]);
      } else {
        // Create new character
        const newCharacter = await CharacterStorageService.saveCharacter({
          name: name.trim(),
          card: characterCard,
          avatar: undefined,
        });

        // Save avatar if provided
        if (avatarUri) {
          const savedAvatarPath = await CharacterStorageService.saveCharacterAvatar(newCharacter.id, avatarUri);
          if (!savedAvatarPath) throw new Error('تعذر حفظ صورة الشخصية الجديدة.');
          if (savedAvatarPath) {
            newlySavedAvatarUri = savedAvatarPath;
            const updatedCharacter = await CharacterStorageService.updateCharacter(newCharacter.id, {
              avatar: savedAvatarPath,
            });
            if (!updatedCharacter) throw new Error('Character avatar could not be saved.');
            newlySavedAvatarUri = undefined;
          }
        }

        await cleanupGeneratedAvatar(avatarUri);

        // Make the newly created character the active selection without touching
        // any existing character's independent chat history.
        const savedSettings = await StorageService.getSettings();
        if (savedSettings) {
          await StorageService.saveSettings({
            ...savedSettings,
            selectedCharacter: newCharacter.id,
          });
        }

        Alert.alert('Success', 'Character created successfully!', [
          { text: 'OK', onPress: () => navigation.goBack() }
        ]);
      }
    } catch (error) {
      if (newlySavedAvatarUri) {
        try { await CharacterStorageService.discardAvatarIfUnreferenced(newlySavedAvatarUri); } catch (cleanupError) {
          console.warn('New character avatar rollback failed:', cleanupError);
        }
      }
      console.error('Error saving character:', error);
      Alert.alert('Error', error instanceof Error ? error.message : 'Failed to save character');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <IconButton
            icon="arrow-left"
            size={24}
            onPress={() => navigation.goBack()}
          />
          <Title style={styles.headerTitle}>Loading...</Title>
          <View style={styles.headerPlaceholder} />
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" />
          <Paragraph style={styles.loadingText}>Loading character...</Paragraph>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <IconButton
          icon="arrow-left"
          size={24}
          onPress={() => navigation.goBack()}
        />
        <Title style={styles.headerTitle}>
          {isEditing ? 'Edit Character' : 'New Character'}
        </Title>
        <View style={styles.headerPlaceholder} />
      </View>

      <KeyboardAvoidingView 
        style={styles.flex} 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <Card style={styles.card}>
            <Card.Content>
              <Title>Character Details</Title>
              
              {/* Avatar */}
              <View style={styles.avatarSection}>
                <TouchableOpacity 
                  onPress={showImageSourceChoice} 
                  style={styles.avatarContainer}
                >
                  {avatarUri ? (
                    <Image source={{ uri: avatarUri }} style={styles.avatar} />
                  ) : (
                    <View style={styles.avatarPlaceholder}>
                      <>
                        <IconButton icon="camera" size={32} />
                        <Paragraph style={styles.avatarText}>Tap to add avatar</Paragraph>
                      </>
                    </View>
                  )}
                </TouchableOpacity>
                {avatarUri && (
                  <TouchableOpacity 
                    onPress={showImageSourceChoice}
                    style={styles.changeAvatarButton}
                  >
                    <Paragraph style={styles.changeAvatarText}>Change Avatar</Paragraph>
                  </TouchableOpacity>
                )}
              </View>

              <TextInput
                label="Name *"
                value={name}
                onChangeText={setName}
                mode="outlined"
                style={styles.input}
                placeholder="Character name"
              />

              <TextInput
                label="Description *"
                value={description}
                onChangeText={setDescription}
                mode="outlined"
                multiline
                numberOfLines={3}
                style={styles.input}
                placeholder="Describe the character's appearance, background, etc."
              />

              <TextInput
                label="Personality *"
                value={personality}
                onChangeText={setPersonality}
                mode="outlined"
                multiline
                numberOfLines={3}
                style={styles.input}
                placeholder="Describe the character's personality traits"
              />

              <Title style={{ marginTop: 4, marginBottom: 8 }}>طبيعة الشخصية</Title>
              <Paragraph style={{ marginBottom: 8 }}>
                اختاري أسلوب الشخصية في التفاعل؛ ويمكن تغيير الاختيار لاحقًا لكل شخصية بشكل مستقل.
              </Paragraph>
              <SegmentedButtons
                value={conversationStyle}
                onValueChange={value => setConversationStyle(value as 'shy' | 'bold')}
                buttons={[
                  { value: 'shy', label: 'خجولة' },
                  { value: 'bold', label: 'جريئة' },
                ]}
                style={{ marginBottom: 8 }}
              />
              <Paragraph style={{ marginBottom: 16 }}>
                الخجولة: رقيقة ومتدرجة في التعبير. الجريئة: واثقة ومرحة وأكثر مبادرة في الحوار.
                الاختيار يحدد تفضيل الشخصية، ولا يفعّل صورًا صريحة تلقائيًا.
              </Paragraph>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <View style={{ flex: 1, marginRight: 12 }}>
                  <Title style={{ fontSize: 16 }}>محتوى محادثات البالغين</Title>
                  <Paragraph>فعّل الاختيار فقط بعد التأكد أن الشخصية خيالية وبالغة 18 سنة أو أكثر. يظل المحتوى الحميمي معتمدًا على الرضا والحدود الواضحة.</Paragraph>
                </View>
                <Switch
                  value={adultContentEnabled}
                  onValueChange={enabled => {
                    if (!enabled) {
                      setAdultContentEnabled(false);
                      return;
                    }
                    Alert.alert(
                      'تأكيد أن الشخصية بالغة',
                      'هل تؤكد أن هذه الشخصية خيالية وبالغة 18 سنة أو أكثر، وأن أي تفاعل حميمي سيكون بين بالغين وبالتراضي؟',
                      [
                        { text: 'إلغاء', style: 'cancel' },
                        { text: 'أؤكد', onPress: () => setAdultContentEnabled(true) },
                      ]
                    );
                  }}
                />
              </View>

              <Title style={{ marginTop: 4, marginBottom: 8 }}>طريقة الكلام والمخاطبة</Title>
              <Paragraph style={{ marginBottom: 8 }}>جنس الشخصية في كلامها عن نفسها</Paragraph>
              <SegmentedButtons
                value={botGender}
                onValueChange={value => setBotGender(value as 'female' | 'male')}
                buttons={[
                  { value: 'female', label: 'أنثى' },
                  { value: 'male', label: 'ذكر' },
                ]}
                style={{ marginBottom: 14 }}
              />
              <Paragraph style={{ marginBottom: 8 }}>صيغة مخاطبة المستخدم</Paragraph>
              <SegmentedButtons
                value={userAddressGender}
                onValueChange={value => setUserAddressGender(value as 'masculine' | 'feminine' | 'neutral')}
                buttons={[
                  { value: 'masculine', label: 'مذكر' },
                  { value: 'feminine', label: 'مؤنث' },
                  { value: 'neutral', label: 'محايد' },
                ]}
                style={{ marginBottom: 16 }}
              />

              <TextInput
                label="Scenario *"
                value={scenario}
                onChangeText={setScenario}
                mode="outlined"
                multiline
                numberOfLines={3}
                style={styles.input}
                placeholder="Describe the setting and scenario"
              />

              <TextInput
                label="First Message *"
                value={firstMessage}
                onChangeText={setFirstMessage}
                mode="outlined"
                multiline
                numberOfLines={4}
                style={styles.input}
                placeholder="The character's opening message"
              />

              <TextInput
                label="Message Example"
                value={messageExample}
                onChangeText={setMessageExample}
                mode="outlined"
                multiline
                numberOfLines={4}
                style={styles.input}
                placeholder="Example dialogue to show the character's speaking style"
              />

              <TextInput
                label="Creator"
                value={creator}
                onChangeText={setCreator}
                mode="outlined"
                style={styles.input}
                placeholder="Your name or username"
              />

              <TextInput
                label="Tags"
                value={tags}
                onChangeText={setTags}
                mode="outlined"
                style={styles.input}
                placeholder="fantasy, adventure, romance (comma separated)"
              />

              <Button
                mode="contained"
                onPress={saveCharacter}
                disabled={saving}
                loading={saving}
                style={styles.saveButton}
              >
                {isEditing ? 'Update Character' : 'Create Character'}
              </Button>
            </Card.Content>
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>

    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 8,
    backgroundColor: '#fff',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  headerTitle: {
    fontSize: 20,
  },
  headerPlaceholder: {
    width: 48,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 16,
    color: '#666',
  },
  scrollContent: {
    padding: 16,
  },
  card: {
    marginBottom: 16,
  },
  avatarSection: {
    alignItems: 'center',
    marginBottom: 16,
  },
  avatarContainer: {
    alignItems: 'center',
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
  },
  avatarPlaceholder: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#e0e0e0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
  },
  changeAvatarButton: {
    marginTop: 8,
    paddingVertical: 4,
    paddingHorizontal: 12,
    backgroundColor: '#f0f0f0',
    borderRadius: 4,
  },
  changeAvatarText: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
  },
  input: {
    marginBottom: 16,
  },
  saveButton: {
    marginTop: 16,
  },
  promptDialog: {
    backgroundColor: '#fff',
    borderRadius: 12,
    margin: 20,
  },
  dialogTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#333',
  },
  dialogDescription: {
    fontSize: 14,
    color: '#666',
    marginBottom: 16,
    lineHeight: 20,
  },
  promptInput: {
    marginBottom: 8,
  },
  dialogActions: {
    paddingHorizontal: 24,
    paddingVertical: 16,
  },
  dialogButton: {
    marginHorizontal: 4,
  },
});