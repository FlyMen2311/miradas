// Runs in Maestro, on the machine that drives the emulator: reads the code from Mailpit (compose.yaml).
const mailbox = 'http://127.0.0.1:8035/api/v1';
const list = json(http.get(`${mailbox}/search?query=to:e2e@example.com`).body);
const mail = json(http.get(`${mailbox}/message/${list.messages[0].ID}`).body);
output.code = mail.Text.match(/\b\d{6}\b/)[0];
