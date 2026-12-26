import { expect, test } from 'bun:test';
import { readLines, toAuditEntry } from './pipeline';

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

test('server audit records become table rows', () => {
  const row = (eventType: string) => toAuditEntry({ timestamp: 't', eventType, message: 'm', runId: 'RUN-1', hash: 'abc' });
  expect(row('step_approved')).toMatchObject({ action: 'Step approved', actor: 'RUN-1', severity: 'info', hash: 'abc' });
  expect(row('run_needs_person')).toMatchObject({ action: 'Run needs person', severity: 'warning' });
  expect(row('run_failed').severity).toBe('critical');
});
