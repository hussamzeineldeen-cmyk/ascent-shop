import type {
  ObjectStorageAdapter,
  ObjectStoragePutInput,
  PresignedUploadInput,
  PresignedUploadResult,
} from './storage-and-ai.ts';

export interface SupabaseStorageConfig {
  supabaseUrl: string;
  serviceRoleKey: string;
  bucket: string;
}

/**
 * Supabase Storage implementation of ObjectStorageAdapter (P2-07).
 * Uses Supabase Storage REST API with service-role credentials on the backend only.
 */
export class SupabaseObjectStorageAdapter implements ObjectStorageAdapter {
  private readonly baseUrl: string;
  private readonly serviceRoleKey: string;
  private readonly bucket: string;

  constructor(config: SupabaseStorageConfig) {
    this.baseUrl = config.supabaseUrl.replace(/\/+$/, '');
    this.serviceRoleKey = config.serviceRoleKey;
    this.bucket = config.bucket;
  }

  private authHeaders(extra?: Record<string, string>): Record<string, string> {
    return {
      Authorization: `Bearer ${this.serviceRoleKey}`,
      apikey: this.serviceRoleKey,
      ...extra,
    };
  }

  async putObject(input: ObjectStoragePutInput): Promise<{ key: string }> {
    const cleanKey = input.key.replace(/^\/+/, '');
    const url = `${this.baseUrl}/storage/v1/object/${this.bucket}/${cleanKey}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: this.authHeaders({
        'Content-Type': input.contentType,
        'x-upsert': 'true',
      }),
      body: Buffer.from(input.body),
    });
    if (!res.ok) {
      throw new Error(`Supabase Storage putObject failed (${res.status})`);
    }
    return { key: cleanKey };
  }

  async createPresignedUpload(input: PresignedUploadInput): Promise<PresignedUploadResult> {
    const cleanKey = input.key.replace(/^\/+/, '');
    const expiresInSeconds = input.expiresInSeconds ?? 300;
    const url = `${this.baseUrl}/storage/v1/object/upload/sign/${this.bucket}/${cleanKey}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: this.authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ expiresIn: expiresInSeconds }),
    });
    if (!res.ok) {
      throw new Error(`Supabase Storage createPresignedUpload failed (${res.status})`);
    }
    const data = (await res.json()) as { url?: string };
    if (!data.url) {
      throw new Error('Supabase Storage did not return a signed upload URL.');
    }
    const uploadUrl = data.url.startsWith('http')
      ? data.url
      : `${this.baseUrl}/storage/v1${data.url}`;
    return {
      uploadUrl,
      objectKey: cleanKey,
      expiresAtIso: new Date(Date.now() + expiresInSeconds * 1000).toISOString(),
    };
  }

  async getSignedReadUrl(key: string, expiresInSeconds = 3600): Promise<string> {
    const cleanKey = key.replace(/^\/+/, '');
    const url = `${this.baseUrl}/storage/v1/object/sign/${this.bucket}/${cleanKey}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: this.authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ expiresIn: expiresInSeconds }),
    });
    if (!res.ok) {
      throw new Error(`Supabase Storage getSignedReadUrl failed (${res.status})`);
    }
    const data = (await res.json()) as { signedURL?: string };
    if (!data.signedURL) {
      throw new Error('Supabase Storage did not return a signed read URL.');
    }
    return data.signedURL.startsWith('http')
      ? data.signedURL
      : `${this.baseUrl}/storage/v1${data.signedURL}`;
  }

  async deleteObject(key: string): Promise<void> {
    const cleanKey = key.replace(/^\/+/, '');
    const url = `${this.baseUrl}/storage/v1/object/${this.bucket}`;
    const res = await fetch(url, {
      method: 'DELETE',
      headers: this.authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ prefixes: [cleanKey] }),
    });
    if (!res.ok) {
      throw new Error(`Supabase Storage deleteObject failed (${res.status})`);
    }
  }
}
