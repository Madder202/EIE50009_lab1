import type { Plugin, PluginActivationContext } from '@svgframe/core';
import { SampleCommand } from './SampleCommand.js';
export class TypedPlugin implements Plugin {
    #context: PluginActivationContext | undefined;
    activate(context: PluginActivationContext): void {
        this.#context = context;
        context.command(new SampleCommand('typed-example', 'query', () => ({ execute: () => 'typed' })));
    }
    registerLate(): void {
        this.#context!.command(new SampleCommand('late-typed', 'query', () => ({ execute: () => 'late' })));
    }
}
