/**
 * End-to-end smoke test against the web build, which runs the same screens, stores and
 * SQL as Android (SQLite compiled to WebAssembly). It does not replace testing on a
 * device: native rendering, the keyboard, haptics and performance are not covered.
 *
 *   1. npx expo start --web --port 8090
 *   2. node tests/e2e/web-smoke.mjs
 *
 * Options (environment variables):
 *   SMOKE_URL        default http://localhost:8090
 *   SMOKE_SHOTS      directory for screenshots; none are taken when unset
 *   SMOKE_CHROMIUM   path to a Chromium executable, if Playwright's own is not installed
 */
import { mkdirSync } from 'node:fs';
import path from 'node:path';

import { chromium } from 'playwright';

const URL = process.env.SMOKE_URL ?? 'http://localhost:8090';
const SHOTS = process.env.SMOKE_SHOTS;
const BOOT_TIMEOUT = 180_000;

if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.SMOKE_CHROMIUM || undefined });
const context = await browser.newContext({
  viewport: { width: 412, height: 915 },
  deviceScaleFactor: 2,
  colorScheme: 'light',
});
const page = await context.newPage();
page.setDefaultTimeout(15_000);

const consoleProblems = [];
page.on('console', (message) => {
  if (message.type() === 'error') consoleProblems.push(message.text().slice(0, 300));
});
page.on('pageerror', (error) => consoleProblems.push(`pageerror: ${String(error).slice(0, 300)}`));

let stepCount = 0;
async function step(name, run) {
  stepCount += 1;
  const label = `${String(stepCount).padStart(2, '0')} ${name}`;
  try {
    await run();
    console.log(`PASS ${label}`);
  } catch (error) {
    console.log(
      `FAIL ${label}\n     ${String(error.message ?? error)
        .split('\n')
        .slice(0, 6)
        .join('\n     ')}`,
    );
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'failure.png') });
    const text = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
    console.log(`     on screen: ${text.slice(0, 700)}`);
    await browser.close();
    process.exit(1);
  }
}

function check(condition, message) {
  if (!condition) throw new Error(message);
}

/** Screens stay mounted when covered, so every lookup is limited to what is visible. */
const seen = (locator) => locator.filter({ visible: true });
const byId = (id) => seen(page.getByTestId(id)).last();
const byLabel = (label, exact = true) => seen(page.getByLabel(label, { exact })).last();
const byText = (text, exact = true) => seen(page.getByText(text, { exact })).last();
const tab = (name) => seen(page.getByRole('tab', { name })).last();

async function shot(name) {
  if (!SHOTS) return;
  await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
}

async function screenText() {
  return (await page.locator('body').innerText()).replace(/\s+/g, ' ');
}

async function expectText(text) {
  await byText(text, false).waitFor();
}

async function openApp() {
  await page.goto(URL, { waitUntil: 'load', timeout: BOOT_TIMEOUT });
  await byId('today-screen').waitFor({ timeout: BOOT_TIMEOUT });
}

/** The set rows of one exercise in the active workout, in order. */
async function setIds(exerciseId) {
  const card = byId(`workout-exercise-${exerciseId}`);
  const ids = await card
    .locator('[data-testid^="set-done-"]')
    .evaluateAll((nodes) => nodes.map((node) => node.dataset.testid.replace('set-done-', '')));
  check(ids.length > 0, `no sets found for ${exerciseId}`);
  return ids;
}

// ---------------------------------------------------------------------------------------

await step('starts on Today with an empty state', async () => {
  await openApp();
  await expectText('Ready to train?');
  await expectText('No workouts yet');
  await expectText('0 days trained');
  await shot('01-today-empty');
});

