import { fireEvent, render, screen } from '@testing-library/react-native';

import { ThemeProvider } from '@/design/theme';
import { darkTheme, lightTheme } from '@/design/tokens';

import { Button } from './Button';
import { Meter } from './Feedback';
import { Chip } from './Chip';

describe('Button', () => {
  it('keeps review, cancellation and a completed hold separate', async () => {
    const tap = jest.fn(),
      hold = jest.fn();
    await render(<Button label="Finish" onPress={tap} onHold={hold} />);
    const button = screen.getByRole('button', { name: 'Finish' });
    await fireEvent(button, 'pressIn', {});
    await fireEvent(button, 'pressOut', {});
    expect(hold).not.toHaveBeenCalled();
    expect(tap).not.toHaveBeenCalled();
    await fireEvent.press(button);
    expect(tap).toHaveBeenCalledTimes(1);
    expect(hold).not.toHaveBeenCalled();
    await fireEvent(button, 'longPress', {});
    expect(hold).toHaveBeenCalledTimes(1);
    expect(tap).toHaveBeenCalledTimes(1);
  });

  it('is announced by its label and runs its action when pressed', async () => {
    const onPress = jest.fn();
    await render(<Button label="Start workout" onPress={onPress} variant="primary" />);

    const button = screen.getByRole('button', { name: 'Start workout' });
    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('does nothing and reports itself disabled when disabled', async () => {
    const onPress = jest.fn();
    await render(<Button label="Save" onPress={onPress} disabled />);

    const button = screen.getByRole('button', { name: 'Save' });
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
    expect(button).toBeDisabled();
  });

  it('hides its label and blocks presses while loading', async () => {
    const onPress = jest.fn();
    await render(<Button label="Save" onPress={onPress} loading />);

    expect(screen.queryByText('Save')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(onPress).not.toHaveBeenCalled();
  });

  it('draws the primary action in mango with pine text in both themes', async () => {
    for (const [preference, theme] of [
      ['light', lightTheme],
      ['dark', darkTheme],
    ] as const) {
      const view = await render(
        <ThemeProvider preference={preference}>
          <Button label="Go" onPress={jest.fn()} variant="primary" />
        </ThemeProvider>,
      );
      expect(screen.getByRole('button', { name: 'Go' })).toHaveStyle({
        backgroundColor: theme.colors.highlight,
      });
      expect(screen.getByText('Go')).toHaveStyle({ color: theme.colors.onHighlight });
      await view.unmount();
    }
  });
});

it.each([
  [1.4, 100],
  [-1, 0],
  [NaN, 0],
  [0.425, 43],
])('bounds progress for %s', async (fraction, now) => {
  await render(<Meter label="Protein" fraction={fraction} />);
  expect(screen.getByRole('progressbar', { name: 'Protein' }).props.accessibilityValue.now).toBe(
    now,
  );
});
describe('Chip', () => {
  it('reports whether it is selected, not only by color', async () => {
    const onPress = jest.fn();
    const view = await render(<Chip label="Barbell" selected={false} onPress={onPress} />);
    expect(screen.getByRole('button', { name: 'Barbell' })).not.toBeSelected();

    await view.rerender(<Chip label="Barbell" selected onPress={onPress} />);
    expect(screen.getByRole('button', { name: 'Barbell' })).toBeSelected();

    await fireEvent.press(screen.getByRole('button', { name: 'Barbell' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
