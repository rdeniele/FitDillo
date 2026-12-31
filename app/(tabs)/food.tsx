import { useRouter } from 'expo-router';
import { useAcceptedPlan } from '@/features/fitness/store';
import { LogoMark } from '@/components/brand/Logo';
import { SuccessNote, Reveal } from '@/components/ui/Feedback';
import { hapticTick, hapticWarning } from '@/lib/haptics';
import { useEffect, useState } from 'react';
import { Portions } from '@/components/nutrition/ServingPicker';
import { NutritionWeek } from '@/components/nutrition/NutritionWeek';
import { Fasting } from '@/components/nutrition/Fasting';
import { DailyGoals } from '@/components/nutrition/DailyGoals';
import { MealReference } from '@/components/nutrition/MealReference';
import { View } from 'react-native';
import {
  Screen,
  AppText,
  Button,
  Chip,
  ListRow,
  ConfirmDialog,
  IconButton,
  QueryState,
} from '@/components/ui';
import { CaretLeftIcon, CaretRightIcon } from '@/components/ui/icons';
import { useVisibleTabs } from '@/features/settings/settingsStore';
import { useTrackingToday } from '@/features/nutrition/day';
import { FoodPicker } from '@/components/nutrition/FoodPicker';
import { meals, total, type Entry } from '@/features/nutrition/log';
import { useFoodLog } from '@/features/nutrition/hooks';
import { dayKey, formatDay } from '@/lib/time';
import { newId } from '@/lib/id';
import {
  initialSelection,
  portionMass,
  portionText,
  type Selection,
} from '@/features/nutrition/measures';
import { formatNumber } from '@/lib/units';

