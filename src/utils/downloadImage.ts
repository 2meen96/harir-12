/**
 * Reliably downloads an image (Base64 data URL, Blob URL, or HTTP URL)
 * inside an iframe environment without using window.open.
 */
export async function downloadResultImage(
  imageUrl: string | null | undefined,
  filenamePrefix: string = 'aesthetic-result'
): Promise<void> {
  if (!imageUrl) return;

  const timestamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  let extension = 'png';

  try {
    let blobUrl: string;
    let shouldRevoke = false;

    if (imageUrl.startsWith('data:')) {
      const mimeMatch = imageUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,/);
      const mimeType = mimeMatch ? mimeMatch[1] : 'image/png';
      if (mimeType.includes('jpeg') || mimeType.includes('jpg')) {
        extension = 'jpg';
      } else if (mimeType.includes('webp')) {
        extension = 'webp';
      }

      const base64Data = imageUrl.split(',')[1];
      if (base64Data) {
        const byteCharacters = atob(base64Data);
        const byteArrays: Uint8Array[] = [];
        const sliceSize = 1024;

        for (let offset = 0; offset < byteCharacters.length; offset += sliceSize) {
          const slice = byteCharacters.slice(offset, offset + sliceSize);
          const byteNumbers = new Array(slice.length);
          for (let i = 0; i < slice.length; i++) {
            byteNumbers[i] = slice.charCodeAt(i);
          }
          byteArrays.push(new Uint8Array(byteNumbers));
        }

        const blob = new Blob(byteArrays, { type: mimeType });
        blobUrl = URL.createObjectURL(blob);
        shouldRevoke = true;
      } else {
        blobUrl = imageUrl;
      }
    } else {
      const response = await fetch(imageUrl);
      const blob = await response.blob();
      if (blob.type.includes('jpeg') || blob.type.includes('jpg')) {
        extension = 'jpg';
      } else if (blob.type.includes('webp')) {
        extension = 'webp';
      }
      blobUrl = URL.createObjectURL(blob);
      shouldRevoke = true;
    }

    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = `${filenamePrefix}-${timestamp}.${extension}`;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    if (shouldRevoke) {
      setTimeout(() => URL.revokeObjectURL(blobUrl), 3000);
    }
  } catch (err) {
    console.error('Fallback image download:', err);
    const link = document.createElement('a');
    link.href = imageUrl;
    link.download = `${filenamePrefix}-${timestamp}.${extension}`;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
}
