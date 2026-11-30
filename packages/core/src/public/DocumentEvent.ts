import type { DocumentSnapshot } from './DocumentSnapshot.js';
export interface DocumentEvent {
    readonly sequence: number;
    readonly type: 'init' | 'read' | 'save' | 'canvas' | 'edit' | 'undo' | 'redo';
    readonly before: DocumentSnapshot | null;
    readonly after: DocumentSnapshot;
}
