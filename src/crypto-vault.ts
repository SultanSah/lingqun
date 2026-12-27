import type { Env } from './types';

// Pure WebCrypto AES-256-GCM secret vault. Works identically in Cloudflare Workers
// and Node.js 24+ with zero external dependencies or extra mandatory bindings.
const PREFIX = 'v1:';
const encoder = new TextEncoder();
const decoder = new TextDecoder();

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function fromBase64(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function deriveKey(env: Env): Promise<CryptoKey> {
  const material = (env.LINGQUN_MASTER_KEY || env.AGENTPEERCHAT_MASTER_KEY || env.SETUP_SECRET || '').trim();
  if (material.length < 16) throw new Error('Master key or SETUP_SECRET is required for secret encryption.');
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode('agentpeerchat-vault-v1:' + material));
  return crypto.subtle.importKey('raw', digest, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

export async function encryptSecret(env: Env, plaintext: string): Promise<string> {
  const key = await deriveKey(env);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoder.encode(plaintext)));
  return `${PREFIX}${toBase64(iv)}:${toBase64(encrypted)}`;
}

export async function decryptSecret(env: Env, ciphertext: string | null | undefined): Promise<string | null> {
  if (!ciphertext) return null;
  if (!ciphertext.startsWith(PREFIX)) return null;
  const parts = ciphertext.slice(PREFIX.length).split(':');
  if (parts.length !== 2) return null;
  const key = await deriveKey(env);
  const iv = fromBase64(parts[0]);
  const data = fromBase64(parts[1]);
  const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, data);
  return decoder.decode(decrypted);
}
