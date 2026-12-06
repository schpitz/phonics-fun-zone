// Tiny IndexedDB wrapper for photos uploaded in the admin panel (stored on this device only).
// db "abc-fun-images", object store "images", key = word id, value = Blob.

const DB_NAME = "abc-fun-images";
const STORE = "images";

const openDb = (): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is not available"));
      return;
    }
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

const run = async <T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const request = action(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(request.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
};

export const putImage = (key: string, blob: Blob): Promise<IDBValidKey> => run("readwrite", store => store.put(blob, key));

export const getImage = async (key: string): Promise<Blob | undefined> => {
  const value = await run<unknown>("readonly", store => store.get(key));
  return value instanceof Blob ? value : undefined;
};

export const deleteImage = (key: string): Promise<undefined> => run("readwrite", store => store.delete(key));

// Center-crop to a square and resize to size x size; webp at 0.8 (jpeg when webp encoding is unsupported)
export const resizeToSquareBlob = async (file: Blob, size = 256): Promise<Blob> => {
  const bitmap = await createImageBitmap(file);
  try {
    const side = Math.min(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas is not available");
    ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size);
    const toBlob = (type: string) => new Promise<Blob | null>(resolve => canvas.toBlob(resolve, type, 0.8));
    const webp = await toBlob("image/webp");
    if (webp && webp.type === "image/webp") return webp;
    const jpeg = await toBlob("image/jpeg");
    if (!jpeg) throw new Error("Could not encode the image");
    return jpeg;
  } finally {
    bitmap.close();
  }
};
