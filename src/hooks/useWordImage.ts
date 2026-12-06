import { useEffect, useState } from "react";
import { getImage } from "@/lib/imageStore";

const IDB_PREFIX = "idb:";

// key -> object URL of a blob loaded from IndexedDB (revoked when the photo is replaced or removed)
const objectUrls = new Map<string, string>();
const listeners = new Set<() => void>();

// Call after the stored blob for a word id was replaced or deleted
export const invalidateWordImage = (key: string): void => {
  const url = objectUrls.get(key);
  if (url) URL.revokeObjectURL(url);
  objectUrls.delete(key);
  listeners.forEach(listener => listener());
};

const loadObjectUrl = async (key: string): Promise<string | undefined> => {
  const cached = objectUrls.get(key);
  if (cached) return cached;
  try {
    const blob = await getImage(key);
    if (!blob) return undefined;
    const existing = objectUrls.get(key);
    if (existing) return existing;
    const url = URL.createObjectURL(blob);
    objectUrls.set(key, url);
    return url;
  } catch {
    return undefined;
  }
};

// Photo to show for a word: plain paths as is, "idb:<key>" from IndexedDB, "" / missing -> undefined
export const useWordImage = (word?: { image?: string }): string | undefined => {
  const image = word?.image;
  const isStored = !!image && image.startsWith(IDB_PREFIX);
  const [version, setVersion] = useState(0);
  const [stored, setStored] = useState<string | undefined>();

  useEffect(() => {
    if (!isStored) return;
    const listener = () => setVersion(v => v + 1);
    listeners.add(listener);
    return () => void listeners.delete(listener);
  }, [isStored]);

  useEffect(() => {
    if (!isStored || !image) {
      setStored(undefined);
      return;
    }
    let cancelled = false;
    loadObjectUrl(image.slice(IDB_PREFIX.length)).then(url => {
      if (!cancelled) setStored(url);
    });
    return () => {
      cancelled = true;
    };
  }, [image, isStored, version]);

  if (!image) return undefined;
  return isStored ? stored : image;
};
