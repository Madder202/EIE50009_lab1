import { readFileSync } from 'node:fs';
import type { JsonValue } from '@svgframe/core';
import { FrozenOptions } from './FrozenOptions.js';
export interface PluginConfigEntry {
    readonly module: string;
    readonly enabled: boolean;
    readonly options: JsonValue;
}
export class PluginConfig {
    static read(path: string, optional = false): readonly PluginConfigEntry[] {
        let text: string;
        try {
            text = readFileSync(path, 'utf8');
        }
        catch (error) {
            if (optional && (error as NodeJS.ErrnoException).code === 'ENOENT') {
                return Object.freeze([]);
            }
            throw new Error('invalid plugin config');
        }
        try {
            const config: unknown = JSON.parse(text);
            if (!config || typeof config !== 'object' || Array.isArray(config)) {
                throw new Error();
            }
            const data = config as Record<string, unknown>;
            if (Object.keys(data).some(key => key !== 'plugins') || !Array.isArray(data.plugins)) {
                throw new Error();
            }
            return Object.freeze(data.plugins.map((item: unknown) => {
                if (!item || typeof item !== 'object' || Array.isArray(item)) {
                    throw new Error();
                }
                const entry = item as Record<string, unknown>;
                if (Object.keys(entry).some(key => !['module', 'enabled', 'options'].includes(key))) {
                    throw new Error();
                }
                if (typeof entry.module !== 'string' || !entry.module.trim() || entry.module !== entry.module.trim() || /[\r\n]/.test(entry.module)) {
                    throw new Error();
                }
                if (entry.enabled !== undefined && typeof entry.enabled !== 'boolean') {
                    throw new Error();
                }
                return Object.freeze({ module: entry.module, enabled: entry.enabled !== false, options: FrozenOptions.copy(entry.options === undefined ? {} : entry.options) });
            }));
        }
        catch {
            throw new Error('invalid plugin config');
        }
    }
}
