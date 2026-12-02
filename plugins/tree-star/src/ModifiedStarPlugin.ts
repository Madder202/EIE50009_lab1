import type { Plugin, PluginActivationContext } from '@svgframe/core';
import { ModifiedStar } from './ModifiedStar.js';

export class ModifiedStarPlugin implements Plugin {
    activate(context: PluginActivationContext): void {
        context.decorator(new ModifiedStar());
    }
}
