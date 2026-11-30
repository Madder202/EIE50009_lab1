import type { ContainerShape } from '../domain/ContainerShape.js';
import type { SvgDocument } from '../domain/SvgDocument.js';
export interface DocumentServices {
    createGroup(id: string): ContainerShape;
    setAttribute(document: SvgDocument, id: string, attr: string, value: string): void;
}
