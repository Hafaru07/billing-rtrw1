export async function sendConfirmedMessage(sock, jid, content, onSent) {
  const result = await sock.sendMessage(jid, content);
  if (!result?.key?.id || !result.message) throw new Error('Baileys tidak mengonfirmasi pesan');
  onSent?.(result.key, result.message);
  return result;
}
