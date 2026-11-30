import type { ShapeProvider } from './ShapeProvider.js';
import type { Command } from './Command.js';
import type { AttributeHandler } from './AttributeHandler.js';
import type { TreeDecorator } from './TreeDecorator.js';
export interface RegistrationContext {
    shape(value: ShapeProvider): void;
    command(value: Command): void;
    attribute(value: AttributeHandler): void;
    decorator(value: TreeDecorator): void;
}
