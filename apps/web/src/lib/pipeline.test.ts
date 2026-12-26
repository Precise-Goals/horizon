import { expect, test } from 'bun:test';
import { readLines } from './pipeline';

test('lines survive any split, including inside a character', async () => {
  const bytes = new TextEncoder().encode('{"a":"₹1"}\n{"b":2}\n\n{"c":3}');
  for (const size of [1, 2, 7, bytes.length]) {
    const stream = new ReadableStream<Uint8Array>({
      start(c) {
        for (let i = 0; i < bytes.length; i += size) c.enqueue(bytes.slice(i, i + size));
        c.close();
      },
    });
    const seen: unknown[] = [];
    await readLines(stream, (l) => seen.push(JSON.parse(l)));
    expect(seen).toEqual([{ a: '₹1' }, { b: 2 }, { c: 3 }]);
  }
});
