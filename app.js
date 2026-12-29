import { DECIMALS, convert, fee, checkAddress, looksSecret } from './core.js';
const $ = (id) => document.getElementById(id);
const el = (t, text, cls) => { const e = document.createElement(t); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const WARN = 'That looked like a private key or recovery phrase, so it was cleared. This page did not send or save it. If it was real and you have pasted it into other sites, move your funds to a new wallet. (Transaction hashes have the same length as keys, so they are cleared too.)';

function units(from) {
  const box = $(from);
  if (looksSecret(box.value) && !/^\d+$/.test(box.value.trim())) { box.value = ''; $('unitmsg').textContent = WARN; return; }
  const others = Object.keys(DECIMALS).filter((u) => u !== from);
  for (const u of Object.keys(DECIMALS)) $(u).removeAttribute('aria-invalid');
  try {
    const r = convert(box.value, from);
    for (const u of others) $(u).value = r[u];
    $('unitmsg').textContent = '';
  } catch (e) {
    for (const u of others) $(u).value = '';
    $('unitmsg').textContent = e.message; box.setAttribute('aria-invalid', 'true');
  }
}
function gas() {
  for (const id of ['gas', 'price']) if (looksSecret($(id).value)) { $(id).value = ''; $('feeout').replaceChildren(el('p', WARN, 'bad')); return; }
  try {
    const r = fee($('gas').value, $('price').value);
    $('feeout').replaceChildren(el('strong', `${r.ether} ether`), el('span', `${r.gwei} gwei`), el('span', `${r.wei} wei`));
  } catch (e) { $('feeout').replaceChildren(el('p', e.message, 'bad')); }
}
function address() {
  const out = $('addrout'), r = checkAddress($('addr').value);
  if (r.status === 'empty') return out.replaceChildren();
  if (r.status === 'secret') { $('addr').value = ''; return out.replaceChildren(el('p', WARN, 'bad')); }
  if (r.status === 'invalid') return out.replaceChildren(el('p', r.message, 'bad'));
  const code = el('code');
  [...r.checksum].forEach((c, i) => code.append(r.wrong.includes(i) ? el('mark', c) : c));
  const head = {
    valid: el('p', 'Checksum matches.', 'good'),
    none: el('p', 'Valid format, but it carries no checksum because the letters are all one case. A typo would not show.', 'warn'),
    mismatch: el('p', 'Checksum does not match. The address may be mistyped or altered. Copy it again from the source.', 'bad'),
  }[r.status];
  out.replaceChildren(head, el('p', r.status === 'mismatch' ? 'These characters with correct capitals would be as below. Do not use this to fix a bad address, because a mistyped digit would still be wrong.' : 'With checksum capitals:', 'note'), code);
}
for (const u of Object.keys(DECIMALS)) $(u).addEventListener('input', () => units(u));
$('gas').addEventListener('input', gas); $('price').addEventListener('input', gas); $('addr').addEventListener('input', address);
units('ether'); gas();
