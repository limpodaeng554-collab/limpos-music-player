export const MAX_CLOUDINARY_AUDIO_BYTES = 25 * 1024 * 1024; // 25 MB batas unggahan per file MP3
export const MAX_CLOUDINARY_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB batas unggahan per gambar sampul
export const CLOUDINARY_DEFAULT_UPLOAD_PRESET = 'limpos_music_upload';
export const CLOUDINARY_DEFAULT_FOLDER = 'limpos_music';

export interface CloudinaryFrontendConfig {
  cloudName: string;
  uploadPreset: string;
  folder: string;
  configured: boolean;
}

export interface CloudinaryUploadResult {
  secureUrl: string;
  publicId: string;
  bytes: number;
  duration?: number;
  format?: string;
}

export function getCloudinaryFrontendConfig(): CloudinaryFrontendConfig {
  const cloudName = (import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || '').trim();
  const uploadPreset = (
    import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || CLOUDINARY_DEFAULT_UPLOAD_PRESET
  ).trim();

  const validCloudName = /^[a-zA-Z0-9_-]{1,80}$/.test(cloudName);
  const validPreset = /^[a-zA-Z0-9_.-]{1,120}$/.test(uploadPreset);

  return {
    cloudName: validCloudName ? cloudName : '',
    uploadPreset: validPreset ? uploadPreset : CLOUDINARY_DEFAULT_UPLOAD_PRESET,
    folder: CLOUDINARY_DEFAULT_FOLDER,
    configured: validCloudName && validPreset,
  };
}

export function validateAudioFileForCloudinary(file: File): string | null {
  const nameLower = file.name.toLowerCase();
  const mime = (file.type || '').toLowerCase();
  const validExt = nameLower.endsWith('.mp3');
  const validMime = !mime || mime === 'audio/mpeg' || mime === 'audio/mp3';
  if (!validExt || !validMime) {
    return 'Format audio harus berupa file MP3 (.mp3).';
  }
  if (file.size <= 0) {
    return 'File MP3 tidak valid (ukuran 0 byte).';
  }
  if (file.size > MAX_CLOUDINARY_AUDIO_BYTES) {
    return `Ukuran file MP3 melebihi batas paket gratis yang disarankan (${Math.round(
      MAX_CLOUDINARY_AUDIO_BYTES / (1024 * 1024),
    )} MB).`;
  }
  return null;
}

export function validateCoverFileForCloudinary(file: File): string | null {
  const nameLower = file.name.toLowerCase();
  const mime = (file.type || '').toLowerCase();
  const validExt = /\.(jpg|jpeg|png|webp)$/i.test(nameLower);
  const validMime =
    !mime || mime === 'image/jpeg' || mime === 'image/png' || mime === 'image/webp';
  if (!validExt || !validMime) {
    return 'Format gambar sampul harus JPG, JPEG, PNG, atau WebP.';
  }
  if (file.size <= 0) {
    return 'File gambar tidak valid (ukuran 0 byte).';
  }
  if (file.size > MAX_CLOUDINARY_IMAGE_BYTES) {
    return `Ukuran gambar sampul maksimal ${Math.round(
      MAX_CLOUDINARY_IMAGE_BYTES / (1024 * 1024),
    )} MB.`;
  }
  return null;
}

export function uploadToCloudinaryUnsigned(
  file: File,
  resourceType: 'video' | 'image',
  onProgress: (percent: number) => void,
): Promise<CloudinaryUploadResult> {
  const cfg = getCloudinaryFrontendConfig();
  if (!cfg.configured) {
    return Promise.reject(
      new Error(
        'Konfigurasi Cloudinary (VITE_CLOUDINARY_CLOUD_NAME dan VITE_CLOUDINARY_UPLOAD_PRESET) belum diisi.',
      ),
    );
  }

  const validationError =
    resourceType === 'video'
      ? validateAudioFileForCloudinary(file)
      : validateCoverFileForCloudinary(file);
  if (validationError) {
    return Promise.reject(new Error(validationError));
  }

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(
      cfg.cloudName,
    )}/${resourceType}/upload`;

    xhr.open('POST', endpoint, true);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        const pct = Math.min(100, Math.round((event.loaded / event.total) * 100));
        onProgress(pct);
      }
    };

    xhr.onerror = () => {
      reject(new Error('Koneksi jaringan terputus saat mengunggah ke Cloudinary.'));
    };

    xhr.onload = () => {
      let body: Record<string, unknown> = {};
      try {
        body = JSON.parse(xhr.responseText) as Record<string, unknown>;
      } catch {
        reject(new Error(`Respons Cloudinary tidak valid (HTTP ${xhr.status}).`));
        return;
      }

      if (xhr.status < 200 || xhr.status >= 300) {
        const errObj = body.error as {message?: string} | undefined;
        reject(
          new Error(
            errObj?.message ||
              `Unggahan Cloudinary gagal (HTTP ${xhr.status}). Periksa Upload Preset (${cfg.uploadPreset}) Anda.`,
          ),
        );
        return;
      }

      const secureUrl = typeof body.secure_url === 'string' ? body.secure_url.trim() : '';
      const publicId = typeof body.public_id === 'string' ? body.public_id.trim() : '';

      if (!/^https:\/\/[^\s]+$/.test(secureUrl) || !publicId) {
        reject(new Error('Cloudinary tidak mengembalikan URL HTTPS atau public_id yang valid.'));
        return;
      }

      onProgress(100);
      resolve({
        secureUrl,
        publicId,
        bytes: typeof body.bytes === 'number' ? body.bytes : file.size,
        duration: typeof body.duration === 'number' ? body.duration : undefined,
        format: typeof body.format === 'string' ? body.format : undefined,
      });
    };

    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', cfg.uploadPreset);
    formData.append('folder', CLOUDINARY_DEFAULT_FOLDER);

    xhr.send(formData);
  });
}

export function formatBytesCompact(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