function Summary({ rows }: { rows: Entry[] }) {
  const t = total(rows);
  return (
    <View>
      <AppText variant="display">{formatNumber(t.kcal, 1)} kcal</AppText>
      <AppText tone="muted">
        Protein {formatNumber(t.protein, 1)} g · Carbs {formatNumber(t.carbs, 1)} g
      </AppText>
      <AppText tone="muted">
        Fat {formatNumber(t.fat, 1)} g · Fiber{' '}
        {t.fiberUnknown ? 'incomplete' : formatNumber(t.fiber, 1) + ' g'}
      </AppText>
    </View>
  );
}
export default function Food() {
  return useVisibleTabs().split(',').includes('food') ? (
    <Diary />
  ) : (
    <Screen insideTabs>
      <AppText>Enable Nutrition Tracker in Profile.</AppText>
    </Screen>
  );
}
function MealIdeas({ plan }: { plan: ReturnType<typeof useAcceptedPlan> }) {
  const router = useRouter();
  const [visible, toggle] = useState(false);
  return (
    <>
      {plan?.meals.length ? (
        <Button
          label={visible ? 'Hide meal ideas' : 'Meal ideas for your budget'}
          onPress={() => toggle(!visible)}
        />
      ) : null}
      {visible && plan?.meals.length ? (
        <Reveal>
          <View style={{ gap: 12 }}>
            {plan.meals.map((meal, i) => (
              <AppText key={i}>{meal}</AppText>
            ))}
            <AppText tone="muted" variant="caption">
              Check ingredients, allergens and prices before preparing a meal.
            </AppText>
          </View>
        </Reveal>
      ) : null}
      <Button
        variant="ghost"
        label={plan ? 'Review my plan' : 'Explore a personal plan'}
        onPress={() => router.push('/fitness-plan?tab=plan')}
      />
    </>
  );
}
function Diary() {
  const plan = useAcceptedPlan();
  const today = useTrackingToday();
  const [date, setDate] = useState<Date>();
  const [editing, setEditing] = useState<Date>();
  const day = editing ?? date ?? today;
  const { query, change } = useFoodLog(dayKey(day));
  const [draft, setDraft] = useState<Entry>();
  const [reference, setReference] = useState<string>();
  const [photoQuery, setPhotoQuery] = useState('');
  const [selection, select] = useState<Selection>();
  const [saved, setSaved] = useState<{ day: string; name: string }>();
  useEffect(() => {
    if (!saved) return;
    const timer = setTimeout(() => setSaved(undefined), 2400);
    return () => clearTimeout(timer);
  }, [saved]);
  const [confirm, setConfirm] = useState(false);
  const grams = selection ? portionMass(selection) : null;
  const valid = grams !== null && grams > 0 && grams <= 100000;
  function edit(entry: Entry, initial?: Selection) {
    setEditing(day);
    setDraft(entry);
    select(
      initial ??
        (entry.portion
          ? { unit: entry.portion, count: String(entry.portion.count) }
          : initialSelection(entry.food, entry.grams)),
    );
  }
  function close() {
    setReference(undefined);
    setPhotoQuery('');
    setDraft(undefined);
    setEditing(undefined);
    setConfirm(false);
    change.reset();
  }
  function shift(n: number) {
    const next = new Date(day.getFullYear(), day.getMonth(), day.getDate() + n);
    setDate(next >= today ? undefined : next);
  }
  return (
    <Screen insideTabs key={draft?.id ?? (editing ? 'search' : 'log')}>
      <AppText variant="display">
        {draft?.food.name ?? (editing ? 'Add food' : 'Nutrition Tracker')}
      </AppText>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        {!editing && (
          <IconButton icon={CaretLeftIcon} label="Previous day" onPress={() => shift(-1)} />
        )}
        <AppText>
          {dayKey(day) === dayKey(today) ? 'Today · ' : ''}
          {formatDay(day, true)}
        </AppText>
        {!editing && (
          <IconButton
            icon={CaretRightIcon}
            label="Next day"
            disabled={day >= today}
            onPress={() => shift(1)}
          />
        )}
      </View>
      {editing && (
        <MealReference
          search={(value) => {
            setPhotoQuery(value);
            setReference(undefined);
          }}
          uri={reference}
          change={setReference}
          review={!!draft}
          name={draft?.food.name}
          grams={valid ? grams : undefined}
          pick={(food, prior) => {
            edit(
              { food, grams: prior ?? 0, meal: 'Breakfast', id: newId() },
              initialSelection(food, prior),
            );
          }}
        />
      )}
      {draft ? (
        <>
          {reference && (
            <Button
              label="Choose another food"
              disabled={change.isPending}
              onPress={() => setDraft(undefined)}
            />
          )}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {meals.map((meal) => (
              <Chip
                key={meal}
                label={meal}
                selected={meal === draft.meal}
                onPress={() => setDraft({ ...draft, meal })}
              />
            ))}
          </View>
          {selection && <Portions food={draft.food} value={selection} change={select} />}
          {valid ? (
            <Summary rows={[{ ...draft, grams }]} />
          ) : (
            <AppText>Choose a measure and enter a positive quantity up to 100,000 g total.</AppText>
          )}
          <AppText variant="caption" tone="muted">
            {draft.food.source}
          </AppText>
          {change.isError && (
            <Reveal kind="error">
              <AppText tone="danger" accessibilityRole="alert">
                Could not update this meal. Try again.
              </AppText>
            </Reveal>
          )}
          <Button
            label="Save entry"
            variant="primary"
            disabled={!valid || change.isPending}
            onPress={() => {
              if (valid)
                change.mutate(
                  {
                    ...draft,
                    grams,
                    portion: selection
                      ? { ...selection.unit, count: Number(selection.count.replace(',', '.')) }
                      : undefined,
                  },
                  {
                    onSuccess: () => {
                      close();
                      setSaved({ day: dayKey(day), name: draft.food.name });
                      hapticTick();
                    },
                    onError: hapticWarning,
                  },
                );
            }}
          />
          {query.data?.some((row) => row.id === draft.id) && (
            <Button
              label="Remove entry"
              disabled={change.isPending}
              onPress={() => setConfirm(true)}
            />
          )}
          <ConfirmDialog
            visible={confirm}
            title="Remove entry?"
            message={draft.food.name}
            confirmLabel="Remove"
            destructive
            onCancel={() => setConfirm(false)}
            onConfirm={() => {
              setConfirm(false);
              change.mutate(draft.id, { onSuccess: close });
            }}
          />
          <Button label="Cancel" disabled={change.isPending} onPress={close} />
        </>
      ) : editing ? (
        <FoodPicker
          key={photoQuery}
          initial={photoQuery}
          close={close}
          pick={(food, serving, portion) =>
            edit(
              { food, grams: serving ?? 0, id: newId(), meal: 'Breakfast', portion },
              portion ? undefined : initialSelection(food, serving),
            )
          }
        />
      ) : (
        <QueryState query={query}>
          {(rows) => (
            <>
              <DailyGoals
                plan={plan?.nutrition}
                key={dayKey(day)}
                totals={total(rows)}
                date={dayKey(day)}
                addFood={() => {
                  setSaved(undefined);
                  setEditing(day);
                }}
              />
              {saved?.day === dayKey(day) && <SuccessNote label={saved.name + ' saved'} />}
              {!rows.length ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <LogoMark size={48} />
                  <AppText style={{ flex: 1 }} tone="muted">
                    No meals logged yet. Start with a food and a portion that looks right.
                  </AppText>
                </View>
              ) : (
                <AppText variant="heading" accessibilityRole="header">
                  Meals
                </AppText>
              )}
              {rows.map((row) => (
                <ListRow
                  key={row.id}
                  title={row.food.name}
                  subtitle={
                    row.meal +
                    ' · ' +
                    (row.portion ? portionText(row.portion) : row.grams + ' g') +
                    ' · ' +
                    formatNumber(total([row]).kcal, 1) +
                    ' kcal'
                  }
                  onPress={() => edit(row)}
                />
              ))}
              {dayKey(day) === dayKey(today) && <Fasting />}
              <MealIdeas plan={plan} />
              <NutritionWeek day={day} />
            </>
          )}
        </QueryState>
      )}
    </Screen>
  );
}
