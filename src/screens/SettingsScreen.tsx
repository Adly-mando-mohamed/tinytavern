import React, { useEffect, useState } from 'react';
import { View, StyleSheet, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card, IconButton, Paragraph, Switch, Title } from 'react-native-paper';
import { StorageService } from '../utils/storage';
import { BookColors, BookTypography } from '../styles/theme';

interface Props {
  navigation: any;
}

export const SettingsScreen: React.FC<Props> = ({ navigation }) => {
  const [onlineSearchEnabled, setOnlineSearchEnabled] = useState(false);
  const [characterMediaSearchEnabled, setCharacterMediaSearchEnabled] = useState(false);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    StorageService.getSettings()
      .then(settings => {
        if (active) {
          setOnlineSearchEnabled(settings?.onlineSearchEnabled === true);
          setCharacterMediaSearchEnabled(settings?.characterMediaSearchEnabled === true);
        }
      })
      .catch(() => {
        if (active) Alert.alert('تعذر تحميل الإعدادات', 'البحث عبر الإنترنت يظل متوقفًا لحين قراءة الإعدادات.');
      })
      .finally(() => {
        if (active) setSettingsLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const changeOnlineSearch = async (enabled: boolean) => {
    if (!settingsLoaded || saving) return;
    setSaving(true);
    try {
      await StorageService.updateSettings({ onlineSearchEnabled: enabled });
      setOnlineSearchEnabled(enabled);
    } catch (error) {
      Alert.alert('تعذر حفظ الإعداد', 'لم يتغير إعداد البحث. حاول مرة تانية.');
    } finally {
      setSaving(false);
    }
  };

  const changeCharacterMediaSearch = async (enabled: boolean) => {
    if (!settingsLoaded || saving) return;
    setSaving(true);
    try {
      await StorageService.updateSettings({ characterMediaSearchEnabled: enabled });
      setCharacterMediaSearchEnabled(enabled);
    } catch (error) {
      Alert.alert('تعذر حفظ الإعداد', 'لم يتغير إعداد الصور. حاول مرة تانية.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <IconButton icon="arrow-left" size={24} onPress={() => navigation.navigate('Home')} />
        <Title style={styles.headerTitle}>Settings</Title>
        <View style={styles.headerPlaceholder} />
      </View>
      <Card style={styles.card}>
        <Card.Content>
          <Title>Frog's local conversation system</Title>
          <Paragraph>
            Frog uses its built-in character memories, reply library, learning review, and story tools.
            The app keeps its conversation content and character knowledge on this device.
          </Paragraph>
        </Card.Content>
      </Card>
      <Card style={styles.card}>
        <Card.Content>
          <View style={styles.searchSettingRow}>
            <View style={styles.searchSettingText}>
              <Title style={styles.settingTitle}>البحث عن المعلومات العامة على الإنترنت</Title>
              <Paragraph>
                عند تفعيله، يمكن لـFrog البحث عن معلومة عامة لا تملكها محليًا. لن يُرسل سجل المحادثة أو بطاقة الشخصية.
              </Paragraph>
            </View>
            <Switch
              value={onlineSearchEnabled}
              onValueChange={changeOnlineSearch}
              disabled={!settingsLoaded || saving}
            />
          </View>
          <Paragraph style={styles.privacyNote}>
            البحث متوقف افتراضيًا. تفعيل هذا الاختيار يحفظ موافقتك محليًا، ولا يبدأ البحث من شاشة الإعدادات.
          </Paragraph>
          {!settingsLoaded && <Paragraph>جاري تحميل الإعداد...</Paragraph>}
          {saving && <Paragraph>جاري حفظ الإعداد...</Paragraph>}
        </Card.Content>
      </Card>
      <Card style={styles.card}>
        <Card.Content>
          <View style={styles.searchSettingRow}>
            <View style={styles.searchSettingText}>
              <Title style={styles.settingTitle}>البحث عن صور وتعبيرات الشخصية</Title>
              <Paragraph>
                عند تفعيله، يمكن لـFrog البحث عن صورة أو GIF مناسب لسياق الرد. يُرسل وصف بصري عام فقط، وليس نص المحادثة أو اسم الشخصية.
              </Paragraph>
            </View>
            <Switch
              value={characterMediaSearchEnabled}
              onValueChange={changeCharacterMediaSearch}
              disabled={!settingsLoaded || saving}
            />
          </View>
          <Paragraph style={styles.privacyNote}>
            متوقف افتراضيًا ومستقل عن البحث عن المعلومات العامة. الصور المعروضة مؤقتة ولا تُضاف إلى المحادثة المحفوظة أو المعرض.
          </Paragraph>
        </Card.Content>
      </Card>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: BookColors.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8 },
  headerTitle: { flex: 1, textAlign: 'center', fontFamily: BookTypography.serif },
  headerPlaceholder: { width: 48 },
  card: { margin: 16, backgroundColor: BookColors.surface },
  searchSettingRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  searchSettingText: { flex: 1 },
  settingTitle: { fontSize: 17 },
  privacyNote: { marginTop: 12, color: BookColors.onSurfaceVariant },
});