await step('profile setup is optional, validates input, and saves', async () => {
  await byId('today-setup').click();
  await byId('onboarding-screen').waitFor();
  await byId('profile-name').fill('Ron');
  await byId('profile-age').fill('7');
  await byId('onboarding-next').click();
  await expectText('Enter an age from 13 to 100');
  await byId('profile-age').fill('30');
  await byId('profile-height').fill('172');
  await byId('profile-weight').fill('78');
  await shot('02-onboarding-details');
  await byId('onboarding-next').click();

  await expectText('What are you training for?');
  await byLabel('Build muscle').click();
  await byLabel('Gain strength').click();
  await byId('onboarding-next').click();

  await expectText('Where do you train?');
  await byLabel('Home gym').click();
  for (const item of ['Dumbbells', 'Bench', 'Pull-up bar']) await byLabel(item).click();
  await shot('03-onboarding-environment');
  await byId('onboarding-next').click();
  for (const heading of [
    'How would you describe your build?',
    'Your daily activity',
    'Your training week',
    'Food and budget',
  ]) {
    await expectText(heading);
    await byId('onboarding-next').click();
  }

  await byId('today-screen').waitFor();
  await expectText('Hi, Ron');
  await expectText('Training at Home gym');
  check(!(await screenText()).includes('Set up your profile'), 'setup prompt should be gone');
});

await step('exercise search handles spacing, aliases and typos', async () => {
  await tab('Workout').click();
  await byId('train-exercises').click();
  await byId('exercises-screen').waitFor();
  const search = byId('exercise-search');
  // Result rows are the buttons inside the list; other controls share the id prefix.
  const firstResult = () =>
    seen(
      page.locator(
        '[data-testid^="exercise-"][role="button"]:not([data-testid="exercise-create"])',
      ),
    )
      .first()
      .innerText();

  await search.fill('pushup');
  check((await firstResult()).startsWith('Push-up'), 'pushup should find Push-up first');
  await search.fill('ohp');
  check((await firstResult()).startsWith('Overhead press'), 'ohp should find Overhead press');
  await search.fill('deadlfit');
  check((await firstResult()).startsWith('Deadlift'), 'a typo should still find Deadlift');
  await search.fill('zzzz');
  await expectText('No exercises match');
  await search.fill('');
  await shot('04-exercise-library');
});

await step('the equipment filter follows the selected place', async () => {
  await byLabel('Home gym').click();
  await byId('exercise-search').fill('bench press');
  const text = await screenText();
  check(text.includes('Dumbbell bench press'), 'dumbbells and a bench are available');
  check(!text.includes('Barbell bench press'), 'no barbell at home, so it should be filtered out');
  await byLabel('All').click();
  check((await screenText()).includes('Barbell bench press'), 'All should show it again');
  await byId('exercise-search').fill('');
});

await step('exercise details show guidance, an honest source note, and favorites', async () => {
  await byId('exercise-search').fill('push-up');
  await byId('exercise-push_up').click();
  await byId('exercise-screen').waitFor();
  await byId('detail-guide').click();
  await expectText('How to do it');
  await expectText('has not been reviewed by a qualified professional');
  await byId('detail-history').click();
  await expectText('Not logged yet');
  await byId('detail-summary').click();
  await byId('exercise-favorite').click();
  await byLabel('Remove from favorites').waitFor();
  await shot('05-exercise-detail');
  await byId('back').click();
  await byId('exercise-search').fill('');
  await byLabel('Favorites').click();
  await byId('exercise-push_up').waitFor();
  await byLabel('All').click();
});

await step('a custom exercise can be created and found', async () => {
  await byId('exercise-search').fill('Sandbag carry');
  await byLabel('Create "Sandbag carry"').click();
  await byId('exercise-edit-screen').waitFor();
  check((await byId('exercise-name').inputValue()) === 'Sandbag carry', 'name should be prefilled');
  await byId('exercise-name').fill('');
  await byId('exercise-save').click();
  await expectText('Give the exercise a name.');
  await byId('exercise-name').fill('Sandbag carry');
  await byId('exercise-tracking').click();
  await byLabel('Distance and duration').click();
  await byLabel('Forearms').click();
  await byId('exercise-save').click();

  await byId('exercises-screen').waitFor();
  await byId('exercise-search').fill('');
  await byLabel('Custom').click();
  await expectText('Sandbag carry');
  await byLabel('All').click();
  await byId('back').click();
});

