export interface PresignedUploadRequest {
  key: string;
  mimeType: string;
  sizeBytes: number;
  expiresInSeconds?: number;
}

export interface PresignedUploadResult {
  uploadUrl: string;
  storageKey: string;
  expiresAt: Date;
  requiredHeaders: Record<string, string>;
}

export interface InspectedObject {
  exists: boolean;
  sizeBytes: number | null;
  contentType: string | null;
  headerBytes: Uint8Array | null;
}

export interface ObjectStorage {
  createPresignedUpload(
    input: PresignedUploadRequest,
  ): Promise<PresignedUploadResult>;
  createPresignedDownload(
    key: string,
    expiresInSeconds?: number,
  ): Promise<string>;
  inspectObject(key: string): Promise<InspectedObject>;
  deleteObject(key: string): Promise<void>;
}

export const OBJECT_STORAGE = Symbol('OBJECT_STORAGE');
