// Pictures handed from one screen to the next in memory, never stored or synced: the label cut from the
// camera picture, for the reader on the scan screen. Gone after a reload; the scan then reads the whole photo.
const store = new Map<string, Blob>();

export const handoff = {
  put(id: string, blob: Blob) {
    store.clear(); // only the latest scan's
    store.set(id, blob);
  },
  take(id: string): Blob | undefined {
    const b = store.get(id);
    store.delete(id);
    return b;
  },
};
