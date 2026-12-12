import { ml_kem768 } from '@noble/post-quantum/ml-kem.js';
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';
import { slh_dsa_sha2_128f } from '@noble/post-quantum/slh-dsa.js';
import vectors from './acvp.json';
import { area, check, define, pick } from './model';

// Public NIST ACVP examples only. See docs/practical-tools.md for the pinned source and case IDs.
function bytes(s: string) {
  const raw = s.replace(/\s/g, '');
  check(raw.length % 2 === 0 && /^[\da-f]*$/i.test(raw), 'Use complete hexadecimal byte pairs.');
  return Uint8Array.from(raw.match(/../g) || [], (v) => parseInt(v, 16));
}
const equal = (a: Uint8Array, b: Uint8Array) =>
  a.length === b.length && a.every((x, i) => x === b[i]);
const kem = 'ML-KEM-768';
const ml = 'ML-DSA-65';
const slh = 'SLH-DSA-SHA2-128f';
function verify(
  algorithm: string,
  pk: string,
  signature: string,
  message: string,
  context: string,
) {
  const signer = algorithm === ml ? ml_dsa65 : slh_dsa_sha2_128f;
  const key = bytes(pk),
    sig = bytes(signature),
    ctx = bytes(context);
  check(
    key.length === signer.lengths.publicKey,
    'Expected ' + signer.lengths.publicKey + ' public key bytes.',
  );
  check(
    sig.length === signer.lengths.signature,
    'Expected ' + signer.lengths.signature + ' signature bytes.',
  );
  check(ctx.length <= 255, 'Context exceeds 255 bytes.');
  return signer.verify(sig, bytes(message), key, { context: ctx });
}
export const quantum = [
  define(
    'crypto',
    'pqc-standards-lab',
    'Post-Quantum Standards Lab',
    'pqc fips ml-kem ml-dsa slh-dsa nist',
    'Compare key and payload sizes and run NIST public examples for three post-quantum standards.',
    'One parameter set per standard. Public ACVP cases use fixed test inputs. Educational checks only, without production keys or FIPS validation. ML-KEM establishes a shared secret. Both DSA schemes authenticate messages.',
    {
      algorithm: pick('NIST test case', kem, ml, slh),
      mode: pick('Input', 'Original', 'Change one byte'),
    },
    ({ algorithm, mode }) => {
      const changed = mode === 'Change one byte';
      let ok: boolean;
      if (algorithm === kem) {
        const v = vectors[kem],
          m = bytes(v.m);
        if (changed) m[0] = m[0]! ^ 1;
        const { cipherText, sharedSecret } = ml_kem768.encapsulate(bytes(v.ek), m);
        ok = equal(cipherText, bytes(v.c)) && equal(sharedSecret, bytes(v.k));
      } else {
        const v = algorithm === ml ? vectors[ml] : vectors[slh];
        const message = changed
          ? (parseInt(v.message.slice(0, 2), 16) ^ 1).toString(16).padStart(2, '0') +
            v.message.slice(2)
          : v.message;
        ok = verify(algorithm, v.pk, v.signature, message, v.context);
      }
      const result =
        algorithm === kem
          ? ok
            ? 'Ciphertext and shared secret match'
            : 'Vector mismatch'
          : ok
            ? 'Valid signature'
            : 'Invalid signature';
      return (
        result +
        (changed ? ' (modified input)' : '') +
        '\nACVP case ' +
        vectors[algorithm as keyof typeof vectors].tcId +
        ' / ' +
        algorithm +
        '\n\nFIPS 203 · ML-KEM-768\n1,184 B public key · 1,088 B ciphertext\n\nFIPS 204 · ML-DSA-65\n1,952 B public key · 3,309 B signature\n\nFIPS 205 · SLH-DSA-SHA2-128f\n32 B public key · 17,088 B signature'
      );
    },
  ),
  define(
    'crypto',
    'pqc-signature-check',
    'Post-Quantum Signature Verifier',
    'pqc ml-dsa slh-dsa verification fips',
    'Verify a detached ML-DSA or SLH-DSA signature locally with a public key.',
    'Pure external interface, raw hexadecimal bytes only. Empty message and context are allowed. A valid signature does not establish who owns the key. Use public data only. Choose a sample to load its NIST inputs.',
    {
      algorithm: pick('Parameter set', ml, slh),
      message: { ...area('Message (hex)', vectors[ml].message), optional: true },
      context: { ...area('Context (optional hex)', vectors[ml].context), optional: true },
      pk: area('Public key (hex)', vectors[ml].pk),
      signature: area('Detached signature (hex)', vectors[ml].signature),
    },
    ({ algorithm, pk, signature, message, context }) =>
      (verify(algorithm, pk, signature, message, context)
        ? 'Valid signature'
        : 'Invalid signature') +
      '\n' +
      algorithm +
      ' · Pure mode',
  ),
];
export function signatureExample(algorithm: string) {
  const { message, context, signature, pk } = algorithm === ml ? vectors[ml] : vectors[slh];
  return { algorithm, message, context, signature, pk };
}
