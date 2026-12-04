import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { env } from '../config/env.js';

export type StorageNamespace = 'photos' | 'pdfs' | 'imports' | 'signatories';

/**
 * Private filesystem-backed object storage adapter (local dev equivalent of private S3).
 * Never exposes public URLs; prevents path traversal via strict key resolution.
 */
export class PrivateStorageService {
  private readonly root = env.storageRoot;

  private resolveSafePath(storageKey: string): string {
    const cleanKey = storageKey.replace(/^\/+/, '');
    if (cleanKey.includes('..') || path.isAbsolute(cleanKey)) {
      throw new Error('Invalid storage key');
    }
    const target = path.resolve(this.root, cleanKey);
    if (!target.startsWith(this.root)) {
      throw new Error('Storage key escapes root directory');
    }
    return target;
  }

  async putObject(
    namespace: StorageNamespace,
    filenameHint: string,
    buffer: Buffer
  ): Promise<{ storageKey: string; sha256: string; sizeBytes: number }> {
    const ext = path.extname(filenameHint).replace(/[^.A-Za-z0-9]/g, '').toLowerCase();
    const objectId = crypto.randomUUID();
    const storageKey = `${namespace}/${objectId}${ext}`;
    const fullPath = this.resolveSafePath(storageKey);

    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, buffer);

    const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
    return { storageKey, sha256, sizeBytes: buffer.length };
  }

  async getObject(storageKey: string): Promise<Buffer> {
    const fullPath = this.resolveSafePath(storageKey);
    return fs.readFile(fullPath);
  }

  async exists(storageKey: string): Promise<boolean> {
    try {
      const fullPath = this.resolveSafePath(storageKey);
      await fs.access(fullPath);
      return true;
    } catch {
      return false;
    }
  }

  async deleteObject(storageKey: string): Promise<void> {
    try {
      const fullPath = this.resolveSafePath(storageKey);
      await fs.unlink(fullPath);
    } catch {
      // Ignore missing files on cleanup
    }
  }
}

export const privateStorage = new PrivateStorageService();
