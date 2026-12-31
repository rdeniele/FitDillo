import { SETTING_KEYS } from './settingsRepo';

export const MODULE_IDS = [
  'workouts',
  'nutrition',
  'schedule',
  'challenges',
  'recommendations',
] as const;
export type ModuleId = (typeof MODULE_IDS)[number];

export type TabId = 'today' | 'train' | 'food' | 'schedule' | 'profile';

export interface ModuleDefinition {
  id: ModuleId;
  label: string;
  /** Foundational modules cannot be switched off. */
  foundational: boolean;
  /**
   * False until the module is actually built. Unavailable modules are never shown, so the
   * interface has no controls that lead nowhere.
   */
  available: boolean;
  /** The primary destination this module adds, if any. */
  tab?: TabId;
}

export const MODULES: Record<ModuleId, ModuleDefinition> = {
  workouts: {
    id: 'workouts',
    label: 'Workout tracking',
    foundational: true,
    available: true,
    tab: 'train',
  },
  nutrition: {
    id: 'nutrition',
    label: 'Nutrition tracking',
    foundational: false,
    available: false,
    tab: 'food',
  },
  schedule: {
    id: 'schedule',
    label: 'Scheduling',
    foundational: false,
    available: false,
    tab: 'schedule',
  },
  challenges: {
    id: 'challenges',
    label: 'Transformation challenges',
    foundational: false,
    available: false,
  },
  recommendations: {
    id: 'recommendations',
    label: 'Personalized recommendations',
    foundational: false,
    available: false,
  },
};

/**
 * Modules that are built and switched on. Turning a module off only hides it: this
 * function reads a preference and no data is ever deleted as a result.
 */
export function enabledModules(settings: Readonly<Record<string, string>>): ModuleId[] {
  return MODULE_IDS.filter((id) => {
    const module = MODULES[id];
    if (!module.available) return false;
    return module.foundational || settings[SETTING_KEYS.module(id)] !== 'off';
  });
}

const TAB_ORDER: readonly TabId[] = ['today', 'train', 'food', 'schedule', 'profile'];

/** Primary destinations for the enabled modules. Today and Profile are always present. */
export function visibleTabs(enabled: readonly ModuleId[]): TabId[] {
  const moduleTabs = new Set(enabled.map((id) => MODULES[id].tab));
  return TAB_ORDER.filter((tab) => tab === 'today' || tab === 'profile' || moduleTabs.has(tab));
}
