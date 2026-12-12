// The public core API. Extension packages import from '@gewrit/core' only.
export { State } from './state/state.ts';
export type { Observer, SubscribeOptions, Unsubscribe } from './state/state.ts';
export { loadConfig } from './config/config.ts';
export type { GewritConfig } from './config/config.ts';
export { GwAppElement } from './shell/app.element.ts';
