/** Lets the browser save a file to the user's computer. */
export function downloadBlob(fileName: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  // Give the browser a moment to start the download before the link is freed.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Lets the browser save a text file to the user's computer. */
export function downloadText(fileName: string, text: string, mimeType = 'application/json'): void {
  downloadBlob(fileName, new Blob([text], { type: mimeType }));
}
