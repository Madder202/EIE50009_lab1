import { BuiltinShapeProvider } from './BuiltinShapeProvider.js';
import { Group } from '../domain/Group.js';
import type { ShapeProvider } from '@svgframe/core';
export class GroupDefinition extends BuiltinShapeProvider {
    get name(): string {
        return 'g';
    }
    get syntax(): string {
        return 'g';
    }
    fromSvg(id: string, text: string): Group {
        if (text.trim()) {
            throw new Error('unexpected text content');
        }
        return new Group(id);
    }
    create(id: string, args: readonly string[]): Group {
        if (args.length !== 0) {
            throw new Error('invalid parameters for Group');
        }
        const shape = new Group(id);
        return shape;
    }
}
