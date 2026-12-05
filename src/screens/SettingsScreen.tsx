import React, { useEffect, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, IconButton, Paragraph, Switch, TextInput, Title } from 'react-native-paper';
import { StorageService } from '../utils/storage';
import { AppSettings } from '../types';
import { BookColors, BookTypography } from '../styles/theme';

interface Props {
  navigation: any;
}

export const SettingsScreen: React.FC<Props> = ({ navigation }) => {
  const [baseUrl, setBaseUrl] = useState('');
  const [onlineSearchEnabled, setOnlineSearchEnabled] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    StorageService.getSettings()
      .then(settings => {
        if (active) {
          setBaseUrl(settings?.providerSettings?.characterCardsBrowser?.baseUrl || '');
          setOnlineSearchEnabled(settings?.onlineConversationSearch?.enabled === true);
        }
      })
      .catch(error => console.error('Error loading settings:', error))
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const saveSettings = async () => {
    const trimmedUrl = baseUrl.trim();
    if (trimmedUrl) {
      try {
        const parsed = new URL(trimmedUrl);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') throw new Error('Unsupported protocol');
      } catch {
        Alert.alert('Invalid URL', 'Enter a valid Character Cards Library URL using HTTP or HTTPS.');
        return;
      }
    }

    try {
      const existing = await StorageService.getSettings();
      const providerSettings = { ...(existing?.providerSettings || {}) };
      if (trimmedUrl) {
        providerSettings.characterCardsBrowser = { baseUrl: trimmedUrl };
      } else {
        delete providerSettings.characterCardsBrowser;
      }
      const nextSettings = {
        ...(existing || {}),
        providerSettings,
        onlineConversationSearch: { enabled: onlineSearchEnabled },
      } as AppSettings;
      await StorageService.saveSettings(nextSettings);
      Alert.alert('Saved', 'Settings were saved.');
    } catch (error) {
      Alert.alert('Save failed', error instanceof Error ? error.message : 'Could not save settings.');
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <IconButton icon="arrow-left" size={24} onPress={() => navigation.goBack()} />
        <Title style={styles.headerTitle}>Settings</Title>
        <View style={styles.headerPlaceholder} />
      </View>
      <Card style={styles.card}>
        <Card.Content>
          <Title>Character Cards Library</Title>
          <Paragraph style={styles.description}>
            Optional server used only when browsing character cards. Leave empty to keep the online library disconnected.
          </Paragraph>
          <TextInput
            label="Library Base URL"
            value={baseUrl}
            onChangeText={setBaseUrl}
            mode="outlined"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            style={styles.input}
            placeholder="https://your-character-library.example"
            disabled={loading}
          />
        </Card.Content>
      </Card>
      <Card style={styles.card}>
        <Card.Content>
          <Title>Online conversation search</Title>
          <Paragraph style={styles.description}>
            Optional future feature. When enabled, Frog may prepare a search query for your review. Queries are not sent anywhere yet; external browsing is not implemented.
          </Paragraph>
          <View style={styles.switchRow}>
            <Paragraph style={styles.switchLabel}>Allow online search preparation</Paragraph>
            <Switch value={onlineSearchEnabled} onValueChange={setOnlineSearchEnabled} disabled={loading} />
          </View>
          <Paragraph style={styles.privacyNote}>
            This setting is off by default. Each query will need a separate preview and approval. Never include names, contact details, exact locations, or private conversation text.
          </Paragraph>
        </Card.Content>
      </Card>
      <View style={styles.saveAllContainer}>
        <Button mode="contained" onPress={saveSettings} disabled={loading} style={styles.saveButton}>
          Save Settings
        </Button>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: BookColors.surface },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 8,
    backgroundColor: BookColors.surface,
    elevation: 4,
    borderBottomWidth: 1,
    borderBottomColor: BookColors.primaryLight,
  },
  headerTitle: {
    fontSize: 20,
    fontFamily: BookTypography.serif,
    fontWeight: '700',
    color: BookColors.onSurface,
  },
  headerPlaceholder: { width: 48 },
  card: {
    margin: 16,
    backgroundColor: BookColors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: BookColors.primaryLight,
    elevation: 3,
  },
  description: {
    marginTop: 8,
    marginBottom: 16,
    fontFamily: BookTypography.serif,
    color: BookColors.onSurfaceVariant,
    lineHeight: 22,
  },
  input: { marginBottom: 16 },
  saveButton: { marginTop: 8 },
  saveAllContainer: { marginHorizontal: 16, marginBottom: 16 },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  switchLabel: { flex: 1, color: BookColors.onSurface, fontFamily: BookTypography.serif },
  privacyNote: { marginTop: 8, color: BookColors.onSurfaceVariant, fontSize: 12, lineHeight: 18 },
});