await step('a routine can be built, saved and listed', async () => {
  await byId('train-screen').waitFor();
  await byId('routine-new').click();
  await byId('routine-screen').waitFor();
  check(await byId('routine-save').isDisabled(), 'save should be disabled until there is content');
  await byId('routine-name').fill('Push day');

  for (const [query, id] of [
    ['dumbbell bench', 'dumbbell_bench_press'],
    ['push-up', 'push_up'],
  ]) {
    await byId('routine-add-exercise').click();
    await byId('exercise-picker').waitFor();
    await byId('exercise-search').fill(query);
    await byId(`exercise-${id}`).click();
    await byId(`routine-exercise-${id}`).waitFor();
  }
  await byId('routine-reps-min-dumbbell_bench_press').fill('8');
  await byId('routine-reps-max-dumbbell_bench_press').fill('12');
  await shot('06-routine-builder');
  await byId('routine-save').click();

  await byId('train-screen').waitFor();
  await expectText('Push day');
  await expectText('Dumbbell bench press · Push-up');
  await shot('07-train');
});

let benchSets;
await step('a workout starts from the routine and logs sets', async () => {
  await byId('routine-start-Push day').click();
  await byId('workout-screen').waitFor();
  await byId('workout-clock').waitFor();

  benchSets = await setIds('dumbbell_bench_press');
  await byId('exercise-menu-dumbbell_bench_press').click();
  await byId('edit-exercise-note').click();
  await byId('exercise-note-dumbbell_bench_press').fill('Bench setting 3');
  await byId('exercise-note-dumbbell_bench_press').blur();
  check(benchSets.length === 3, `expected 3 bench sets, found ${benchSets.length}`);

  // An empty set cannot be completed, and says why.
  await byId(`set-done-${benchSets[0]}`).click();
  await expectText('Fill in this set before marking it done.');

  await byId(`set-weight-${benchSets[0]}`).fill('20');
  await byId(`set-reps-${benchSets[0]}`).fill('10');
  await byId(`set-done-${benchSets[0]}`).click();
  await byLabel('Undo set 1').waitFor();
  check((await byId('workout-set-count').innerText()) === '1', 'one completed set');
  check((await byId('workout-volume').innerText()) === '200 kg', 'live workout volume');
});

await step(
  'completing a set starts the rest timer, which can be adjusted and skipped',
  async () => {
    await byId('rest-timer').waitFor();
    const before = await byId('rest-timer').innerText();
    check(/01:(2\d|30)/.test(before), `rest should start near 01:30, saw ${before}`);
    await byLabel('+15 s').click();
    check(/01:(3\d|4\d)/.test(await byId('rest-timer').innerText()), 'rest should lengthen');
    await shot('08-workout-resting');
    await byId('rest-skip').click();
    await byId('rest-timer').waitFor({ state: 'hidden' });
  },
);

await step('an unfinished workout survives the app being closed', async () => {
  // Typed but not ticked: this value must survive too.
  await byId(`set-weight-${benchSets[1]}`).fill('22.5');
  await page.waitForTimeout(700);

  // Launch from the app root, since reloading a deep link reopens the active screen.
  await page.goto(URL, { waitUntil: 'load' });
  await byId('today-screen').waitFor({ timeout: BOOT_TIMEOUT });
  await expectText('Resume workout');
  await expectText('In progress · 1 set logged');
  await shot('09-today-resume');

  await byId('today-start').click();
  await byId('workout-screen').waitFor();
  check((await byId(`set-weight-${benchSets[0]}`).inputValue()) === '20', 'weight was lost');
  check((await byId(`set-reps-${benchSets[0]}`).inputValue()) === '10', 'reps were lost');
  check((await byId(`set-weight-${benchSets[1]}`).inputValue()) === '22.5', 'typed value was lost');
  await byLabel('Undo set 1').waitFor();
});

