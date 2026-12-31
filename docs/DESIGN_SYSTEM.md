# FitDillo by ACQRON
A private training log for people building a repeatable practice in the Philippines. Speak plainly. Count sessions without penalties for rest.

## Dillo and the FitDillo name

FitDillo pairs fitness with the armadillo. Dillo is a steady companion for a person tracking meals and exercise at their own pace. Rounded armor suggests resilience, three mango bands repeat like sets, and the headband and open stride communicate training. The smile keeps the tone friendly. Never use Dillo to scold someone for missing a workout or eating a particular food.

Multimedia Fundamentals pages 36–41 and 84–86 informed the rebrand. The mascot and wordmark form the primary combination logo. Use the icon alone when space is tight. The original terraces and sunrise keep a familiar connection with the previous identity.

- On light surfaces use assets/logo.svg. On pine use assets/logo-reverse.svg with the paper outline. Use assets/logo-stacked.svg in a square space. Each has a PNG equivalent.
- Use assets/mark.svg for the mascot alone and assets/mark-mono.svg for single-ink applications. The monochrome artwork simplifies the shell bands and face. Preserve at least one quarter of the mascot width around standalone placements. Minimum in-app mascot size is 26 dp.
- The wordmark is FitDillo in Manrope ExtraBold, with capital F and D. Keep ACQRON as the maker credit. Preserve proportions and never add shadows to the artwork.
- Native launch centers the mascot on pine. In-app launch reveals the wordmark over terraced hills. With reduced motion, show the finished scene immediately. Announce loading once.

Aim for 60% neutral paper #F7F8F4, 30% pine #103D32 (16,61,50), 10% mango #FFCB56 (255,203,86). Fern #217459 (33,116,89) supports selected states. Dark mode pairs #0E1A16 with #8FE3BE. Target 4.5:1 for body copy. Use Manrope 700/800 for headings and Inter 400/500/600 for entries. Body text is 16/24. See src/design/tokens.ts for role mappings.

    Dillo + FitDillo                 date
    Today's plan
    [ workout   | Dillo on the hills ]
    [ Start workout                  ]
    Energy      Water
    Optional fasting window
    Weekly training and check-in
    Recent workouts
    Today    Workout    Nutrition (optional)    Profile

The hero follows active workout, completed workout, recommended session, recovery or open training, in that order. Energy and hydration tiles wrap on narrow layouts. Reserve static shadows for the primary control and raised panels. Use the theme glass color for layered surfaces and avoid live blur. Use the 4 dp spacing scale, 24 dp outer corners and 12–16 dp inset controls. Align entries left and numeric sets in columns. Keep navigation within thumb reach.

Workout puts the start action first, then routine creation and exercise search. Reserve mango for the main action. A routine title opens the editor and its start button begins the session. Show time, volume, set count and an expandable muscle preview together. Tap the previous result to fill blank values. Keep rest and notes beside the exercise, set options on the set number and units on the weight heading.

Exercise details separate Summary, History and How to. Use the shared diagram, saved performance data and written steps with optional links to the original publishers. The interaction references are the supplied Hevy screenshots and the public descriptions of [openGym](https://github.com/DuarteSantos8/openGym) and [lyftr](https://github.com/Cawlumm/lyftr).

The Food editor starts with physical portions where available. Keep quantities editable, show the calorie estimate immediately, and retain a manual weight option. Render missing days as gaps. Dillo jumps once when Today gains focus and responds to a tap. The session bars open the corresponding workout. The seven-day nutrition chart updates its details when a day is selected. Respect reduced motion in all three.

Use 48 dp touch targets, 20 dp horizontal margins and 8/12/16 dp radii. Pair every chart bar with its date and formatted value. Press feedback lasts 120 ms and respects reduced motion. Use a 650 ms hold with a visible fill only as a shortcut to an accessible tap action. Animate saved results once and avoid repeated rewards. Pair progress meters with readable values. Use the Dillo and the hillside illustration on Today. Keep decorative elements out of the accessibility tree.

## Share cards
Use one local SVG for preview and PNG output. The 1080-wide design uses pine, cream, mango, the Dillo mark and an optional cropped photo. The grid reflows around visible statistics. Controls, diary notes and navigation never appear on the card. Preview in square, 4:5 portrait or 9:16 story. Always allow leaving without sharing.
