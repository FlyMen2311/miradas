// Only for the end-to-end build of the CI (MIRADAS_E2E=1): lets the release APK call the local API over plain HTTP
// (http://10.0.2.2:3100 from the emulator). Store builds never set it, so they keep Android's HTTPS-only default.
const { withAndroidManifest } = require('expo/config-plugins');

module.exports = function withE2eCleartext(config) {
  return withAndroidManifest(config, (manifest) => {
    const application = manifest.modResults.manifest.application?.[0];
    if (application) application.$['android:usesCleartextTraffic'] = 'true';
    return manifest;
  });
};