await step('sets can be added, retyped and removed; the clock can pause', async () => {
  await byId(`set-reps-${benchSets[1]}`).fill('8');
  await byId(`set-done-${benchSets[1]}`).click();
  await byId('rest-skip').click();

  await byId(`set-options-${benchSets[2]}`).click();
  await byId('remove-set').click();
  check((await setIds('dumbbell_bench_press')).length === 2, 'set should be removed');
  await byId('add-set-dumbbell_bench_press').click();
  check((await setIds('dumbbell_bench_press')).length === 3, 'set should be added');

  const pushUps = await setIds('push_up');
  await byId(`set-reps-${pushUps[0]}`).fill('15');
  await byId(`set-done-${pushUps[0]}`).click();
  await byId('rest-skip').click();

  await byId('workout-pause').click();
  await expectText('Paused');
  const frozen = await byId('workout-clock').innerText();
  await page.waitForTimeout(2200);
  check((await byId('workout-clock').innerText()) === frozen, 'clock should not run while paused');
  await byId('workout-pause').click();
  await shot('10-workout-active');
});

await step('finishing saves the workout and shows an accurate summary', async () => {
  await byId('workout-finish').click();
  await expectText('are not marked done and will not be saved');
  await byId('confirm').click();

  await byId('summary-screen').waitFor();
  await expectText('Workout saved');
  await expectText('20 kg × 10');
  await expectText('22.5 kg × 8');
  await expectText('15 reps');
  // 20 x 10 + 22.5 x 8 = 380 kg of volume; first-time values are not announced as records.
  await expectText('380 kg');
  await expectText('Bench setting 3');
  check(
    !(await screenText()).includes('New record'),
    'a first session sets baselines, not records',
  );
  await shot('11-summary');
  await byId('summary-done').click();
});

await step('Today and History reflect the finished workout', async () => {
  await tab('Today').click();
  await byId('today-screen').waitFor();
  await expectText('1 day trained');
  await expectText('Push day');
  await expectText('Workout logged');
  await shot('12-today-after');
  await byId('today-progress').click();
  await byId('fitness-progress').waitFor();
  await expectText('Last 7 days');
  await byId('back').click();
  await tab('Workout').click();
  await byId('train-history').click();
  await byId('history-screen').waitFor();
  await expectText('3 sets');
  await byId('back').click();
});

await step('the next session shows last time, fills from it, and detects a record', async () => {
  await byId('routine-start-Push day').click();
  await byId('workout-screen').waitFor();
  await expectText('20 kg × 10');
  await shot('13-workout-previous');

  const sets = await setIds('dumbbell_bench_press');
  // One tap repeats last time's set.
  await byId(`set-done-${sets[0]}`).click();
  check(
    (await byId(`set-weight-${sets[0]}`).inputValue()) === '20',
    'should fill weight from last time',
  );
  check(
    (await byId(`set-reps-${sets[0]}`).inputValue()) === '10',
    'should fill reps from last time',
  );
  await byId('rest-skip').click();

  await byId(`set-weight-${sets[1]}`).fill('25');
  await byId(`set-reps-${sets[1]}`).fill('10');
  await byId(`set-done-${sets[1]}`).click();
  await byId('rest-skip').click();

  await byId('workout-finish').click();
  await byId('confirm').click();
  await byId('summary-screen').waitFor();
  await expectText('New records');
  await expectText('Dumbbell bench press: 25 kg');
  await expectText('up from 22.5 kg');
  await shot('14-summary-records');
  await byId('summary-done').click();
});

