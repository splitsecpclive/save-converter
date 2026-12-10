// Retail container cipher, derived from the Steam SplitSecond.exe sample:
// plain[i] = cipher[i] ^ (i & 0xff) ^ KEY[i & 15]. The key is a constant in the exe.
export const KEY = Uint8Array.from([
  0xe8, 0x96, 0xd4, 0xe1, 0xbd, 0xfc, 0x0e, 0x37, 0x4a, 0x75, 0x83, 0x11, 0x54, 0xa2, 0x54, 0xf6,
]);

/** XOR stream; symmetric, so it both encrypts and decrypts. */
export function crypt(data: Uint8Array): Uint8Array {
  const out = new Uint8Array(data.length);
  for (let i = 0; i < data.length; i++) out[i] = data[i] ^ (i & 0xff) ^ KEY[i & 15];
  return out;
}
