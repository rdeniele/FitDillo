import { fireEvent, render, screen } from '@testing-library/react-native';
import { ShareCard } from './ShareCard';
jest.setTimeout(40000);

it('renders only selected statistics and requires opt-in to draw the saved photo', async () => {
  const photo = 'data:image/jpeg;base64,/9j/';
  await render(
    <ShareCard
      privatePhoto={photo}
      data={{
        title: 'My check-in',
        kind: 'Check-in',
        date: 'Jan 2',
        stats: [
          { label: 'Weight', value: '75 kg' },
          { label: 'Protein', value: '50 g' },
        ],
      }}
    />,
  );
  const preview = () => JSON.stringify(screen.toJSON());
  expect(preview()).not.toContain(photo);
  await fireEvent.press(screen.getByLabelText('Include private photo'));
  expect(preview()).toContain(photo);
  await fireEvent.press(screen.getByLabelText('Remove photo from card'));
  expect(preview()).not.toContain(photo);
  await fireEvent.press(screen.getByLabelText('Square'));
  expect(screen.getByLabelText('Square')).toBeChecked();
  await fireEvent.press(screen.getByLabelText('Choose stats'));
  await fireEvent.press(screen.getByLabelText('Weight'));
  await fireEvent.press(screen.getByLabelText('Date'));
  await fireEvent.press(screen.getByLabelText('Protein'));
  expect(preview()).not.toContain('75 kg');
  expect(preview()).toContain('50 g');
  expect(preview()).not.toContain('Jan 2');
});
