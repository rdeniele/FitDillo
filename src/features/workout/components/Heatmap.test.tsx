import { fireEvent, render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '@/design/theme';
import { Heatmap } from './Heatmap';

describe('muscle activity map', () => {
  it.each(['light', 'dark'] as const)(
    'zooms and resets using labeled controls in %s mode',
    async (preference) => {
      await render(
        <ThemeProvider preference={preference}>
          <Heatmap
            now={3600000}
            rows={[{ muscle: 'chest', endedAt: 0, direct: 8, supporting: 1 }]}
          />
        </ThemeProvider>,
      );
      expect(screen.getByText('8+ main sets in 24 hours')).toBeTruthy();
      await fireEvent.press(screen.getByRole('button', { name: 'Chest' }));
      expect(screen.getByText('Chest · 1 hour ago')).toBeTruthy();
      expect(screen.getByText('8 main sets · 1 supporting set in 7 days')).toBeTruthy();
      expect(screen.queryByText('Back')).toBeNull();
      await fireEvent.press(screen.getByRole('button', { name: 'Show full body' }));
      expect(screen.getByText('Back')).toBeTruthy();
    },
  );
  it('explains the empty map without assigning recovery', async () => {
    await render(<Heatmap now={0} rows={[]} />);
    expect(screen.getByText(/No muscle activity logged/)).toBeTruthy();
    expect(screen.queryByText('Under 24 hours')).toBeNull();
  });
});
