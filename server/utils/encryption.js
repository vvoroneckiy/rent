const crypto = require('crypto');

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const KEY_LENGTH = 32;
const SALT = 'salt';
const PASSWORD = 'equipment-rental-secret-key-2026';
const ITERATIONS = 100000;
const DIGEST = 'sha256';

function getKey() {
  return crypto.pbkdf2Sync(PASSWORD, SALT, ITERATIONS, KEY_LENGTH, DIGEST);
}

const KEY = getKey();

function decrypt(encryptedBase64) {
  try {
    const combined = Buffer.from(encryptedBase64, 'base64');
    const iv = combined.subarray(0, IV_LENGTH);
    const tag = combined.subarray(combined.length - 16);
    const data = combined.subarray(IV_LENGTH, combined.length - 16);

    const decipher = crypto.createDecipheriv(ALGORITHM, KEY, iv);
    decipher.setAuthTag(tag);

    let decrypted = decipher.update(data, undefined, 'utf8');
    decrypted += decipher.final('utf8');

    return decrypted;
  } catch (e) {
    return null;
  }
}

function encrypt(plaintext) {
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, KEY, iv);

  let encrypted = cipher.update(plaintext, 'utf8');
  encrypted = Buffer.concat([encrypted, cipher.final()]);

  const tag = cipher.getAuthTag();
  const combined = Buffer.concat([iv, encrypted, tag]);

  return combined.toString('base64');
}

module.exports = { encrypt, decrypt };
