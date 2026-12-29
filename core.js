export const DECIMALS = { wei: 0, gwei: 9, ether: 18 };
const MAX = (1n << 256n) - 1n;

/** Read a plain decimal string as a whole number of the smallest unit. */
export function parseUnits(text, decimals) {
  let s = String(text).trim();
  if (!s) throw new Error('Enter an amount.');
  if (s.length > 120) throw new Error('That number is too long.');
  if (s.startsWith('-')) throw new Error('Enter an amount of zero or more.');
  if (/e/i.test(s)) throw new Error('Write the number out in full, without an exponent.');
  if (s.includes(',')) {
    if (!/^\d{1,3}(,\d{3})+(\.\d*)?$/.test(s)) throw new Error('Use a full stop for decimals. Commas can only group thousands, as in 1,000.5.');
    s = s.replaceAll(',', '');
  }
  if (!/^(\d+\.?\d*|\.\d+)$/.test(s)) throw new Error('Use digits and at most one decimal point.');
  const [whole, raw = ''] = s.split('.');
  const frac = raw.replace(/0+$/, '');
  if (frac.length > decimals) {
    throw new Error(decimals ? `This unit has at most ${decimals} decimal places. Anything smaller is less than 1 wei.` : 'Wei is the smallest unit, so it must be a whole number.');
  }
  const value = BigInt(whole || '0') * 10n ** BigInt(decimals) + BigInt(frac.padEnd(decimals, '0') || '0');
  if (value > MAX) throw new Error('That is larger than the biggest number Ethereum can store (2^256 - 1 wei).');
  return value;
}

export function formatUnits(value, decimals) {
  if (!decimals) return value.toString();
  const s = value.toString().padStart(decimals + 1, '0');
  const frac = s.slice(-decimals).replace(/0+$/, '');
  return s.slice(0, -decimals) + (frac && '.' + frac);
}

export function convert(text, unit) {
  const wei = parseUnits(text, DECIMALS[unit]);
  return Object.fromEntries(Object.entries(DECIMALS).map(([u, d]) => [u, formatUnits(wei, d)]));
}

export function fee(gasText, gweiText) {
  let gas, price;
  try { gas = parseUnits(gasText, 0); } catch (e) { throw new Error('Gas used: ' + (/smallest unit/.test(e.message) ? 'enter a whole number.' : e.message)); }
  try { price = parseUnits(gweiText, 9); } catch (e) { throw new Error('Gas price: ' + e.message); }
  const wei = gas * price;
  if (wei > MAX) throw new Error('That fee is larger than Ethereum can store.');
  return { wei: wei.toString(), gwei: formatUnits(wei, 9), ether: formatUnits(wei, 18) };
}

/* Keccak-f[1600], rate 1088 bits. State is 25 lanes of 64 bits. */
const M64 = (1n << 64n) - 1n;
const rotl = (x, n) => n ? ((x << n) | (x >> (64n - n))) & M64 : x;
const RC = [], ROT = Array(25).fill(0n);
{
  let r = 1;
  for (let i = 0; i < 24; i++) {
    let c = 0n;
    for (let j = 0; j < 7; j++) {
      if (r & 1) c |= 1n << BigInt((1 << j) - 1);
      r = (r << 1) ^ (r & 0x80 ? 0x171 : 0);
    }
    RC.push(c);
  }
  let x = 1, y = 0;
  for (let t = 0; t < 24; t++) {
    ROT[x + 5 * y] = BigInt(((t + 1) * (t + 2) / 2) % 64);
    [x, y] = [y, (2 * x + 3 * y) % 5];
  }
}
function permute(a) {
  const b = Array(25), c = Array(5);
  for (const rc of RC) {
    for (let x = 0; x < 5; x++) c[x] = a[x] ^ a[x + 5] ^ a[x + 10] ^ a[x + 15] ^ a[x + 20];
    for (let x = 0; x < 5; x++) {
      const d = c[(x + 4) % 5] ^ rotl(c[(x + 1) % 5], 1n);
      for (let y = 0; y < 25; y += 5) a[x + y] ^= d;
    }
    for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) b[y + 5 * ((2 * x + 3 * y) % 5)] = rotl(a[x + 5 * y], ROT[x + 5 * y]);
    for (let y = 0; y < 25; y += 5) for (let x = 0; x < 5; x++) a[x + y] = b[x + y] ^ (~b[(x + 1) % 5 + y] & M64 & b[(x + 2) % 5 + y]);
    a[0] ^= rc;
  }
}
/** Ethereum's Keccak-256 pads with 0x01. SHA3-256 is the same with 0x06, which the tests use as a cross-check. */
export function keccak256(input, pad = 0x01) {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  const rate = 136, msg = new Uint8Array((Math.floor(bytes.length / rate) + 1) * rate);
  msg.set(bytes); msg[bytes.length] ^= pad; msg[msg.length - 1] ^= 0x80;
  const a = Array(25).fill(0n);
  for (let at = 0; at < msg.length; at += rate) {
    for (let i = 0; i < rate; i++) a[i >> 3] ^= BigInt(msg[at + i]) << BigInt(8 * (i & 7));
    permute(a);
  }
  let out = '';
  for (let i = 0; i < 32; i++) out += Number((a[i >> 3] >> BigInt(8 * (i & 7))) & 255n).toString(16).padStart(2, '0');
  return out;
}

export function toChecksum(address) {
  const hex = address.slice(2).toLowerCase(), hash = keccak256(hex);
  return '0x' + [...hex].map((c, i) => parseInt(hash[i], 16) >= 8 ? c.toUpperCase() : c).join('');
}

/** True for text shaped like a private key or a recovery phrase. */
export function looksSecret(text) {
  const s = String(text).trim();
  if (/(^|[^0-9a-f])(0x)?[0-9a-f]{64}($|[^0-9a-f])/i.test(s)) return true;
  const words = s.split(/[\s,]+/).filter((w) => /^[a-z]{3,8}$/i.test(w));
  return words.length >= 11;
}

export function checkAddress(text) {
  const s = String(text).trim();
  if (!s) return { status: 'empty' };
  if (looksSecret(s)) return { status: 'secret' };
  if (/^[0-9a-f]{40}$/i.test(s)) return { status: 'invalid', message: 'This is missing the 0x at the start.' };
  if (!s.startsWith('0x')) return { status: 'invalid', message: 'An address starts with 0x. Names such as example.eth cannot be checked here.' };
  const body = s.slice(2);
  if (/[^0-9a-f]/i.test(body)) return { status: 'invalid', message: 'After 0x, an address uses only the digits 0 to 9 and the letters a to f.' };
  if (body.length !== 40) return { status: 'invalid', message: `An address has 40 characters after 0x. This one has ${body.length}.` };
  const checksum = toChecksum(s);
  if (s === checksum) return { status: 'valid', checksum, wrong: [] };
  if (body === body.toLowerCase() || body === body.toUpperCase()) return { status: 'none', checksum, wrong: [] };
  return { status: 'mismatch', checksum, wrong: [...s].flatMap((c, i) => c === checksum[i] ? [] : [i]) };
}
