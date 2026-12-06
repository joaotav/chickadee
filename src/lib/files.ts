/** Saves text as a file in the browser's downloads, as a download link would. */
export function saveFile(name: string, text: string, type = 'text/html') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = Object.assign(document.createElement('a'), { href: url, download: name });
  link.click();
  // The download has started by now, but give the browser a moment before letting go of the data.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Opens the browser's file picker for one file. Null if the person cancels. */
function pick(accept: string): Promise<File | null> {
  return new Promise((resolve) => {
    const input = Object.assign(document.createElement('input'), { type: 'file', accept });
    input.addEventListener('change', () => resolve(input.files?.[0] ?? null));
    input.addEventListener('cancel', () => resolve(null));
    input.click();
  });
}

/** Asks for a bookmarks file and reads it. Null if the person cancels. */
export const pickFile = async (): Promise<string | null> => (await pick('.html,.htm,text/html'))?.text() ?? null;

/** Asks for a picture. Null if the person cancels. */
export const pickPicture = (): Promise<File | null> => pick('image/*');
