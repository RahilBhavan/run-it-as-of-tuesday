import { createHash } from 'node:crypto';

export function canonical(value) {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value !== null && typeof value === 'object') {
    return '{' + Object.keys(value).sort().map(key =>
      JSON.stringify(key) + ':' + canonical(value[key]),
    ).join(',') + '}';
  }
  return JSON.stringify(value);
}

export function fingerprint(value) {
  return 'sha256:' + createHash('sha256').update(canonical(value)).digest('hex');
}

export function put(store, value) {
  const ref = fingerprint(value);
  store[ref] = value;
  return ref;
}

export function resolve(store, ref, kind) {
  if (typeof ref !== 'string' || !/^sha256:[a-f0-9]{64}$/.test(ref)) {
    throw new Error('Invalid object reference: ' + ref);
  }
  if (!Object.hasOwn(store, ref)) throw new Error('Missing ' + kind + ' ' + ref);
  const value = store[ref];
  if (fingerprint(value) !== ref) throw new Error('Fingerprint mismatch for ' + ref);
  if (value?.kind !== kind) throw new Error('Expected ' + kind + ' at ' + ref);
  return value;
}
