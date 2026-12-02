import type { Plugin, PluginActivationContext } from '@svgframe/core';
import { BoxAttributes } from './BoxAttributes.js';
import { BoxProvider } from './BoxProvider.js';
import { BoxTypeLabel } from './BoxTypeLabel.js';

export class BoxPlugin implements Plugin {
    activate(context: PluginActivationContext): void {
        context.shape(new BoxProvider());
        context.attribute(new BoxAttributes());
        context.decorator(new BoxTypeLabel());
    }
}
