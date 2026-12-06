const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const pino = require('pino');

test('Baileys 7.1 restores the existing multi-file auth format and exposes the socket API', async () => {
  const baileys = await import('@whiskeysockets/baileys');
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'billing-baileys-'));
  let sock;
  try {
    const { state, saveCreds } = await baileys.useMultiFileAuthState(folder);
    await saveCreds();
    await state.keys.set({ 'lid-mapping': { '628123456789': '123456789' } });
    const restored = await baileys.useMultiFileAuthState(folder);
    assert.deepEqual(restored.state.creds.noiseKey.public, state.creds.noiseKey.public);
    assert.equal((await restored.state.keys.get('lid-mapping', ['628123456789']))['628123456789'], '123456789');

    sock = baileys.default({
      auth: restored.state,
      autoConnect: false,
      browser: baileys.Browsers.ubuntu('Chrome'),
      logger: pino({ level: 'silent' })
    });
    assert.equal(typeof sock.sendMessage, 'function');
    assert.equal(typeof sock.ev.on, 'function');
    assert.equal(typeof sock.signalRepository.lidMapping.getLIDForPN, 'function');
    assert.equal(typeof sock.end, 'function');
    assert.equal(typeof sock.destroy, 'function');
  } finally {
    sock?.destroy();
    fs.rmSync(folder, { recursive: true, force: true });
  }
});

test('sending reports success only when Baileys returns a message ID and content', async () => {
  const { sendConfirmedMessage } = await import('../services/baileysSend.mjs');
  const content = { text: 'Pengingat tagihan' };
  const calls = [];
  const socket = {
    sendMessage: async (jid, message) => {
      calls.push([jid, message]);
      return { key: { id: 'MSG-1', fromMe: true, remoteJid: jid }, message: { conversation: message.text } };
    }
  };
  const stored = [];
  const result = await sendConfirmedMessage(socket, '628123@s.whatsapp.net', content,
    (key, message) => stored.push([key, message]));
  assert.equal(result.key.id, 'MSG-1');
  assert.deepEqual(calls, [['628123@s.whatsapp.net', content]]);
  assert.equal(stored.length, 1);

  socket.sendMessage = async () => undefined;
  await assert.rejects(sendConfirmedMessage(socket, '628123@s.whatsapp.net', content,
    () => stored.push('unexpected')), /tidak mengonfirmasi/);
  assert.equal(stored.length, 1);
});

test('Baileys 7 message keys use the alternate phone JID and never treat a LID as a phone number', async () => {
  const { normalizeKey, phoneFromMessageKey } = await import('../services/waMessageKey.mjs');
  const key = { remoteJid: '123456789012345@lid', remoteJidAlt: '628123456789@s.whatsapp.net' };
  assert.equal(normalizeKey(key).senderPn, '628123456789@s.whatsapp.net');
  assert.equal(phoneFromMessageKey(key), '628123456789');
  assert.equal(phoneFromMessageKey({ remoteJid: '628123456789:2@s.whatsapp.net' }), '628123456789');
  assert.equal(phoneFromMessageKey({ remoteJid: '123456789012345@lid' }), null);
  assert.equal(phoneFromMessageKey({ remoteJid: '123456789012345@lid' }, () => '08123456789'), '628123456789');
  assert.equal(phoneFromMessageKey({ remoteJid: '123456789012345@lid' }, () => 'ONT-1234567890'), null);
});
