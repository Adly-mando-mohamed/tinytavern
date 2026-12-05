import React from 'react';
import { View, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card, IconButton, Paragraph, Title } from 'react-native-paper';
import { BookColors, BookTypography } from '../styles/theme';

interface Props {
  navigation: any;
}

export const SettingsScreen: React.FC<Props> = ({ navigation }) => (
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
          External model providers, API connections, and model controls are not part of this app.
        </Paragraph>
      </Card.Content>
    </Card>
  </SafeAreaView>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: BookColors.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8 },
  headerTitle: { flex: 1, textAlign: 'center', fontFamily: BookTypography.serif },
  headerPlaceholder: { width: 48 },
  card: { margin: 16, backgroundColor: BookColors.surface },
});
