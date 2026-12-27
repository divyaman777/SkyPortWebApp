/** For browsers without the clipboard API, and pages opened over plain http. */
function copyBySelecting(text: string): boolean {
  const field = document.createElement('textarea');
  field.value = text;
  field.readOnly = true;
  field.style.cssText = 'position:fixed;top:0;opacity:0;font-size:16px';
  // Inside an open dialog nothing else can be selected
  (document.querySelector('dialog[open]') ?? document.body).appendChild(field);
  field.select();
  field.setSelectionRange(0, text.length); // iOS ignores select()
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    field.remove();
  }
}

/** False when the browser does not allow it. */
export async function copyText(text: string): Promise<boolean> {
  if (!navigator.clipboard) return copyBySelecting(text);
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return copyBySelecting(text);
  }
}
