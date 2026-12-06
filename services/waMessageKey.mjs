export function normalizeKey(key) {
  if (!key) return {};
  if (typeof key === 'string') return { remoteJid: key, senderPn: null, senderLid: null };
  const alt = [key.remoteJidAlt, key.participantAlt].find((value) => typeof value === 'string') || null;
  return {
    remoteJid: typeof key.remoteJid === 'string' ? key.remoteJid : null,
    senderPn: typeof key.senderPn === 'string' && key.senderPn.endsWith('@s.whatsapp.net')
      ? key.senderPn : alt?.endsWith('@s.whatsapp.net') ? alt : null,
    senderLid: typeof key.senderLid === 'string' && key.senderLid.endsWith('@lid')
      ? key.senderLid : alt?.endsWith('@lid') ? alt : null
  };
}

function phoneDigits(raw) {
  const value = String(raw || '').trim();
  if (!/^\+?[\d\s().-]+$/.test(value)) return null;
  let digits = value.replace(/\D/g, '');
  if (digits.startsWith('0')) digits = '62' + digits.slice(1);
  else if (digits.startsWith('8')) digits = '62' + digits;
  return digits.length >= 10 && digits.length <= 15 ? digits : null;
}

export function phoneFromMessageKey(key, resolveLid = () => null) {
  const { remoteJid, senderPn, senderLid } = normalizeKey(key);
  const pnJid = senderPn || (remoteJid?.endsWith('@s.whatsapp.net') ? remoteJid : null);
  if (pnJid) return phoneDigits(pnJid.split('@')[0].split(':')[0]);
  const lidJid = remoteJid?.endsWith('@lid') ? remoteJid : senderLid;
  return lidJid ? phoneDigits(resolveLid(lidJid)) : null;
}
