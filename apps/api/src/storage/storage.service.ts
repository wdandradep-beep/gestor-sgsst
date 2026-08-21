import { Injectable } from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

@Injectable()
export class StorageService {
  private readonly root = path.resolve(
    process.env.LOCAL_STORAGE_ROOT ?? path.join(process.cwd(), 'storage'),
  );

  async saveCompanyLogo(companyId: string, file: Express.Multer.File) {
    const extension = this.extensionFor(file.mimetype);
    const storageKey = path.posix.join(
      'companies',
      companyId,
      'logos',
      `${randomUUID()}.${extension}`,
    );
    const absolutePath = this.absolutePath(storageKey);

    await mkdir(path.dirname(absolutePath), { recursive: true });
    await writeFile(absolutePath, file.buffer, { flag: 'wx' });

    return {
      storageKey,
      sha256: createHash('sha256').update(file.buffer).digest('hex'),
    };
  }

  async saveEmployeeDocument(
    companyId: string,
    employeeId: string,
    file: Express.Multer.File,
  ) {
    const extension = this.extensionFor(file.mimetype);
    const storageKey = path.posix.join(
      'companies',
      companyId,
      'employees',
      employeeId,
      'documents',
      `${randomUUID()}.${extension}`,
    );
    const absolutePath = this.absolutePath(storageKey);

    await mkdir(path.dirname(absolutePath), { recursive: true });
    await writeFile(absolutePath, file.buffer, { flag: 'wx' });

    return {
      storageKey,
      sha256: createHash('sha256').update(file.buffer).digest('hex'),
    };
  }

  async saveAuditEvidence(
    companyId: string,
    auditId: string,
    auditItemId: string,
    file: Express.Multer.File,
  ) {
    const extension = this.extensionFor(file.mimetype);
    const storageKey = path.posix.join(
      'companies',
      companyId,
      'audits',
      auditId,
      'items',
      auditItemId,
      'evidence',
      `${randomUUID()}.${extension}`,
    );
    const absolutePath = this.absolutePath(storageKey);

    await mkdir(path.dirname(absolutePath), { recursive: true });
    await writeFile(absolutePath, file.buffer, { flag: 'wx' });

    return {
      storageKey,
      sha256: createHash('sha256').update(file.buffer).digest('hex'),
    };
  }

  absolutePath(storageKey: string): string {
    const resolved = path.resolve(this.root, storageKey);
    const relative = path.relative(this.root, resolved);

    if (relative.startsWith('..') || path.isAbsolute(relative)) {
      throw new Error('Clave de almacenamiento fuera del directorio permitido.');
    }

    return resolved;
  }

  async delete(storageKey: string): Promise<void> {
    await rm(this.absolutePath(storageKey), { force: true });
  }

  private extensionFor(mimeType: string): string {
    const extensions: Record<string, string> = {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
      'application/pdf': 'pdf',
    };
    return extensions[mimeType] ?? 'bin';
  }
}
