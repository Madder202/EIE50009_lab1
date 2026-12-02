import { Numbers } from '@svgframe/core';
import type { ShapeBuildContext, ShapeProvider, ShapeReadRequest } from '@svgframe/core';
import { BoxShape } from './BoxShape.js';

export class BoxProvider implements ShapeProvider {
    get name(): string {
        return 'box';
    }

    get syntax(): string {
        return 'box x y w h "label"';
    }

    create(id: string, args: readonly string[], context: ShapeBuildContext): BoxShape {
        if (args.length !== 5) {
            throw new Error('invalid parameters for box');
        }
        const x = Numbers.parse(args[0]!);
        const y = Numbers.parse(args[1]!);
        const width = Numbers.nonNegative(Numbers.parse(args[2]!));
        const height = Numbers.nonNegative(Numbers.parse(args[3]!));
        const labelX = Numbers.finite(x + width / 8);
        const labelY = Numbers.finite(y + height * (7 / 12));
        const rectangle = context.create('rect', BoxShape.rectangleId(id), [...args.slice(0, 4), '#4a90d9']);
        const label = context.create('text', BoxShape.labelId(id), [String(labelX), String(labelY), args[4]!]);
        return BoxShape.fromParts(id, [rectangle, label]);
    }

    read(request: ShapeReadRequest): BoxShape {
        if (request.tag !== 'g' || request.kind !== 'box') {
            throw new Error('expected g with data-kind="box": ' + request.id);
        }
        if (request.text.trim()) {
            throw new Error('unexpected text in box: ' + request.id);
        }
        const box = BoxShape.fromParts(request.id, request.children);
        for (const [name, value] of Object.entries(request.attributes)) {
            if (name !== 'id') {
                box.setAttribute(name, value);
            }
        }
        return box;
    }
}
