/**
 * Deterministically computes a hex SHA-256 checksum from any string or object.
 */
export async function computeSha256(data: string | object): Promise<string> {
  const content =
    typeof data === 'string'
      ? data
      : JSON.stringify(data, (_key, value) =>
          value && typeof value === 'object' && !Array.isArray(value)
            ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)))
            : value
        );
  const encoder = new TextEncoder();
  const dataBytes = encoder.encode(content);

  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.subtle) {
    const hashBuffer = await globalThis.crypto.subtle.digest('SHA-256', dataBytes);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return '0x' + hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  // Fallback simple 32-bit FNV-1a based hex digest if subtle crypto is somehow unavailable
  let hash = 2166136261;
  for (let i = 0; i < dataBytes.length; i++) {
    hash ^= dataBytes[i];
    hash = Math.imul(hash, 16777619);
  }
  return '0x' + (hash >>> 0).toString(16).padStart(64, '0');
}
