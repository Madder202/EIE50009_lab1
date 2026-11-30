import type { PluginActivationContext } from './PluginActivationContext.js';
export interface Plugin {
    activate(context: PluginActivationContext): void;
}
export type PluginDefinition = Plugin | (new () => Plugin);
