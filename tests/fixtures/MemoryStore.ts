import type { DocumentStore } from '@svgframe/core';
export class MemoryStore implements DocumentStore {
    #files = new Map<string, string>();
    #fail = false;
    failWrites(): void {
        this.#fail = true;
    }
    read(path: string): string {
        const result = this.#files.get(path);
        if (result === undefined) {
            throw new Error('missing file');
        }
        return result;
    }
    write(path: string, source: string): void {
        if (this.#fail) {
            throw new Error('write fault');
        }
        this.#files.set(path, source);
    }
}
