import { useState } from 'react';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { foods } from '@/features/nutrition/log';
import { initialSelection, portionMass } from '@/features/nutrition/measures';
import { AppText } from '@/components/ui';
import { Portions } from './ServingPicker';

function Example() {
  const food = foods.find((f) => f.name === 'Milk chocolate')!;
  const [value, change] = useState(() => initialSelection(food));
  return (
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 375, height: 800 },
        insets: { top: 0, bottom: 0, left: 0, right: 0 },
      }}
    >
      <Portions food={food} value={value} change={change} />
      <AppText testID="mass">{String(portionMass(value))}</AppText>
    </SafeAreaProvider>
  );
}

it('updates quantities and switches to the weight per piece on a pack', async () => {
  await render(<Example />);
  const tap = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
  expect(screen.getByTestId('mass')).toHaveTextContent('5');
  await tap('Increase quantity');
  expect(screen.getByTestId('mass')).toHaveTextContent('10');
  await tap('Use pack size or cup weight');
  await fireEvent.changeText(screen.getByLabelText('Net weight on pack (g)'), '90');
  await fireEvent.changeText(screen.getByLabelText('Pieces in pack'), '12');
  await tap('Use pieces from pack');
  expect(screen.getByTestId('mass')).toHaveTextContent('15');
  await tap('½');
  expect(screen.getByTestId('mass')).toHaveTextContent('3.75');
});
