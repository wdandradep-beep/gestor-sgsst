import { Injectable } from '@nestjs/common';
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

@Injectable()
export class HealthEncryptionService {
  readonly keyVersion = 1;
  private readonly key = this.resolveKey();

  encrypt(plaintext: string): { ciphertext: Buffer; nonce: Buffer; keyVersion: number } {
    const nonce = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.key, nonce);
    const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const authenticationTag = cipher.getAuthTag();

    return {
      ciphertext: Buffer.concat([encrypted, authenticationTag]),
      nonce,
      keyVersion: this.keyVersion,
    };
  }

  decrypt(
    ciphertextValue: Uint8Array,
    nonceValue: Uint8Array,
    keyVersion: number,
  ): string {
    const ciphertextWithTag = Buffer.from(ciphertextValue);
    const nonce = Buffer.from(nonceValue);
    if (keyVersion !== this.keyVersion || ciphertextWithTag.length < 16) {
      throw new Error('Versión de cifrado de salud no compatible.');
    }

    const ciphertext = ciphertextWithTag.subarray(0, -16);
    const authenticationTag = ciphertextWithTag.subarray(-16);
    const decipher = createDecipheriv('aes-256-gcm', this.key, nonce);
    decipher.setAuthTag(authenticationTag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
  }

  private resolveKey(): Buffer {
    const configured = process.env.EMPLOYEE_HEALTH_ENCRYPTION_KEY;
    if (configured) {
      const decoded = Buffer.from(configured, 'base64');
      if (decoded.length !== 32) {
        throw new Error('EMPLOYEE_HEALTH_ENCRYPTION_KEY debe contener 32 bytes en Base64.');
      }
      return decoded;
    }

    if (process.env.NODE_ENV === 'production') {
      throw new Error('EMPLOYEE_HEALTH_ENCRYPTION_KEY es obligatoria en producción.');
    }

    return createHash('sha256')
      .update('gestor-sgsst-development-health-key-v1')
      .digest();
  }
}
