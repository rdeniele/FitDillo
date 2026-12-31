import { MODULES, enabledModules, visibleTabs, type ModuleId } from './modules';
import { SETTING_KEYS } from './settingsRepo';

describe('enabledModules', () => {
  it('always includes workout tracking, even if a setting tries to switch it off', () => {
    expect(enabledModules({})).toContain('workouts');
    expect(enabledModules({ [SETTING_KEYS.module('workouts')]: 'off' })).toContain('workouts');
  });

  it('never exposes a module that has not been built', () => {
    const unbuilt = (Object.keys(MODULES) as ModuleId[]).filter((id) => !MODULES[id].available);
    const allOn = Object.fromEntries(unbuilt.map((id) => [SETTING_KEYS.module(id), 'on']));
    expect(enabledModules(allOn).filter((id) => unbuilt.includes(id))).toEqual([]);
  });
});

describe('visibleTabs', () => {
  it('shows Today, Train and Profile for the workout module alone', () => {
    expect(visibleTabs(['workouts'])).toEqual(['today', 'train', 'profile']);
  });

  it('adds destinations in a fixed order as modules are enabled', () => {
    expect(visibleTabs(['schedule', 'workouts', 'nutrition'])).toEqual([
      'today',
      'train',
      'food',
      'schedule',
      'profile',
    ]);
  });

  it('keeps Today and Profile when a module contributes no tab', () => {
    expect(visibleTabs(['challenges'])).toEqual(['today', 'profile']);
  });
});
