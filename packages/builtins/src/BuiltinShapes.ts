import { RectangleDefinition } from './shapes/RectangleDefinition.js';
import { CircleDefinition } from './shapes/CircleDefinition.js';
import { EllipseDefinition } from './shapes/EllipseDefinition.js';
import { LineDefinition } from './shapes/LineDefinition.js';
import { TextDefinition } from './shapes/TextDefinition.js';
import { GroupDefinition } from './shapes/GroupDefinition.js';
import type { RegistrationContext } from '@svgframe/core';
export class BuiltinShapes {
    static register(context: RegistrationContext): void {
        context.shape(new RectangleDefinition());
        context.shape(new CircleDefinition());
        context.shape(new EllipseDefinition());
        context.shape(new LineDefinition());
        context.shape(new TextDefinition());
        context.shape(new GroupDefinition());
    }
}
