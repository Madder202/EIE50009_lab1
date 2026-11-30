import { BuiltinShapeProvider } from './BuiltinShapeProvider.js';
import { TextShape } from '../domain/TextShape.js';
import { Numbers } from '@svgframe/core';
import type { ShapeProvider } from '@svgframe/core';
export class TextDefinition extends BuiltinShapeProvider {
    get name(): string {
        return 'text';
    }
    get syntax(): string {
        return 'text x y "content"';
    }
    fromSvg(id: string, text: string): TextShape {
        return new TextShape(id, 0, 0, text);
    }
    create(id: string, args: readonly string[]): TextShape {
        if (args.length !== 3) {
            throw new Error('invalid parameters for TextShape');
        }
        const shape = new TextShape(id, Numbers.parse(args[0]!), Numbers.parse(args[1]!), args[2]!);
        return shape;
    }
}
