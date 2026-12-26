/* Read-only credential verification and backup-snapshot helpers.
   They perform no enrollment, migration, session handling, or authorization. */
(() => {
  const text = new TextEncoder();
  const isEnhanced = user => !!user?.credential && typeof user.credential === 'object';
  const fromBase64Url = value => {
    if (typeof value !== 'string' || !/^[A-Za-z0-9_-]+$/.test(value)) throw new Error('Invalid encoded verifier');
    const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
    return Uint8Array.from(atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=')), c => c.charCodeAt(0));
  };
  const equalBytes = (left, right) => {
    if (left.length !== right.length) return false;
    let difference = 0;
    for (let index = 0; index < left.length; index++) difference |= left[index] ^ right[index];
    return difference === 0;
  };
  async function verifyEnhanced(pin, credential) {
    if (credential.version !== 1 || credential.algorithm !== 'PBKDF2-HMAC-SHA-256' ||
        !Number.isInteger(credential.iterations) || credential.iterations < 100000 || credential.iterations > 1000000) return false;
    try {
      const salt = fromBase64Url(credential.salt);
      const expected = fromBase64Url(credential.verifier);
      if (salt.length !== 16 || expected.length !== 32) return false;
      const key = await crypto.subtle.importKey('raw', text.encode(String(pin)), 'PBKDF2', false, ['deriveBits']);
      const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: credential.iterations }, key, 256);
      return equalBytes(new Uint8Array(bits), expected);
    } catch { return false; }
  }
  async function verifyLegacy(pin, hash) {
    if (typeof hash !== 'string' || !/^[a-f0-9]{64}$/i.test(hash)) return false;
    const bits = await crypto.subtle.digest('SHA-256', text.encode(String(pin)));
    const actual = [...new Uint8Array(bits)].map(value => value.toString(16).padStart(2, '0')).join('');
    return actual === hash.toLowerCase();
  }
  async function verify(user, pin) {
    if (!user || typeof user !== 'object') return false;
    // A present enhanced verifier is authoritative. Never fall back to an old
    // hash when it is malformed or the supplied PIN does not match.
    if (isEnhanced(user)) return verifyEnhanced(pin, user.credential);
    const hash = typeof user.pinHash === 'string' ? user.pinHash : user.legacyPinHash;
    return verifyLegacy(pin, hash);
  }
  window.lndCredentialFreeState = source => {
    const copy = structuredClone(source);
    copy.session = { userId: null, shiftUserId: null, shiftStart: null, locked: true };
    for (const account of copy.users || []) {
      for (const field of ['pinHash', 'legacyPinHash', 'credential', 'recoveryVerifier', 'authFailures', 'authLockLevel', 'authLockedUntil']) delete account[field];
      account.pinSetupRequired = true;
      account.mustChangePin = true;
    }
    return copy;
  };
  window.lndCredentialFormatVerifier = Object.freeze({ isEnhanced, verify });
})();
