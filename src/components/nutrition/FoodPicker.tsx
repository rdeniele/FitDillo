import { useMemo, useState, useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import { Scanner } from './BarcodeScanner';
import { Platform } from 'react-native';
import { AppText, Button, ConfirmDialog, ListRow, TextField, QueryState } from '@/components/ui';
import { foods, keys, type Entry, type Food } from '@/features/nutrition/log';
import {
  normalizeBarcode,
  per100,
  recipe,
  grams,
  type Saved,
  type Portion,
} from '@/features/nutrition/library';
import { useLibrary, useRecentFoods } from '@/features/nutrition/hooks';
import { searchReference } from '@/features/nutrition/reference';
import { cached, cacheKey, lookup, term } from '@/features/nutrition/online';
import { useSettingsStore } from '@/features/settings/settingsStore';
import { parseDecimal, formatNumber } from '@/lib/units';
import { newId } from '@/lib/id';

import {
  preview,
  portionText,
  initialSelection,
  portionMass,
  type Selection,
} from '@/features/nutrition/measures';

import { Portions } from './ServingPicker';
type Pick = (food: Food, serving?: number, portion?: Entry['portion']) => void;

export function FoodPicker({
  pick,
  close,
  initial = '',
}: {
  pick: Pick;
  close: () => void;
  initial?: string;
}) {
  const { library, save } = useLibrary();
  const recent = useRecentFoods();
  const [filter, setFilter] = useState(initial);
  const cache = cached(useSettingsStore((s) => s.settings[cacheKey]));
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [hits, setHits] = useState<string[]>([]);
  async function sync() {
    setBusy(true);
    setNotice('');
    try {
      const results = await lookup(filter.trim());
      const store = useSettingsStore.getState();
      const merged = new Map(
        [...cached(store.settings[cacheKey]), ...results].map((row) => [row.code, row]),
      );
      for (const row of results) {
        merged.delete(row.code);
        merged.set(row.code, row);
      }
      if (results.length)
        await store.set(cacheKey, JSON.stringify([...merged.values()].slice(-250)));
      setHits(results.map((r) => r.code));
      setNotice(
        results.length
          ? 'Updated for offline use. Check the package label.'
          : 'No matches with complete nutrition data.',
      );
    } catch {
      setNotice('Online search unavailable. Try again in a few seconds. Local results still work.');
    } finally {
      setBusy(false);
    }
  }
  const [scanning, scan] = useState(false);
  const [form, setForm] = useState<{ item?: Saved; recipe: boolean; code?: string }>();
  const [manage, setManage] = useState(false);
  const reference = useMemo(() => (manage ? [] : searchReference(filter)), [manage, filter]);
  useFocusEffect(useCallback(() => () => scan(false), []));
  return (
    <QueryState query={library}>
      {(items) => {
        const catalog = [...items.map((i) => i.food), ...foods];
        if (form)
          return (
            <Editor
              {...form}
              catalog={catalog}
              cancel={() => {
                setForm(undefined);
                save.reset();
              }}
              busy={save.isPending}
              error={save.isError}
              submit={(change) =>
                save.mutate(change, {
                  onSuccess: () => {
                    setForm(undefined);
                    setFilter('');
                    if (typeof change !== 'string' && !manage) pick(change.food, change.serving);
                  },
                })
              }
            />
          );
        const code = filter.trim();
        const found = items.find(
          (i) => i.barcode && normalizeBarcode(i.barcode) === normalizeBarcode(code),
        );
        const matches = [...catalog, ...reference]
          .map((food, i) => ({ food, item: items[i] }))
          .filter(
            ({ item, food }) =>
              (!manage || item) &&
              (term(code)
                .split(/\s+/)
                .every((w) => term(food.name).includes(w)) ||
                (found && item === found)),
          );
        if (scanning)
          return (
            <>
              <AppText>
                Scan a package barcode to search your saved foods on this device. Check the label
                before logging.
              </AppText>
              <Scanner
                onScan={(value) => {
                  setFilter(value);
                  setHits([]);
                  setNotice('');
                  scan(false);
                }}
              />
              <Button label="Enter manually" onPress={() => scan(false)} />
            </>
          );
        return (
          <>
            <TextField
              label={manage ? 'Edit saved foods' : 'Search by name or barcode'}
              value={filter}
              editable={!busy}
              onChangeText={(v) => {
                setFilter(v);
                setHits([]);
                setNotice('');
              }}
            />
            {/^\d+$/.test(code) &&
              !found &&
              !cache.some((r) => r.code === normalizeBarcode(code)) && (
                <AppText>No local match. Check the number or create a food from its label.</AppText>
              )}
            {!manage && !code && (
              <>
                {Platform.OS !== 'web' && (
                  <Button label="Scan barcode" onPress={() => scan(true)} />
                )}
                <Button
                  label="New food"
                  onPress={() => setForm({ recipe: false, code: /^\d+$/.test(code) ? code : '' })}
                />
                <Button label="Create recipe" onPress={() => setForm({ recipe: true })} />
              </>
            )}
            {items.length > 0 && (!code || manage) && (
              <Button
                label={manage ? 'Back to search' : 'Manage saved foods'}
                onPress={() => {
                  setManage(!manage);
                  setFilter('');
                }}
              />
            )}
            <Button label="Cancel" onPress={close} />
            {!manage && code.length >= 3 && (
              <>
                <Button
                  disabled={busy}
                  label={busy ? 'Searching…' : 'Search online'}
                  onPress={() => void sync()}
                />
                <AppText variant="caption" tone="muted">
                  Sends this name or barcode to Open Food Facts (ODbL). Saves results offline.
                </AppText>
                {notice && <AppText accessibilityRole="alert">{notice}</AppText>}
                {cache
                  .filter(
                    (r) =>
                      hits.includes(r.code) ||
                      term(r.food.name).includes(term(code)) ||
                      r.code === normalizeBarcode(code),
                  )
                  .map((r) => (
                    <ListRow
                      key={r.code}
                      title={r.food.name}
                      subtitle={preview(r.food) + ' · Open Food Facts'}
                      onPress={() => pick(r.food)}
                    />
                  ))}
              </>
            )}
            {!manage && !code && !!recent.data?.length && (
              <>
                <AppText variant="bodyStrong">Log again</AppText>
                {recent.data.map((r) => (
                  <ListRow
                    key={r.id}
                    title={r.food.name}
                    subtitle={
                      r.portion ? portionText(r.portion) : 'Previous serving · ' + r.grams + ' g'
                    }
                    onPress={() => pick(r.food, r.grams, r.portion)}
                  />
                ))}
                <AppText variant="bodyStrong">Browse foods</AppText>
              </>
            )}
            {!manage && !!code && !matches.length && (
              <Button
                label="Create from package label"
                onPress={() => setForm({ recipe: false, code: /^\d+$/.test(code) ? code : '' })}
              />
            )}
            {matches.map(({ food, item }) => (
              <ListRow
                key={item?.id ?? food.source + food.name}
                title={food.name}
                subtitle={
                  preview(food, item?.serving) +
                  (food.source.startsWith('Recipe') ? ' · Estimate' : '') +
                  (item ? ' · Saved' : '')
                }
                onPress={() =>
                  manage && item
                    ? setForm({ item, recipe: item.parts.length > 0 })
                    : pick(food, item?.serving)
                }
              />
            ))}
          </>
        );
      }}
    </QueryState>
  );
}

const labels = {
  kcal: 'Energy (kcal)',
  protein: 'Protein (g)',
  carbs: 'Carbs (g)',
  fat: 'Fat (g)',
  fiber: 'Fiber (g)',
};
function Editor({
  item,
  recipe: isRecipe,
  code,
  catalog,
  cancel,
  busy,
  error,
  submit,
}: {
  item?: Saved;
  recipe: boolean;
  code?: string;
  catalog: Food[];
  cancel: () => void;
  busy: boolean;
  error: boolean;
  submit: (change: Saved | string) => void;
}) {
  const [name, setName] = useState(item?.food.name ?? '');
  const [barcode, setBarcode] = useState(item?.barcode ?? code ?? '');
  const [weight, setWeight] = useState(String(item?.serving ?? ''));
  const [mass, setMass] = useState(item ? String(item.yieldGrams) : '');
  const [parts, setParts] = useState<Portion[]>(item?.parts ?? []);
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      keys.map((k) => [
        k,
        item ? String(Number(((item.food[k] * item.serving) / 100).toFixed(3))) : '',
      ]),
    ),
  );
  const [adding, setAdding] = useState(false);
  const [filter, setFilter] = useState('');
  const [ingredient, choose] = useState<Food>();
  const [measure, setMeasure] = useState<Selection>();
  const [servings, setServings] = useState(item ? '' : '1');
  const [confirm, setConfirm] = useState(false);
  const ingredientMass = parts.reduce((sum, p) => sum + p.grams, 0);
  const portions = parseDecimal(servings);
  const recipeWeight = mass.trim() ? (parseDecimal(mass) ?? 0) : ingredientMass;
  const serving =
    isRecipe && servings.trim()
      ? portions
        ? recipeWeight / portions
        : 0
      : (parseDecimal(weight) ?? 0);
  const yieldGrams = isRecipe ? recipeWeight : serving;
  function calculate() {
    if (!name.trim() || !grams.safeParse(serving).success || !grams.safeParse(yieldGrams).success)
      return;
    if (isRecipe) return parts.length ? recipe(name, parts, yieldGrams) : undefined;
    if (barcode && !/^(?:\d{8}|\d{12,14})$/.test(barcode)) return;
    const food = {
      name,
      source: 'Personal entry' + (barcode ? ' · Barcode ' + barcode : ''),
      kcal: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
      fiber: 0,
    };
    for (const key of keys) {
      const value = parseDecimal(values[key] ?? '');
      if (value === null) return;
      food[key] = value;
    }
    return per100({ food, grams: serving });
  }
  const food = calculate();
  if (adding) {
    const quantity = measure ? portionMass(measure) : null;
    if (ingredient && measure)
      return (
        <>
          <AppText variant="heading">{ingredient.name}</AppText>
          <Portions food={ingredient} value={measure} change={setMeasure} />
          <Button
            label="Add to recipe"
            variant="primary"
            disabled={!grams.safeParse(quantity).success}
            onPress={() => {
              if (!quantity) return;
              setParts([...parts, { food: ingredient, grams: quantity }]);
              choose(undefined);
              setAdding(false);
              setFilter('');
            }}
          />
          <Button label="Choose another ingredient" onPress={() => choose(undefined)} />
        </>
      );
    return (
      <>
        <TextField label="Find ingredient" value={filter} onChangeText={setFilter} />
        <Button label="Cancel ingredient" onPress={() => setAdding(false)} />
        {[...catalog, ...searchReference(filter)]
          .filter((f) =>
            term(filter)
              .split(/\s+/)
              .every((w) => term(f.name).includes(w)),
          )
          .map((f, i) => (
            <ListRow
              key={i}
              title={f.name}
              subtitle={preview(f)}
              onPress={() => {
                choose(f);
                setMeasure(initialSelection(f));
              }}
            />
          ))}
      </>
    );
  }
  return (
    <>
      <TextField
        label={isRecipe ? 'Recipe name' : 'Food name'}
        value={name}
        onChangeText={setName}
      />
      {isRecipe && (
        <TextField
          label="How many servings does this make?"
          keyboardType="decimal-pad"
          value={servings}
          onChangeText={setServings}
          helper="Split the recipe equally. Leave blank to use a serving weight."
        />
      )}
      {(!isRecipe || !servings.trim()) && (
        <TextField
          label="One serving (g)"
          value={weight}
          keyboardType="decimal-pad"
          onChangeText={setWeight}
        />
      )}
      {isRecipe ? (
        <>
          {parts.map((p, i) => (
            <ListRow
              key={i}
              title={p.food.name}
              subtitle={p.grams + ' g · Tap to remove'}
              onPress={() => setParts(parts.filter((_, j) => j !== i))}
            />
          ))}
          <Button label="Add ingredient" onPress={() => setAdding(true)} />
          <TextField
            label="Finished recipe weight (g, optional)"
            keyboardType="decimal-pad"
            value={mass}
            onChangeText={setMass}
          />
          <AppText>
            Leave blank to use the sum of the ingredients. Cooking can change the final weight.
          </AppText>
        </>
      ) : (
        <>
          <TextField
            label="Barcode (optional, 8 or 12–14 digits)"
            keyboardType="number-pad"
            value={barcode}
            onChangeText={setBarcode}
          />
          <AppText>Enter all values for one serving from the package label.</AppText>
          {keys.map((k) => (
            <TextField
              key={k}
              label={labels[k]}
              keyboardType="decimal-pad"
              value={values[k] ?? ''}
              onChangeText={(v) => setValues({ ...values, [k]: v })}
            />
          ))}
        </>
      )}
      {food && <AppText>{formatNumber((food.kcal * serving) / 100, 1)} kcal per serving</AppText>}
      {error && (
        <AppText>
          Could not update your library. Check for a duplicate barcode and try again.
        </AppText>
      )}
      <Button
        label="Save to library"
        variant="primary"
        disabled={!food || busy}
        onPress={() => {
          if (food)
            submit({
              id: item?.id ?? newId(),
              food,
              serving,
              yieldGrams,
              parts,
              barcode: barcode || null,
            });
        }}
      />
      {item && (
        <>
          <Button label="Delete from library" disabled={busy} onPress={() => setConfirm(true)} />
          <ConfirmDialog
            visible={confirm}
            title="Delete saved food?"
            message="Logged meals and recipes will keep their original values."
            destructive
            confirmLabel="Delete"
            onCancel={() => setConfirm(false)}
            onConfirm={() => {
              setConfirm(false);
              submit(item.id);
            }}
          />
        </>
      )}
      <Button label="Cancel" disabled={busy} onPress={cancel} />
    </>
  );
}
