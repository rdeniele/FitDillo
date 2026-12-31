// expo-crypto is a native module; in tests ids come from Node's own generator.
jest.mock('expo-crypto', () => ({
  randomUUID: () => jest.requireActual<typeof import('crypto')>('crypto').randomUUID(),
}));

// Isolate press feedback from Reanimated's native CSS event registration in Jest.
jest.mock('react-native-worklets', () => jest.requireActual('react-native-worklets/src/mock'));
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: {
    View: jest.requireActual('react-native').View,
    createAnimatedComponent: (component: unknown) => component,
  },
  useReducedMotion: () => false,
  useSharedValue: (v: number) => ({
    get: () => v,
    set: (n: number) => {
      v = n;
    },
  }),
  useAnimatedStyle: (fn: () => unknown) => fn(),
  withSpring: (n: number) => n,
  withTiming: (n: number) => n,
}));

jest.mock('react-native-gesture-handler', () => ({
  GestureHandlerRootView: jest.requireActual('react-native').View,
  GestureDetector: ({ children }: { children: unknown }) => children,
  usePanGesture: () => ({}),
}));
