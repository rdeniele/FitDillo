import { fireEvent, render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '@/design/theme';
import { MonthGrid } from './MonthGrid';

it.each(['light', 'dark'] as const)(
  'announces plans and completed sessions and changes dates in %s mode',
  async (preference) => {
    const date = new Date(2026, 11, 30);
    const onSelect = jest.fn();
    await render(
      <ThemeProvider preference={preference}>
        <MonthGrid
          date={date}
          today={date}
          onSelect={onSelect}
          data={{
            plans: [{ routineId: 'a', name: 'Push', day: '2026-12-30' }],
            sessions: [{ id: 'b', routineId: null, name: 'Other', endedAt: date.getTime() }],
          }}
        />
      </ThemeProvider>,
    );
    expect(
      screen.getByRole('button', {
        name: 'Wed, Dec 30, 2026, today, 1 planned, 1 completed',
        selected: true,
      }),
    ).toBeTruthy();
    await fireEvent.press(screen.getByTestId('date-2026-12-31'));
    expect(onSelect).toHaveBeenCalledWith(new Date(2026, 11, 31));
    await fireEvent.press(screen.getByLabelText('Next month'));
    expect(onSelect).toHaveBeenCalledWith(new Date(2027, 0, 30));
  },
);
