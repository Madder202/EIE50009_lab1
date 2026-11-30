import { readFileSync } from 'node:fs';
import { PluginManager } from './PluginManager.js';
import type { CodePlugin } from './CodePlugin.js';
export class CodeAssembly {
    constructor(private readonly manager: PluginManager) {
    }
    load(entries: readonly CodePlugin[]): readonly string[] {
        const errors: string[] = [];
        for (const entry of entries) {
            try {
                const manifest: unknown = JSON.parse(readFileSync(entry.manifestFile, 'utf8'));
                const error = this.manager.activate(manifest, entry.implementation, entry.options, String(entry.manifestFile));
                if (error) {
                    errors.push(error);
                }
            }
            catch (error) {
                errors.push(PluginManager.failure(String(entry.manifestFile), error));
            }
        }
        return errors;
    }
}
