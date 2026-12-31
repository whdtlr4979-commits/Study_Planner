/** IndexedDB를 이름과 값만 있는 단순한 저장소로 쓴다 */
export function openStore(dbName: string, storeName: string) {
  let opening: Promise<IDBDatabase> | undefined
  const open = () => (opening ??= new Promise<IDBDatabase>((ok, fail) => {
    const r = indexedDB.open(dbName, 1)
    r.onupgradeneeded = () => r.result.createObjectStore(storeName)
    r.onsuccess = () => {
      // 브라우저가 연결을 끊으면 다음에 다시 연다
      r.result.onclose = () => { opening = undefined }
      ok(r.result)
    }
    r.onerror = () => { opening = undefined; fail(r.error) }
  }))
  return async function run<T>(mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
    const tx = (await open()).transaction(storeName, mode)
    const req = work(tx.objectStore(storeName))
    return new Promise((ok, fail) => {
      tx.oncomplete = () => ok(req ? req.result : undefined)
      tx.onerror = tx.onabort = () => fail(tx.error)
    })
  }
}
