import type { Pass } from '../../results/passTypes.ts'

const databaseName = 'state-bench'
const databaseVersion = 1
const storeName = 'datasets'
const deviceKey = 'this-device'

function errorOf(error: DOMException | null, fallback: string) {
  return error ?? new Error(fallback)
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, databaseVersion)
    request.onupgradeneeded = () => {
      request.result.createObjectStore(storeName)
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(errorOf(request.error, 'IndexedDB did not open'))
    request.onblocked = () => reject(new Error('IndexedDB is blocked by another tab of this site'))
  })
}

async function withStore<Result>(
  mode: IDBTransactionMode,
  work: (store: IDBObjectStore) => IDBRequest<Result>,
): Promise<Result> {
  const database = await openDatabase()
  try {
    return await new Promise<Result>((resolve, reject) => {
      const transaction = database.transaction(storeName, mode)
      const request = work(transaction.objectStore(storeName))
      transaction.oncomplete = () => resolve(request.result)
      transaction.onerror = () => reject(errorOf(transaction.error, 'IndexedDB failed'))
      transaction.onabort = () => reject(errorOf(transaction.error, 'IndexedDB aborted the write'))
    })
  } finally {
    database.close()
  }
}

export async function readStoredDevicePass(): Promise<unknown> {
  const stored: unknown = await withStore('readonly', (store) => store.get(deviceKey))
  return stored ?? null
}

export async function storeDevicePass(pass: Pass) {
  await withStore('readwrite', (store) => store.put(pass, deviceKey))
}

export async function removeStoredDevicePass() {
  await withStore('readwrite', (store) => store.delete(deviceKey))
}
