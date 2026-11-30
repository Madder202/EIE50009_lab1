/** Synchronous extensions must not leave a rejected Promise unobserved. */
export class SyncContract {
    static isPromise(value: unknown): boolean {
        if (value && typeof (value as {
            then?: unknown;
        }).then === 'function') {
            void Promise.resolve(value).catch(() => undefined);
            return true;
        }
        return false;
    }
}
