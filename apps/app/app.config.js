// app.json holds the configuration; this file only adds what the CI's end-to-end build needs.
const withE2eCleartext = require('./plugins/with-e2e-cleartext');

module.exports = ({ config }) =>
  process.env.MIRADAS_E2E === '1' ? withE2eCleartext(config) : config;
