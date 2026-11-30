import { resolve } from 'node:path';
import { PluginConfig } from './PluginConfig.js';
import { PluginLoader } from './PluginLoader.js';
import { PluginManager } from './PluginManager.js';
export class ConfigAssembly {
    readonly #loader: PluginLoader;
    constructor(manager: PluginManager) {
        this.#loader = new PluginLoader(manager);
    }
    async load(file: string, optional = false): Promise<readonly string[]> {
        const path = resolve(file);
        let entries;
        try {
            entries = PluginConfig.read(path, optional);
        }
        catch {
            return ['error: invalid plugin config'];
        }
        const errors: string[] = [];
        for (const entry of entries) {
            if (!entry.enabled) {
                continue;
            }
            const error = await this.#loader.load(entry.module, path, entry.options);
            if (error) {
                errors.push(error);
            }
        }
        return errors;
    }
}
