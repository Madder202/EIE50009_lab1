import type { ShapeView } from '../domain/ShapeView.js';
export interface TreeLine {
    readonly root: boolean;
    readonly node?: ShapeView | undefined;
}
