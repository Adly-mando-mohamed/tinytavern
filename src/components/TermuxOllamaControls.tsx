import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Platform, View } from 'react-native';
import { ActivityIndicator, Button, Card, Paragraph, Title } from 'react-native-paper';
import { OllamaService } from '../services/ollama';
import { TermuxOllamaService, TermuxOllamaStatus } from '../services/termuxOllama';

interface Props {
  host: string;
  port?: number;
  onModelsRefresh: () => Promise<void>;
  disabled?: boolean;
}

const isLocalHost = (host: string) => {
  const normalized = host.trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0];
  return normalized === 'localhost' || normalized.startsWith('127.0.0.1') || normalized === '::1' || normalized.startsWith('[::1]');
};

export const TermuxOllamaControls: React.FC<Props> = ({ host, port, onModelsRefresh, disabled = false }) => {
  const [status, setStatus] = useState<TermuxOllamaStatus | null>(null);
  const [serverRunning, setServerRunning] = useState(false);
  const [busy, setBusy] = useState(false);

  const refreshStatus = useCallback(async () => {
    if (disabled) return;
    try {
      const [termuxStatus, connected] = await Promise.all([
        TermuxOllamaService.getStatus(),
        new OllamaService(host, port).testConnection(),
      ]);
      setStatus(termuxStatus);
      setServerRunning(connected);
    } catch (error) {
      setStatus({ installed: false, permissionGranted: false });
      setServerRunning(false);
    }
  }, [host, port, disabled]);

  useEffect(() => {
    if (!disabled && Platform.OS === 'android' && isLocalHost(host) && (!port || port === 11434)) {
      refreshStatus();
    }
  }, [host, port, refreshStatus, disabled]);

  if (disabled) {
    return (
      <Card style={{ marginTop: 12, marginBottom: 8 }}>
        <Card.Content>
          <Title>Ollama on this phone</Title>
          <Paragraph>Ollama controls are paused in this Frog version. No server status checks, model requests, or Termux start/stop commands will be sent. Your Termux installation and models are left untouched.</Paragraph>
        </Card.Content>
      </Card>
    );
  }

  if (!TermuxOllamaService.isSupported || !isLocalHost(host) || (port && port !== 11434)) {
    return null;
  }

  const waitForServer = async (expectedRunning: boolean, timeoutMs: number) => {
    const startedAt = Date.now();
    while (Date.now() - startedAt < timeoutMs) {
      const connected = await new OllamaService(host, port).testConnection();
      setServerRunning(connected);
      if (connected === expectedRunning) return true;
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    return false;
  };

  const startServer = async () => {
    if (disabled) return;
    setBusy(true);
    try {
      const termuxStatus = await TermuxOllamaService.getStatus();
      setStatus(termuxStatus);
      if (!termuxStatus.installed) {
        Alert.alert('Termux not found', 'Install and open Termux on this phone first.');
        return;
      }
      if (!termuxStatus.permissionGranted) {
        Alert.alert(
          'Permission required',
          'Open App info for TinyTavern, then Permissions → Additional permissions → Run commands in Termux environment. Also enable allow-external-apps=true in Termux settings.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open app permissions', onPress: () => TermuxOllamaService.openPermissionSettings() },
          ]
        );
        return;
      }
      if (serverRunning) {
        await onModelsRefresh();
        return;
      }
      await TermuxOllamaService.startOllama();
      const ready = await waitForServer(true, 25000);
      if (!ready) {
        Alert.alert(
          'Ollama did not start',
          'Check that Ollama is installed in Termux and that allow-external-apps=true is set in ~/.termux/termux.properties.'
        );
        return;
      }
      await onModelsRefresh();
      await new OllamaService(host, port).getModels();
      Alert.alert('Ollama ready', 'The local server is running and its models have been loaded.');
    } catch (error) {
      Alert.alert('Termux error', error instanceof Error ? error.message : 'Could not start Ollama.');
    } finally {
      setBusy(false);
      refreshStatus();
    }
  };

  const stopServer = async () => {
    if (disabled) return;
    setBusy(true);
    try {
      const termuxStatus = await TermuxOllamaService.getStatus();
      setStatus(termuxStatus);
      if (!termuxStatus.installed || !termuxStatus.permissionGranted) {
        Alert.alert('Termux setup required', 'Termux and its Run commands permission must be available to stop a server started by TinyTavern.');
        return;
      }
      await TermuxOllamaService.stopOllama();
      const stopped = await waitForServer(false, 8000);
      if (stopped) {
        Alert.alert('Ollama stopped', 'The Ollama server started by TinyTavern has been stopped. Your models were not deleted.');
      } else {
        Alert.alert('Ollama is still running', 'This server was not started by TinyTavern, so it was left untouched.');
      }
    } catch (error) {
      Alert.alert('Termux error', error instanceof Error ? error.message : 'Could not stop Ollama.');
    } finally {
      setBusy(false);
      refreshStatus();
    }
  };

  return (
    <Card style={{ marginTop: 12, marginBottom: 8 }}>
      <Card.Content>
        <Title>Ollama on this phone</Title>
        <Paragraph>
          Start or stop the Ollama already installed in Termux. Models stay in Termux and are never removed.
        </Paragraph>
        <Paragraph selectable>
          {String.raw`One-time Termux setup: mkdir -p ~/.termux && touch ~/.termux/termux.properties && if grep -q '^allow-external-apps=' ~/.termux/termux.properties; then sed -i 's/^allow-external-apps=.*/allow-external-apps=true/' ~/.termux/termux.properties; else echo 'allow-external-apps=true' >> ~/.termux/termux.properties; fi && termux-reload-settings`}
        </Paragraph>
        <Paragraph>
          Termux: {status?.installed ? 'Installed' : 'Not detected'} · Permission: {status?.permissionGranted ? 'Granted' : 'Not granted'} · Server: {serverRunning ? 'Running' : 'Not detected'}
        </Paragraph>
        {busy ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8 }}>
            <ActivityIndicator />
            <Paragraph style={{ marginLeft: 8 }}>Working…</Paragraph>
          </View>
        ) : (
          <View style={{ gap: 8, marginTop: 8 }}>
            <Button mode="contained" onPress={startServer}>Start Ollama and load models</Button>
            <Button mode="outlined" onPress={stopServer} disabled={!serverRunning}>Stop Ollama</Button>
            {status?.installed && <Button mode="text" onPress={() => TermuxOllamaService.openTermux()}>Open Termux setup</Button>}
            {!status?.permissionGranted && <Button mode="text" onPress={() => TermuxOllamaService.openPermissionSettings()}>Grant Android permission</Button>}
            <Button mode="text" onPress={refreshStatus}>Refresh status</Button>
          </View>
        )}
      </Card.Content>
    </Card>
  );
};