await step('units and theme change everywhere and are remembered', async () => {
  await tab('Profile').click();
  await byId('profile-screen').waitFor();
  await expectText('2 workouts and 5 sets logged');
  await shot('15-profile');
  await byId('profile-plan').click();
  await byId('fitness-overview').waitFor();
  await byLabel('My Plan').click();
  await byId('fitness-plan').waitFor();
  await byLabel('Progress').click();
  await byId('fitness-progress').waitFor();
  await byLabel('Overview').click();
  await byId('back').click();
  await byLabel('Units and workout settings').click();

  await byLabel('Pounds').click();
  await byLabel('Dark').click();
  await page.waitForTimeout(400);
  const background = await byId('profile-screen').evaluate(
    (node) => getComputedStyle(node).backgroundColor,
  );
  check(background === 'rgb(14, 26, 22)', `dark background expected, saw ${background}`);
  await shot('16-profile-dark');

  await tab('Workout').click();
  await byId('train-history').click();
  await byId('history-screen').waitFor();
  await seen(page.getByText('Push day', { exact: true }))
    .first()
    .click();
  await byId('summary-screen').waitFor();
  await expectText('55.12 lb × 10');
  await shot('17-summary-dark-lb');
});

await step('everything is still there after a restart', async () => {
  await page.reload({ waitUntil: 'load' });
  await byId('summary-screen').or(byId('today-screen')).waitFor({ timeout: BOOT_TIMEOUT });
  await page.goto(URL, { waitUntil: 'load' });
  await byId('today-screen').waitFor({ timeout: BOOT_TIMEOUT });
  await expectText('Hi, Ron');
  await expectText('1 day trained');
  await shot('18-today-dark');
  await tab('Workout').click();
  await expectText('Push day');
  await byId('train-exercises').click();
  await byLabel('Custom').click();
  await expectText('Sandbag carry');
  await byLabel('Recent').click();
  await byId('exercise-dumbbell_bench_press').waitFor();
  await byId('exercise-dumbbell_bench_press').click();
  await byId('progress-chart').waitFor();
  await byId('back').click();
});

await step('deleting a workout removes it and the records it set', async () => {
  await byId('back').click();
  await byId('train-history').click();
  await seen(page.getByText('Push day', { exact: true }))
    .first()
    .click();
  await byId('summary-screen').waitFor();
  await expectText('New records');
  await byId('summary-delete').click();
  await byId('confirm').click();
  await byId('history-screen').waitFor();
  check(
    (await seen(page.getByText('Push day', { exact: true })).count()) === 1,
    'one workout left',
  );
});

await step('available weights fill empty routine targets and replacement keeps order', async () => {
  await byId('back').click();
  await byId('train-environments').click();
  await byLabel('Edit Home gym').click();
  await byId('loads-dumbbells').fill('10 15 20');
  await byId('environment-save').click();
  await byId('environments-screen').waitFor();
  await byId('back').click();
  await byId('routine-Push day').click();
  await byId('routine-exercise-dumbbell_bench_press')
    .getByText('Set details and exercise options')
    .click();
  await byLabel('15 lb').click();
  check((await byLabel('Target weight for set 1 in lb').inputValue()) === '15', 'target missing');
  await byId('routine-replace-dumbbell_bench_press').click();
  await byId('exercise-search').fill('lateral raise');
  await byId('exercise-lateral_raise').click();
  await byId('routine-exercise-lateral_raise').waitFor();
  await byLabel('Move Push-up up').click();
  await byId('routine-save').click();
  await expectText('Push-up · Lateral raise');
});

await step('a custom copy has its own editable name', async () => {
  await byId('train-exercises').click();
  await byLabel('Custom').click();
  await byText('Sandbag carry').click();
  await byId('exercise-duplicate').click();
  check((await byId('exercise-name').inputValue()) === 'Sandbag carry copy', 'copy name');
  await byId('exercise-name').fill('Short carry');
  await byId('exercise-save').click();
  await expectText('Short carry');
  await byId('detail-history').click();
  await expectText('Not logged yet');
  await byId('detail-summary').click();
});

await browser.close();

const unexpected = [...new Set(consoleProblems)];
if (unexpected.length > 0) {
  console.log(`\nFAIL console errors during the run (${unexpected.length}):`);
  for (const problem of unexpected) console.log(`  ${problem}`);
  process.exit(1);
}
console.log(`\nAll ${stepCount} steps passed with no console errors.`);
