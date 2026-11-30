import { BuiltinShapeProvider } from './BuiltinShapeProvider.js';
import { Line } from '../domain/Line.js';
import { Numbers } from '@svgframe/core';
import type { ShapeProvider } from '@svgframe/core';
export class LineDefinition extends BuiltinShapeProvider {
    get name(): string {
        return 'line';
    }
    get syntax(): string {
        return 'line x1 y1 x2 y2 [stroke]';
    }
    fromSvg(id: string, text: string): Line {
        if (text.trim()) {
            throw new Error('unexpected text content');
        }
        return new Line(id, 0, 0, 0, 0);
    }
    create(id: string, args: readonly string[]): Line {
        if (args.length < 4 || args.length > 5) {
            throw new Error('invalid parameters for Line');
        }
        const shape = new Line(id, Numbers.parse(args[0]!), Numbers.parse(args[1]!), Numbers.parse(args[2]!), Numbers.parse(args[3]!));
        if (args[4] !== undefined) {
            shape.setAttribute('stroke', args[4]);
        }
        return shape;
    }
}
