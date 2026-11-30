import { readFileSync } from 'node:fs';
import { PluginResolver } from './PluginResolver.js';
import { PluginNotFoundError } from './PluginNotFoundError.js';
import { PluginManifest } from './PluginManifest.js';
import { PluginManager } from './PluginManager.js';
import type { JsonValue } from '@svgframe/core';
export class PluginLoader {
    constructor(private readonly manager: PluginManager, private readonly resolver = new PluginResolver()) {
    }
    async load(reference: string, configFile: string, options: JsonValue): Promise<string | undefined> {
        let name = reference;
        let resolved;
        try {
            resolved = this.resolver.resolve(reference, configFile);
        }
        catch (error) {
            return error instanceof PluginNotFoundError ? 'error: plugin not found: ' + reference : PluginManager.failure(name, error);
        }
        try {
            const source: unknown = JSON.parse(readFileSync(resolved.manifestFile, 'utf8'));
            name = new PluginManifest(source).name;
            const namespace: Record<string, unknown> = await import(resolved.entryUrl);
            if (!Object.hasOwn(namespace, 'default')) {
                return 'error: plugin has no default export: ' + reference;
            }
            return this.manager.activate(source, namespace.default, options, reference);
        }
        catch (error) {
            return PluginManager.failure(name, error);
        }
    }
}
