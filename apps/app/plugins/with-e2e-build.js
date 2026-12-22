// Only for the end-to-end build of the CI (MIRADAS_E2E=1). Store builds never set it, so they keep Android's defaults.
const { withAndroidManifest } = require('expo/config-plugins');

module.exports = function withE2eBuild(config) {
  return withAndroidManifest(config, (manifest) => {
    const application = manifest.modResults.manifest.application?.[0];
    if (application) {
      // Lets the release APK call the local API over plain HTTP (http://10.0.2.2:3100 from the emulator).
      application.$['android:usesCleartextTraffic'] = 'true';
      // Android samples about 1% of launches with GWP-ASan, whose backtrace recorder crashes on Hermes' own stacks on
      // x86_64, the emulator's processor: https://github.com/meta/hermes/issues/2225. Remove when that is fixed.
      application.$['android:gwpAsanMode'] = 'never';
    }
    return manifest;
  });
};
