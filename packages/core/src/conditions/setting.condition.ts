import type { GwConditionFactory } from '../extension-registry/manifest-types.ts';
import { GW_SETTINGS_CONTEXT } from '../settings/settings.ts';
import { select } from '../state/observable.ts';

/**
 * True while a setting has a given value: `{ alias: 'Gw.Condition.Setting', key: 'advanced.shout', value: true }`.
 * It fails (and so stays false) when no setting has that key.
 */
const settingCondition: GwConditionFactory = ({ consume, config }) =>
	select(consume(GW_SETTINGS_CONTEXT).observe(String(config.key)), (value) => value === config.value);

export default settingCondition;
