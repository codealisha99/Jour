/**
 * Minimal in-memory R2Bucket shim for Vitest API integration tests.
 */
export function createTestR2(): R2Bucket {
  const store = new Map<string, { data: Uint8Array; contentType?: string }>();

  return {
    async put(key: string, value: ArrayBuffer | ArrayBufferView | ReadableStream | string | Blob, options?: R2PutOptions) {
      let bytes: Uint8Array;
      if (value instanceof ArrayBuffer) {
        bytes = new Uint8Array(value);
      } else if (ArrayBuffer.isView(value)) {
        bytes = new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
      } else if (typeof value === 'string') {
        bytes = new TextEncoder().encode(value);
      } else if (value instanceof ReadableStream) {
        const reader = value.getReader();
        const chunks: Uint8Array[] = [];
        let total = 0;
        while (true) {
          const { done, value: chunk } = await reader.read();
          if (done) break;
          const arr = chunk instanceof Uint8Array ? chunk : new Uint8Array(chunk);
          chunks.push(arr);
          total += arr.byteLength;
        }
        bytes = new Uint8Array(total);
        let offset = 0;
        for (const c of chunks) {
          bytes.set(c, offset);
          offset += c.byteLength;
        }
      } else {
        bytes = new Uint8Array(await (value as Blob).arrayBuffer());
      }
      const httpMetadata = options?.httpMetadata as { contentType?: string } | undefined;
      store.set(key, { data: bytes, contentType: httpMetadata?.contentType });
      return {
        key,
        size: bytes.byteLength,
        etag: 'test-etag',
        version: 'v1',
        uploaded: new Date(),
      } as unknown as R2Object;
    },
    async head(key: string) {
      const entry = store.get(key);
      if (!entry) return null;
      return {
        key,
        size: entry.data.byteLength,
        etag: 'test-etag',
        version: 'v1',
        uploaded: new Date(),
      } as unknown as R2Object;
    },
    async get(key: string) {
      const entry = store.get(key);
      if (!entry) return null;
      return {
        key,
        size: entry.data.byteLength,
        body: new Blob([entry.data]).stream(),
        httpMetadata: { contentType: entry.contentType },
      } as unknown as R2ObjectBody;
    },
    async delete(keys: string | string[]) {
      const list = Array.isArray(keys) ? keys : [keys];
      for (const k of list) store.delete(k);
    },
  } as unknown as R2Bucket;
}
