import { mkdirSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { resolve, join, dirname, relative } from 'node:path';
export class PluginWorkspace {
    readonly #root: string;
    constructor() {
        mkdirSync(resolve('.phase2-work'), { recursive: true });
        this.#root = mkdtempSync(resolve('.phase2-work/plugins-'));
    }
    get root(): string {
        return this.#root;
    }
    package(key: string, source: string, contributes: unknown = {}, extra: Record<string, unknown> = {}) {
        const dir = join(this.#root, key);
        mkdirSync(dir, { recursive: true });
        const manifest = join(dir, 'package.json'), entry = join(dir, 'index.mjs');
        writeFileSync(manifest, JSON.stringify({ name: key.replaceAll(' ', '-'), private: true, type: 'module', main: './index.mjs', contributes, ...extra }));
        writeFileSync(entry, source);
        return { dir, manifest, entry, ref: './' + relative(this.#root, dir).replaceAll('\\', '/') };
    }
    config(plugins: unknown, file = 'plugins.config.json'): string {
        const path = join(this.#root, file);
        mkdirSync(dirname(path), { recursive: true });
        writeFileSync(path, JSON.stringify({ plugins }));
        return path;
    }
    close(): void {
        const diff = relative(resolve('.phase2-work'), this.#root);
        if (!diff || diff.startsWith('..')) {
            throw new Error('unsafe test cleanup');
        }
        rmSync(this.#root, { recursive: true, force: true });
    }
}
