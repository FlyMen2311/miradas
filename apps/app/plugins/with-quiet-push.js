// Nothing is said to Google until the person allows notices (spec 008, research D2): by default its library would register
// the phone as the app opens.
const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

module.exports = function withQuietPush(config) {
  return withAndroidManifest(config, (manifest) => {
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(manifest.modResults);
    AndroidConfig.Manifest.addMetaDataItemToMainApplication(
      application,
      'firebase_messaging_auto_init_enabled',
      'false',
    );
    return manifest;
  });
};
