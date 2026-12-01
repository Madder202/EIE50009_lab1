import type { Command, CommandToken, PreparedCommand } from '@svgframe/core';
import type { ShapeStatistics } from './ShapeStatistics.js';
import { PreparedStatsCommand } from './PreparedStatsCommand.js';
export class StatsCommand implements Command {
    constructor(private readonly format: (statistics: ShapeStatistics) => string) {}
    get name(): string { return 'stats'; }
    get syntax(): string { return 'stats'; }
    get effect(): 'query' { return 'query'; }
    get requiresDocument(): boolean { return true; }
    prepare(tokens: readonly CommandToken[]): PreparedCommand {
        if (tokens.length !== 0) throw new Error('usage: stats');
        return new PreparedStatsCommand(this.format);
    }
}
