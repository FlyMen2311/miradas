// app.json holds the configuration; this file adds what depends on who builds it.
const withE2eBuild = require('./plugins/with-e2e-build');

module.exports = ({ config }) => {
  // The file of the Firebase project, kept out of the repository. Without it the app works and gets no notices.
  const services = process.env.GOOGLE_SERVICES_FILE;
  const full = services
    ? { ...config, android: { ...config.android, googleServicesFile: services } }
    : config;
  return process.env.MIRADAS_E2E === '1' ? withE2eBuild(full) : full;
};
