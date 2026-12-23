/** Generates a unique id for a new record. */
export function newId(): string {
  return globalThis.crypto.randomUUID();
}
