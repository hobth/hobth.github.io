import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { parseUnits, formatUnits, convert, fee, keccak256, toChecksum, checkAddress, looksSecret } from '../core.js';

test('keccak-256 known vectors', () => {
  assert.equal(keccak256(''), 'c5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470');
  assert.equal(keccak256('abc'), '4e03657aea45a94fc7d47ba826c8d667c0d1e6e33a64a036ec44f58fa12d6c45');
  assert.equal(keccak256('The quick brown fox jumps over the lazy dog'), '4d741b6f1eb29cb2a9b9911c82f56fa8d73b04959d3d9d222895df6c0b28aa15');
  assert.equal(keccak256('transfer(address,uint256)').slice(0, 8), 'a9059cbb');
});
test('the sponge matches Node SHA3-256 around block edges', () => {
  for (const n of [0, 1, 55, 134, 135, 136, 137, 271, 272, 273, 1000]) {
    const b = Uint8Array.from({ length: n }, (_, i) => (i * 7 + n) & 255);
    assert.equal(keccak256(b, 0x06), createHash('sha3-256').update(b).digest('hex'), `length ${n}`);
  }
});
const EIP55 = ['0x52908400098527886E0F7030069857D2E4169EE7', '0x8617E340B3D01FA5F11F306F4090FD50E238070D', '0xde709f2102306220921060314715629080e2fb77', '0x27b1fdb04752bbc536007a920d24acb045561c26', '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed', '0xfB6916095ca1df60bB79Ce92cE3Ea74c37c5d359', '0xdbF03B407c01E7cD3CBea99509d93f8DDDC8C6FB', '0xD1220A0cf47c7B9Be7A2E6BA89F429762e7b9aDb'];
test('EIP-55 published vectors', () => {
  for (const a of EIP55) { assert.equal(toChecksum(a.toLowerCase()), a); assert.equal(checkAddress(a).status, 'valid'); }
});
test('address problems', () => {
  const a = EIP55[4];
  assert.equal(checkAddress(a.toLowerCase()).status, 'none');
  assert.equal(checkAddress('0x' + a.slice(2).toUpperCase()).status, 'none');
  const bad = checkAddress(a.replace('0x5a', '0x5A'));
  assert.equal(bad.status, 'mismatch'); assert.deepEqual(bad.wrong, [3]);
  assert.equal(checkAddress(a.replace('5aAe', '6aAe')).status, 'mismatch');
  for (const x of [a.slice(2), a.slice(0, -1), a + '0', '0xzz', 'example.eth']) assert.equal(checkAddress(x).status, 'invalid', x);
  assert.equal(checkAddress('  ').status, 'empty');
});
test('secrets are recognised', () => {
  assert.ok(looksSecret('ab'.repeat(32))); assert.ok(looksSecret('key: 0x' + 'AB'.repeat(32)));
  assert.ok(looksSecret(Array(12).fill('word').join(' ')));
  assert.ok(!looksSecret(EIP55[0])); assert.ok(!looksSecret('1'.repeat(60)));
});
test('units convert exactly', () => {
  assert.deepEqual(convert('1', 'ether'), { wei: '1000000000000000000', gwei: '1000000000', ether: '1' });
  assert.equal(convert('123456789.123456789123456789', 'ether').wei, '123456789123456789123456789');
  assert.equal(convert('1', 'wei').ether, '0.000000000000000001');
  assert.equal(convert('.5', 'gwei').wei, '500000000'); assert.equal(convert('0', 'wei').ether, '0');
  assert.equal(convert('1,000.50', 'gwei').gwei, '1000.5');
  for (const v of [0n, 1n, 10n ** 18n - 1n, 2n ** 256n - 1n]) for (const d of [0, 9, 18]) assert.equal(parseUnits(formatUnits(v, d), d), v);
});
test('bad amounts are refused', () => {
  for (const [t, u] of [['', 'wei'], ['-1', 'wei'], ['1.5', 'wei'], ['1e18', 'wei'], ['1,5', 'ether'], ['1.2.3', 'ether'], ['.', 'ether'], ['0x10', 'wei'], ['0.0000000000000000001', 'ether'], [(2n ** 256n).toString(), 'wei'], ['9'.repeat(500), 'wei']]) assert.throws(() => convert(t, u), Error, t);
  assert.equal(convert('1.0', 'wei').wei, '1');
});
test('fees', () => {
  assert.deepEqual(fee('21000', '20'), { wei: '420000000000000', gwei: '420000', ether: '0.00042' });
  assert.equal(fee('21000', '0.000000001').wei, '21000');
  assert.throws(() => fee('1.5', '1'), /Gas used: enter a whole number/); assert.throws(() => fee('1', 'x'), /Gas price/);
});
