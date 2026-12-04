export interface ObjectStoragePutInput {
  key: string;
  contentType: string;
  body: Uint8Array;
  isPublic?: boolean;
}

export interface PresignedUploadInput {
  key: string;
  contentType: string;
  maxBytes: number;
  expiresInSeconds?: number;
}

export interface PresignedUploadResult {
  uploadUrl: string;
  objectKey: string;
  expiresAtIso: string;
}

/**
 * S3-compatible object storage abstraction (Supabase Storage initially, R2/S3 later).
 */
export interface ObjectStorageAdapter {
  putObject(input: ObjectStoragePutInput): Promise<{ key: string }>;
  createPresignedUpload(input: PresignedUploadInput): Promise<PresignedUploadResult>;
  getSignedReadUrl(key: string, expiresInSeconds?: number): Promise<string>;
  deleteObject(key: string): Promise<void>;
}

export interface AiAdapterHealth {
  enabled: boolean;
  providerId: string;
}

/**
 * Configurable AI adapter (Phase 10). Must fail cleanly without affecting checkout.
 */
export interface AiProviderAdapter {
  readonly providerId: string;
  isAvailable(): Promise<AiAdapterHealth>;
  generateDesignConcept(params: {
    prompt: string;
    garmentType: string;
    garmentColor: string;
    locale: 'en' | 'ar' | 'ckb';
  }): Promise<{ title: string; svgMarkup: string; styleNotes: string }>;
}
