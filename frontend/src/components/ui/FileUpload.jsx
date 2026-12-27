import { useEffect, useState } from 'react';
import { Upload, X } from 'lucide-react';

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export function FileUpload({
  id = 'file-upload',
  label,
  accept = 'image/jpeg,image/png,image/webp',
  maxSizeMb = 5,
  onFileSelect,
  error: externalError,
}) {
  const [preview, setPreview] = useState(null);
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  function handleFile(file) {
    if (!file) return;
    if (!ALLOWED_TYPES.has(file.type)) {
      setError('Only JPEG, PNG, or WebP images are allowed');
      return;
    }
    if (file.size > maxSizeMb * 1024 * 1024) {
      setError(`File must be smaller than ${maxSizeMb} MB`);
      return;
    }
    setError('');
    setFileName(file.name);
    setPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
    onFileSelect?.(file);
  }

  function clearFile() {
    if (preview) URL.revokeObjectURL(preview);
    setPreview(null);
    setFileName('');
    setError('');
    onFileSelect?.(null);
  }

  const displayError = externalError || error;

  return (
    <div className="flex flex-col gap-2">
      {label && (
        <label htmlFor={id} className="text-sm font-medium text-[var(--color-charcoal)]">
          {label}
        </label>
      )}
      <label
        htmlFor={id}
        className="flex min-h-[112px] cursor-pointer flex-col items-center justify-center rounded-[4px] border border-dashed border-[var(--color-edge)] bg-[var(--color-paper)] p-4 text-center hover:bg-[var(--color-sage)]/40"
      >
        <Upload className="h-5 w-5 text-[var(--color-forest)]" aria-hidden="true" />
        <span className="mt-2 text-sm text-[var(--color-charcoal)]">
          {fileName || 'Click to upload or capture photo'}
        </span>
        <span className="mt-0.5 text-xs text-[var(--color-muted)]">
          Max {maxSizeMb} MB
        </span>
        <input
          id={id}
          type="file"
          accept={accept}
          capture="environment"
          className="sr-only"
          onChange={(e) => handleFile(e.target.files?.[0])}
        />
      </label>

      {preview && (
        <div className="relative inline-block w-32">
          <img
            src={preview}
            alt="Selected preview"
            className="h-24 w-32 rounded-[4px] border border-[var(--color-stone)] object-cover"
          />
          <button
            type="button"
            onClick={clearFile}
            aria-label="Remove file"
            className="absolute -right-2 -top-2 rounded-full bg-[var(--color-charcoal)] p-1 text-white"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}

      {displayError && (
        <p role="alert" className="text-xs font-medium text-[var(--color-danger)]">
          {displayError}
        </p>
      )}
    </div>
  );
}
