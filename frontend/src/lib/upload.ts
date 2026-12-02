/**
 * PUT a blob to a presigned S3 URL with upload progress. fetch() cannot report
 * request progress, so this one call intentionally uses XMLHttpRequest.
 */
export function putToPresignedUrl(
  url: string,
  file: Blob,
  onProgress?: (percent: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open('PUT', url, true);
    request.setRequestHeader('Content-Type', file.type || 'image/jpeg');

    request.upload.onprogress = (event) => {
      if (!event.lengthComputable) return;
      onProgress?.(Math.round((event.loaded / event.total) * 100));
    };

    request.onload = () => {
      if (request.status >= 200 && request.status < 300) {
        onProgress?.(100);
        resolve();
        return;
      }
      reject(new Error(`Upload failed (${request.status}).`));
    };
    request.onerror = () => reject(new Error('Upload failed. Check your connection.'));
    request.onabort = () => reject(new Error('Upload cancelled.'));

    request.send(file);
  });
}
