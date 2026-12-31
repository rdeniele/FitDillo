import { render, screen, fireEvent } from '@testing-library/react-native';
import { Disclosure } from './Disclosure';
import { Button } from './Button';
import * as motion from 'react-native-reanimated';

jest.mock('expo-router', () => ({ useFocusEffect: jest.fn() }));
jest.mock('@/lib/haptics', () => ({ hapticTick: jest.fn() }));

it('keeps a single quick actions toggle and closes on backdrop, X, or selection', async () => {
  const reduced = jest.spyOn(motion, 'useReducedMotion').mockReturnValue(true);
  const choose = jest.fn();
  try {
    await render(
      <Disclosure floating label="Quick actions">
        {(close) => (
          <Button
            label="New routine"
            onPress={() => {
              close();
              choose();
            }}
          />
        )}
      </Disclosure>,
    );
    const open = () => fireEvent.press(screen.getByLabelText('Quick actions'));
    await open();
    expect(screen.queryByText('Quick actions')).toBeNull();
    await fireEvent.press(
      screen.getByTestId('quick-actions-backdrop', { includeHiddenElements: true }),
    );
    expect(screen.queryByText('New routine')).toBeNull();
    await open();
    await fireEvent.press(screen.getByLabelText('Close quick actions'));
    expect(choose).not.toHaveBeenCalled();
    await open();
    await fireEvent.press(screen.getByText('New routine'));
    expect(choose).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('New routine')).toBeNull();
  } finally {
    reduced.mockRestore();
  }
}, 30000);
