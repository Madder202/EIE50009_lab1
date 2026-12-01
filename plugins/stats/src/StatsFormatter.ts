import type { ShapeStatistics } from './ShapeStatistics.js';
export class StatsFormatter {
    format(result: ShapeStatistics): string {
        return [...result.entries().map(([type,count]) => `${type}: ${count}`),
            `(total ${result.leafCount}, containers ${result.containerCount})`].join('  ');
    }
}
