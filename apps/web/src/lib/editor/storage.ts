import { del, get, set } from 'idb-keyval'
import type { EditorDoc } from './types'

export interface SavedEditorState {
  doc: EditorDoc
  savedAt: number
}

export function editorStorageKey(storageKey: string): string {
  return `barengbooth.editor.${storageKey}`
}

export async function loadEditorState(storageKey: string): Promise<SavedEditorState | null> {
  try {
    const saved = await get<SavedEditorState>(editorStorageKey(storageKey))
    if (!saved || typeof saved !== 'object' || !saved.doc) return null
    return saved
  } catch {
    return null
  }
}

export async function saveEditorState(storageKey: string, doc: EditorDoc): Promise<void> {
  try {
    await set(editorStorageKey(storageKey), { doc, savedAt: Date.now() } satisfies SavedEditorState)
  } catch {
    // Penyimpanan browser bisa penuh atau diblokir mode privat; editor tetap jalan tanpa autosave.
  }
}

export async function clearEditorState(storageKey: string): Promise<void> {
  try {
    await del(editorStorageKey(storageKey))
  } catch {
    // abaikan
  }
}
