const fs = require('fs');
const path = require('path');
const { withAndroidManifest, withDangerousMod } = require('@expo/config-plugins');

const NETWORK_SECURITY_CONFIG = `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <base-config cleartextTrafficPermitted="false">
    <trust-anchors>
      <certificates src="system" />
    </trust-anchors>
  </base-config>
  <domain-config cleartextTrafficPermitted="true">
    <domain includeSubdomains="false">127.0.0.1</domain>
    <domain includeSubdomains="false">localhost</domain>
  </domain-config>
</network-security-config>
`;

module.exports = function withLocalhostNetworkSecurity(config) {
  config = withAndroidManifest(config, (mod) => {
    const manifest = mod.modResults.manifest;
    manifest['uses-permission'] = manifest['uses-permission'] || [];
    if (!manifest['uses-permission'].some((item) => item.$?.['android:name'] === 'com.termux.permission.RUN_COMMAND')) {
      manifest['uses-permission'].push({ $: { 'android:name': 'com.termux.permission.RUN_COMMAND' } });
    }
    manifest.queries = manifest.queries || [];
    const hasTermuxQuery = manifest.queries.some((query) =>
      query.package?.some((item) => item.$?.['android:name'] === 'com.termux')
    );
    if (!hasTermuxQuery) {
      manifest.queries.push({ package: [{ $: { 'android:name': 'com.termux' } }] });
    }
    const application = manifest.application?.[0];
    if (!application) throw new Error('TinyTavern Android manifest has no application element.');
    application.$ = application.$ || {};
    application.$['android:networkSecurityConfig'] = '@xml/network_security_config';
    return mod;
  });

  config = withDangerousMod(config, ['android', async (mod) => {
    const resourceDirectory = path.join(mod.modRequest.projectRoot, 'android', 'app', 'src', 'main', 'res', 'xml');
    fs.mkdirSync(resourceDirectory, { recursive: true });
    fs.writeFileSync(path.join(resourceDirectory, 'network_security_config.xml'), NETWORK_SECURITY_CONFIG, 'utf8');
    return mod;
  }]);

  return config;
};
