import type { JsonValue } from '@svgframe/core';
export class FrozenOptions {
    static copy(value: unknown): JsonValue {
        return this.visit(value, new Set<object>());
    }
    private static visit(value: unknown, ancestors: Set<object>): JsonValue {
        if (value === null || typeof value === 'boolean' || typeof value === 'string') {
            return value;
        }
        if (typeof value === 'number' && Number.isFinite(value)) {
            return value;
        }
        if (typeof value !== 'object' || value === null || ancestors.has(value)) {
            throw new Error('options must be JSON');
        }
        ancestors.add(value);
        try {
            if (Array.isArray(value)) {
                if (Object.keys(value).length !== value.length || Object.keys(value).some((key, index) => key !== String(index)) || Object.getOwnPropertySymbols(value).length > 0) {
                    throw new Error('options must be JSON');
                }
                return Object.freeze(value.map(item => this.visit(item, ancestors)));
            }
            if (![Object.prototype, null].includes(Object.getPrototypeOf(value)) || Object.getOwnPropertySymbols(value).length) {
                throw new Error('options must be JSON');
            }
            return Object.freeze(Object.fromEntries(Object.entries(value).map(([key, item]) => [key, this.visit(item, ancestors)])));
        }
        finally {
            ancestors.delete(value);
        }
    }
}
