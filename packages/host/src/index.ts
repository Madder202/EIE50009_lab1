export { Runtime } from './Runtime.js';
export { Main } from './Main.js';
export { Repl } from './Repl.js';
export { NodeDocumentStore } from './NodeDocumentStore.js';
import { Runtime } from './Runtime.js';
import type { DocumentStore } from '@svgframe/core';
export function createShapes() {
    return new Runtime().shapes;
}
export function createCodec() {
    return new Runtime().codec;
}
export function createSession(store?: DocumentStore) {
    return new Runtime(store).session;
}
export function createDispatcher() {
    return new Runtime().dispatcher;
}
