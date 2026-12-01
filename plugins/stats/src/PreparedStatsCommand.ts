import type { PreparedCommand, CommandContext } from '@svgframe/core';
import { ShapeStatistics } from './ShapeStatistics.js';
export class PreparedStatsCommand implements PreparedCommand {
    constructor(private readonly format: (statistics: ShapeStatistics) => string) {}
    execute(context: CommandContext): string {
        return this.format(new ShapeStatistics(context.document().tree()));
    }
}
