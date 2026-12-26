import type { AuditLogEntry } from '../types';
import { computeSha256 } from './pipelineChecksum';

export const GENESIS_HASH = '0x' + '0'.repeat(64);

/** Hash of one record plus the hash of the record before it, so editing any record breaks every later link. */
export const hashAuditEntry = (e: AuditLogEntry, prevHash: string): Promise<string> =>
  computeSha256(JSON.stringify([prevHash, e.id, e.timestamp, e.actor, e.action, e.details, e.severity]));

export interface AuditChainCheck {
  valid: boolean;
  checked: number;
  /** First record that was changed, removed or reordered. */
  brokenAt?: string;
}

/**
 * Checks a newest-first list of records.
 * shortcut: this proves the list was not edited after the fact, but the browser could rebuild the whole chain.
 * The server-signed log closes that gap.
 */
export async function verifyAuditChain(newestFirst: AuditLogEntry[]): Promise<AuditChainCheck> {
  let prev: string | undefined;
  for (let i = newestFirst.length - 1; i >= 0; i--) {
    const e = newestFirst[i];
    const linked = e.prevHash !== undefined && (prev === undefined || e.prevHash === prev);
    if (!linked || e.hash !== (await hashAuditEntry(e, e.prevHash as string))) {
      return { valid: false, checked: newestFirst.length - i, brokenAt: e.id };
    }
    prev = e.hash;
  }
  return { valid: true, checked: newestFirst.length };
}
