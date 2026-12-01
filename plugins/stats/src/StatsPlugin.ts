import type { Plugin, PluginActivationContext } from '@svgframe/core';
import { StatsCommand } from './StatsCommand.js';
import { StatsFormatter } from './StatsFormatter.js';
export class StatsPlugin implements Plugin {
    activate(context: PluginActivationContext): void {
        const formatter = new StatsFormatter();
        context.command(new StatsCommand(result => formatter.format(result)));
    }
}
