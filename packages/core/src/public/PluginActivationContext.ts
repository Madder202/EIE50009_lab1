import type { RegistrationContext } from './RegistrationContext.js';
import type { JsonValue } from './JsonValue.js';
export interface PluginActivationContext extends RegistrationContext {
    readonly options: JsonValue;
}
