# FitDillo fitness plans

Open Profile → My fitness plan. Overview shows today’s training, goals and logged progress. My Plan holds customization, weekly sessions, recovery, daily estimates, meals and acceptance. My Plan also filters exercise suggestions by muscle and equipment. Add to routine opens an editable draft, excluding routines that already contain the exercise. Save explicitly to persist changes. Progress graphs cover 3, 7, 30, 60, 120 and 360 days, 1, 3 and 6 calendar months, and one year through the current local day. Each bar sums its labeled dates. Food averages use logged days. Completed weight × reps excludes warm-ups and counts once overall, with full volume attributed to each primary muscle in the workout snapshot. Muscle totals can overlap. The weekly summary on Today and the previous insights URL open Progress directly. Switching sections keeps unsaved plan options until the screen closes. All questions are optional. Profile edits, a new training environment and fitness.preferences.v1 use one local transaction. The illustrated build is self-described and has no effect on calorie estimates. No remote service receives these fields.

The fitness.plan.v1 setting stores the decision, configuration and a local copy of relevant inputs for comparison. Changing profile inputs, year or active equipment suspends accepted defaults until review. Saving an accepted training day creates an independent editable routine. Removing a plan preserves logs and routines. User-entered nutrition targets take priority.

## Estimates and limits

- Resting energy uses the rounded [Mifflin–St Jeor equation](https://pubmed.ncbi.nlm.nih.gov/2305711/). When sex is omitted, show both endpoints and use their midpoint. Activity multipliers range from 1.2 to 1.9.
- Skip automated nutrition estimates on opt-out, missing inputs, age outside 19–78, weight outside 40–160 kg, height outside 135–215 cm, BMI outside 18.5–40 or daily energy outside 1,500–4,500 kcal. Age is estimated by year.
- Maintenance takes priority for conflicting goals. Loss is capped at 8% or 250 kcal, whichever is smaller, with BMI at least 22. Gain is limited to 6% or 200 kcal with BMI below 30.
- Protein uses 1.5 g/kg with training or 1.1 g/kg otherwise, capped at 25% of energy. Fat uses 30%, with remaining energy from carbohydrate. Water starts at 30 ml/kg bounded to 1.5–3 L. These are adjustable heuristics. Clinical conditions, pregnancy, lactation, heat and unusual exertion need individual guidance.
- Meal ideas use relative cost tiers and Philippine ingredients. Prices and availability vary. Any free-text allergy or exclusion suppresses suggestions. Check ingredients and preparation independently.
- Training uses catalog equipment, experience, goals and session length. Seven days includes rest. Repeated session set counts, recent records, breaks and weight changes can prompt review. Changes require user action.

## Media and recovery

Opening a demonstration contacts the selected video provider. Availability depends on the connection and publisher. Local steps and muscle illustrations remain available. Players unmount on close, background or screen blur. Workout elapsed time and rest use saved timestamps. A forced stop restores the last committed draft.


## Today's plan

The local weekday selects the accepted training day. A user can start the suggested exercises directly without adding a routine. Any completed session on that day counts as training, even if the person chose a different routine. Rest days have no completion requirement. Check-ins use local dates. Food and hydration use the Nutrition cutoff. Fasting tracks time within a chosen window and does not assume that a person fasted. The timer never blocks meal logging.
