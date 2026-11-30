import type { ShapeView } from '../domain/ShapeView.js';
export interface DocumentSnapshot {
    readonly width: number;
    readonly height: number;
    readonly nodes: readonly ShapeView[];
}
