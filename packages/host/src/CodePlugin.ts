import type { JsonValue, PluginDefinition } from '@svgframe/core';
/** Code assembly keeps the real package.json as the declaration source. */
export class CodePlugin {
    constructor(private readonly file: string | URL, private readonly definition: PluginDefinition, private readonly settings: JsonValue = {}) {
    }
    get manifestFile(): string | URL {
        return this.file;
    }
    get implementation(): PluginDefinition {
        return this.definition;
    }
    get options(): JsonValue {
        return this.settings;
    }
}
