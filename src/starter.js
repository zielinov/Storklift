/* Start dla nowej osoby: biblioteka ćwiczeń i plany startowe (RPE, więc ciężary same dopasowują się do wyników). */
const Starter = (() => {
  // Biblioteka ćwiczeń (z uporządkowanej biblioteki Pawła, 19.10.2026). Zwiększ VERSION po każdej zmianie listy:
  // aplikacja dopisze wtedy nowe pozycje dotychczasowym użytkownikom (niczego nie nadpisuje).
  const VERSION = 4;
  const MUSCLES = { chest: "Klatka", back: "Plecy", shoulders: "Barki", biceps: "Biceps", triceps: "Triceps", forearms: "Przedramiona", quads: "Uda — przód", hamstrings: "Uda — tył", glutes: "Pośladki", hips: "Biodra i przywodziciele", calves: "Łydki", core: "Brzuch i core", full: "Całe ciało", other: "Inne" };
  // [id, nazwa, rodzina, partia, bój startowy, masa ciała, mięśnie asystujące (liczą się po 0,5 serii)]
  const LIB = [
    ["competition-bench-press", "Competition Bench Press", "bench", "chest", 1, 0, ["triceps", "shoulders"]],
    ["banded-comp-bench-press", "Banded Bench Press", "bench", "chest", 0, 0, ["triceps", "shoulders"]],
    ["board-press", "Board Press", "bench", "chest", 0, 0, ["triceps", "shoulders"]],
    ["close-grip-bench-press", "Close-Grip Bench Press", "bench", "chest", 0, 0, ["triceps", "shoulders"]],
    ["dead-bench-press", "Dead-Stop Bench Press", "bench", "chest", 0, 0, ["triceps", "shoulders"]],
    ["hooklying-bench-comp-grip", "Feet-Up Bench Press", "bench", "chest", 0, 0, ["triceps", "shoulders"]],
    ["floor-press", "Floor Press", "bench", "chest", 0, 0, ["triceps", "shoulders"]],
    ["larsen-bench-press-comp-grip", "Larsen Press", "bench", "chest", 0, 0, ["triceps", "shoulders"]],
    ["med-grip-bench-press", "Medium-Grip Bench Press", "bench", "chest", 0, 0, ["triceps", "shoulders"]],
    ["2ct-paused-bench-press", "Paused Bench Press (2 s)", "bench", "chest", 0, 0, ["triceps", "shoulders"]],
    ["3ct-paused-bench-press", "Paused Bench Press (3 s)", "bench", "chest", 0, 0, ["triceps", "shoulders"]],
    ["pin-bench-press", "Pin Press", "bench", "chest", 0, 0, ["triceps", "shoulders"]],
    ["t-shirt-bench-press", "Shirted Bench Press", "bench", "chest", 0, 0, ["triceps", "shoulders"]],
    ["spoto-bench-press", "Spoto Press", "bench", "chest", 0, 0, ["triceps", "shoulders"]],
    ["max-width-bench-press", "Wide-Grip Bench Press", "bench", "chest", 0, 0, ["triceps", "shoulders"]],
    ["banded-db-bp", "Banded Bench Press (Dumbbell)", "other", "chest", 0, 0, ["triceps", "shoulders"]],
    ["flat-db-bench", "Bench Press (Dumbbell)", "other", "chest", 0, 0, ["triceps", "shoulders"]],
    ["cable-pec-fly", "Chest Fly (Cable)", "other", "chest", 0, 0, []],
    ["db-pec-fly", "Chest Fly (Dumbbell)", "other", "chest", 0, 0, []],
    ["machine-chest-press", "Chest Press (Machine)", "other", "chest", 0, 0, ["triceps", "shoulders"]],
    ["close-grip-incline-barbell-bench-press", "Close-Grip Incline Bench Press", "other", "chest", 0, 0, ["triceps", "shoulders"]],
    ["decline-bench-press", "Decline Bench Press", "other", "chest", 0, 0, ["triceps", "shoulders"]],
    ["dips", "Dips", "other", "chest", 0, 1, ["triceps", "shoulders"]],
    ["hooklying-bench-close-r-grip", "Feet-Up Bench Press (Close Grip)", "other", "chest", 0, 0, ["triceps", "shoulders"]],
    ["incline-barbell-bench-press-30", "Incline Bench Press (30°)", "other", "chest", 0, 0, ["triceps", "shoulders"]],
    ["incline-barbell-bench-press-45", "Incline Bench Press (45°)", "other", "chest", 0, 0, ["triceps", "shoulders"]],
    ["incline-db-bench", "Incline Bench Press (Dumbbell)", "other", "chest", 0, 0, ["triceps", "shoulders"]],
    ["cable-incline-bp", "Incline Chest Press (Cable)", "other", "chest", 0, 0, ["triceps", "shoulders"]],
    ["larsen-press-close-r-grip", "Larsen Press (Close Grip)", "other", "chest", 0, 0, ["triceps", "shoulders"]],
    ["larsen-bench-spoto-press", "Larsen Spoto Press", "other", "chest", 0, 0, ["triceps", "shoulders"]],
    ["db-neutral-db", "Neutral-Grip Bench Press (Dumbbell)", "other", "chest", 0, 0, ["triceps", "shoulders"]],
    ["pec-dec", "Pec Deck (Machine)", "other", "chest", 0, 0, []],
    ["poliquin-flies-db-flat", "Poliquin Fly (Dumbbell)", "other", "chest", 0, 0, []],
    ["push-up", "Push-Up", "other", "chest", 0, 1, ["triceps", "shoulders"]],
    ["seesaw-dumbbell-bp", "Seesaw Bench Press (Dumbbell)", "other", "chest", 0, 0, ["triceps", "shoulders"]],
    ["tempo-bench", "Tempo Bench Press", "other", "chest", 0, 0, ["triceps", "shoulders"]],
    ["competition-deadlift", "Competition Deadlift", "deadlift", "back", 1, 0, ["hamstrings", "glutes"]],
    ["block-pull", "Block Pull", "deadlift", "back", 0, 0, ["hamstrings", "glutes"]],
    ["conventional-deadlift", "Conventional Deadlift", "deadlift", "back", 0, 0, ["hamstrings", "glutes"]],
    ["deficit-comp-deadlift", "Deficit Deadlift", "deadlift", "back", 0, 0, ["hamstrings", "glutes"]],
    ["double-paused-deadlift", "Double-Paused Deadlift", "deadlift", "back", 0, 0, ["hamstrings", "glutes"]],
    ["bottom-paused-deadlift", "Paused Deadlift (Off the Floor)", "deadlift", "back", 0, 0, ["hamstrings", "glutes"]],
    ["paused-sumo-deadlift-pod-kolanem", "Paused Sumo Deadlift (Below Knee)", "deadlift", "back", 0, 0, ["glutes", "hips"]],
    ["paused-sumo-deadlift-po-oderwaniu", "Paused Sumo Deadlift (Off the Floor)", "deadlift", "back", 0, 0, ["glutes", "hips"]],
    ["snatch-grip-deadlift", "Snatch-Grip Deadlift", "deadlift", "back", 0, 0, ["hamstrings", "glutes"]],
    ["sumo-deadlift", "Sumo Deadlift", "deadlift", "back", 0, 0, ["glutes", "hips"]],
    ["glass-floor-deadlift", "Touch-and-Go Deadlift", "deadlift", "back", 0, 0, ["hamstrings", "glutes"]],
    ["trap-bar-deadlift", "Trap Bar Deadlift", "deadlift", "back", 0, 0, ["quads", "glutes"]],
    ["atg-lat-pulldown", "ATG Lat Pulldown", "other", "back", 0, 0, ["biceps"]],
    ["hyper-extensions", "Back Extension", "other", "back", 0, 0, ["glutes", "hamstrings"]],
    ["barbell-row", "Barbell Row", "other", "back", 0, 0, ["biceps"]],
    ["chest-supported-pullover", "Chest-Supported Pullover", "other", "back", 0, 0, []],
    ["chest-supported-row-machine", "Chest-Supported Row (Machine)", "other", "back", 0, 0, ["biceps"]],
    ["chinups", "Chin-Up", "other", "back", 0, 1, ["biceps"]],
    ["inverted-row", "Inverted Row", "other", "back", 0, 1, ["biceps"]],
    ["chest-supported-retraction-shrugs", "Kelso Shrug (Dumbbell)", "other", "back", 0, 0, []],
    ["lat-pulldown", "Lat Pulldown", "other", "back", 0, 0, ["biceps"]],
    ["lat-pulldown-neutral", "Lat Pulldown (Neutral Grip)", "other", "back", 0, 0, ["biceps"]],
    ["lat-pulldown-pronated", "Lat Pulldown (Overhand Grip)", "other", "back", 0, 0, ["biceps"]],
    ["lat-pulldown-supinated", "Lat Pulldown (Underhand Grip)", "other", "back", 0, 0, ["biceps"]],
    ["meadows-row", "Meadows Row", "other", "back", 0, 0, ["biceps"]],
    ["one-arm-chest-supported-pulldown", "One-Arm Lat Pulldown (Chest-Supported)", "other", "back", 0, 0, ["biceps"]],
    ["one-arm-retraction-row", "One-Arm Retraction Row", "other", "back", 0, 0, ["biceps"]],
    ["single-arm-db-row", "One-Arm Row (Dumbbell)", "other", "back", 0, 0, ["biceps"]],
    ["pendlay-row", "Pendlay Row", "other", "back", 0, 0, ["biceps"]],
    ["pullup", "Pull-Up", "other", "back", 0, 1, ["biceps"]],
    ["pullovers", "Pullover (Dumbbell)", "other", "back", 0, 0, []],
    ["lat-pulldown-scapular-retractions", "Scapular Lat Pulldown", "other", "back", 0, 0, []],
    ["deep-scapular-pull-up", "Scapular Pull-Up", "other", "back", 0, 1, []],
    ["db-seal-row", "Seal Row (Dumbbell)", "other", "back", 0, 0, ["biceps"]],
    ["seated-cable-row", "Seated Cable Row", "other", "back", 0, 0, ["biceps"]],
    ["lat-row-neutral-grip", "Seated Cable Row (Neutral Grip)", "other", "back", 0, 0, ["biceps"]],
    ["cable-seated-wide-grip-row", "Seated Cable Row (Wide Grip)", "other", "back", 0, 0, ["biceps"]],
    ["shrugs", "Shrug (Barbell)", "other", "back", 0, 0, []],
    ["straight-arm-pulldown-cable", "Straight-Arm Pulldown (Cable)", "other", "back", 0, 0, []],
    ["t-bar-row", "T-Bar Row", "other", "back", 0, 0, ["biceps"]],
    ["upper-back-row-neutral", "Upper Back Row (Cable, Neutral Grip)", "other", "back", 0, 0, ["biceps"]],
    ["upper-back-row-pronated", "Upper Back Row (Cable, Overhand Grip)", "other", "back", 0, 0, ["biceps"]],
    ["upper-back-row-supinated", "Upper Back Row (Cable, Underhand Grip)", "other", "back", 0, 0, ["biceps"]],
    ["arnold-shoulder-press", "Arnold Press (Dumbbell)", "other", "shoulders", 0, 0, ["triceps"]],
    ["facepulls", "Face Pull (Cable)", "other", "shoulders", 0, 0, ["back"]],
    ["facepull-to-y-raise-eccentric-overload", "Face Pull to Y-Raise (Cable)", "other", "shoulders", 0, 0, ["back"]],
    ["barbell-front-raise", "Front Raise (Barbell)", "other", "shoulders", 0, 0, []],
    ["cable-front-raise", "Front Raise (Cable)", "other", "shoulders", 0, 0, []],
    ["db-front-raise", "Front Raise (Dumbbell)", "other", "shoulders", 0, 0, []],
    ["landamine-press", "Landmine Press", "other", "shoulders", 0, 0, ["triceps"]],
    ["cable-machine-lateral-raise", "Lateral Raise (Cable)", "other", "shoulders", 0, 0, []],
    ["db-lateral-raise", "Lateral Raise (Dumbbell)", "other", "shoulders", 0, 0, []],
    ["press", "Overhead Press", "other", "shoulders", 0, 0, ["triceps"]],
    ["db-ohp", "Overhead Press (Dumbbell)", "other", "shoulders", 0, 0, ["triceps"]],
    ["push-press", "Push Press", "other", "shoulders", 0, 0, ["triceps"]],
    ["bent-over-rear-delt-row", "Rear Delt Row (Dumbbell)", "other", "shoulders", 0, 0, ["back"]],
    ["reverse-pec-dec", "Reverse Pec Deck (Machine)", "other", "shoulders", 0, 0, ["back"]],
    ["scapular-push-up", "Scapular Push-Up", "other", "shoulders", 0, 1, []],
    ["seated-overhead-press-dumbbell", "Seated Overhead Press (Dumbbell)", "other", "shoulders", 0, 0, ["triceps"]],
    ["cable-shoulder-internal-rotation", "Shoulder Internal Rotation (Cable)", "other", "shoulders", 0, 0, []],
    ["shoulder-internal-rotation-lying-deficit-dumbbell", "Shoulder Internal Rotation (Dumbbell, Lying)", "other", "shoulders", 0, 0, []],
    ["snach-grip-overhead-holds", "Snatch-Grip Overhead Hold", "other", "shoulders", 0, 1, []],
    ["trap-y-raise", "Y-Raise", "other", "shoulders", 0, 0, ["back"]],
    ["z-press", "Z Press", "other", "shoulders", 0, 0, ["triceps"]],
    ["bayesian-curl-cable", "Bayesian Curl (Cable)", "other", "biceps", 0, 0, []],
    ["bb-curl", "Biceps Curl (Barbell)", "other", "biceps", 0, 0, []],
    ["cable-curls-supinated", "Biceps Curl (Cable)", "other", "biceps", 0, 0, []],
    ["db-curl", "Biceps Curl (Dumbbell)", "other", "biceps", 0, 0, []],
    ["curl-machine", "Biceps Curl (Machine)", "other", "biceps", 0, 0, []],
    ["cable-hammer-curl", "Hammer Curl (Cable)", "other", "biceps", 0, 0, []],
    ["db-curls-hammer", "Hammer Curl (Dumbbell)", "other", "biceps", 0, 0, []],
    ["incline-curl-dumbbell", "Incline Curl (Dumbbell)", "other", "biceps", 0, 0, []],
    ["db-preacher-culrs", "Preacher Curl (Dumbbell)", "other", "biceps", 0, 0, []],
    ["cross-body-extensions", "Cross-Body Triceps Extension (Cable)", "other", "triceps", 0, 0, []],
    ["french-press-cable", "French Press (Cable)", "other", "triceps", 0, 0, []],
    ["cable-incline-bench-triceps-extension", "Incline Triceps Extension (Cable)", "other", "triceps", 0, 0, []],
    ["incline-bench-cable-tricep-pressdown", "Incline Triceps Pushdown (Cable)", "other", "triceps", 0, 0, []],
    ["jm-press", "JM Press", "other", "triceps", 0, 0, []],
    ["cable-overhead-triceps-extension", "Overhead Triceps Extension (Cable)", "other", "triceps", 0, 0, []],
    ["overhead-extension", "Overhead Triceps Extension (Dumbbell)", "other", "triceps", 0, 0, []],
    ["db-skull-crushers", "Skull Crusher (Dumbbell)", "other", "triceps", 0, 0, []],
    ["skull-crushers-barbell", "Skull Crusher (EZ Bar)", "other", "triceps", 0, 0, []],
    ["db-tate-press", "Tate Press (Dumbbell)", "other", "triceps", 0, 0, []],
    ["tricep-kickbacks", "Triceps Kickback (Dumbbell)", "other", "triceps", 0, 0, []],
    ["tricpes-pushdowns", "Triceps Pushdown (Cable)", "other", "triceps", 0, 0, []],
    ["triceps-pushdown-supinated", "Triceps Pushdown (Reverse Grip)", "other", "triceps", 0, 0, []],
    ["triceps-pushdown-neutral", "Triceps Pushdown (Rope)", "other", "triceps", 0, 0, []],
    ["triceps-pushdown-pronated", "Triceps Pushdown (Straight Bar)", "other", "triceps", 0, 0, []],
    ["wrist-extensions", "Reverse Wrist Curl", "other", "forearms", 0, 0, []],
    ["wrist-curls", "Wrist Curl", "other", "forearms", 0, 0, []],
    ["competition-squat", "Competition Squat", "squat", "quads", 1, 0, ["glutes"]],
    ["box-squat", "Box Squat", "squat", "quads", 0, 0, ["glutes"]],
    ["double-paused-squat", "Double-Paused Squat", "squat", "quads", 0, 0, ["glutes"]],
    ["highbar-squat", "High-Bar Squat", "squat", "quads", 0, 0, ["glutes"]],
    ["paused-highbar-squat", "Paused High-Bar Squat", "squat", "quads", 0, 0, ["glutes"]],
    ["paused-ssb-squat", "Paused Safety Bar Squat", "squat", "quads", 0, 0, ["glutes"]],
    ["paused-squat", "Paused Squat", "squat", "quads", 0, 0, ["glutes"]],
    ["pin-squat", "Pin Squat", "squat", "quads", 0, 0, ["glutes"]],
    ["platz-squat", "Platz Squat (Heels Elevated)", "squat", "quads", 0, 0, ["glutes"]],
    ["ssb-squat", "Safety Bar Squat", "squat", "quads", 0, 0, ["glutes"]],
    ["tempo-squat", "Tempo Squat", "squat", "quads", 0, 0, ["glutes"]],
    ["belt-squat", "Belt Squat", "other", "quads", 0, 0, ["glutes"]],
    ["bulgarian-split-squats", "Bulgarian Split Squat", "other", "quads", 0, 0, ["glutes"]],
    ["bb-cosssac-sq", "Cossack Squat (Barbell)", "other", "quads", 0, 0, ["hips", "glutes"]],
    ["deficit-bulgarian-split-squat", "Deficit Bulgarian Split Squat", "other", "quads", 0, 0, ["glutes"]],
    ["reverse-deficit-lunge", "Deficit Reverse Lunge", "other", "quads", 0, 0, ["glutes"]],
    ["front-squat", "Front Squat", "other", "quads", 0, 0, ["glutes"]],
    ["front-foot-elevated-split-squat", "Front-Foot Elevated Split Squat", "other", "quads", 0, 0, ["glutes"]],
    ["front-foot-elevated-split-squat-smith", "Front-Foot Elevated Split Squat (Smith Machine)", "other", "quads", 0, 0, ["glutes"]],
    ["goblet-squat", "Goblet Squat", "other", "quads", 0, 0, ["glutes"]],
    ["hack-squat", "Hack Squat (Machine)", "other", "quads", 0, 0, ["glutes"]],
    ["quad-extension", "Leg Extension (Machine)", "other", "quads", 0, 0, []],
    ["leg-press", "Leg Press", "other", "quads", 0, 0, ["glutes"]],
    ["pendulum-squat-machine", "Pendulum Squat (Machine)", "other", "quads", 0, 0, ["glutes"]],
    ["split-squat-dumbbell", "Split Squat (Dumbbell)", "other", "quads", 0, 0, ["glutes"]],
    ["landmine-split-sq", "Split Squat (Landmine)", "other", "quads", 0, 0, ["glutes"]],
    ["step-up-dumbbell", "Step-Up (Dumbbell)", "other", "quads", 0, 0, ["glutes"]],
    ["walking-lunge-dumbbell", "Walking Lunge (Dumbbell)", "other", "quads", 0, 0, ["glutes"]],
    ["rdl-deadlift", "Romanian Deadlift", "deadlift", "hamstrings", 0, 0, ["glutes", "back"]],
    ["snatch-grip-deadlift-rdl", "Snatch-Grip Romanian Deadlift", "deadlift", "hamstrings", 0, 0, ["glutes", "back"]],
    ["stiff-leg-deadlift", "Stiff-Leg Deadlift", "deadlift", "hamstrings", 0, 0, ["glutes", "back"]],
    ["tempo-romanian-deadlift", "Tempo Romanian Deadlift (4-0-1-1)", "deadlift", "hamstrings", 0, 0, ["glutes", "back"]],
    ["split-rdl-b-stance-rdl", "B-Stance Romanian Deadlift (Dumbbell)", "other", "hamstrings", 0, 0, ["glutes"]],
    ["belt-squat-rdl", "Belt Squat Romanian Deadlift", "other", "hamstrings", 0, 0, ["glutes", "back"]],
    ["bb-good-morning", "Good Morning", "other", "hamstrings", 0, 0, ["glutes", "back"]],
    ["hamstring-strengthening-with-slide-plates", "Hamstring Slide Curl", "other", "hamstrings", 0, 1, []],
    ["leg-curl-machine", "Leg Curl (Machine)", "other", "hamstrings", 0, 0, []],
    ["laying-hamstring-curl", "Lying Leg Curl (Machine)", "other", "hamstrings", 0, 0, []],
    ["nordic-hamstring-curl", "Nordic Hamstring Curl", "other", "hamstrings", 0, 1, []],
    ["db-rdl-deadlift", "Romanian Deadlift (Dumbbell)", "other", "hamstrings", 0, 0, ["glutes", "back"]],
    ["seated-hamstring-curl", "Seated Leg Curl (Machine)", "other", "hamstrings", 0, 0, []],
    ["single-leg-romanian-deadlift-dumbbell", "Single-Leg Romanian Deadlift (Dumbbell)", "other", "hamstrings", 0, 0, ["glutes"]],
    ["standing-hamstring-curl", "Standing Leg Curl (Machine)", "other", "hamstrings", 0, 0, []],
    ["swiss-ball-leg-curl", "Swiss Ball Leg Curl", "other", "hamstrings", 0, 1, []],
    ["glute-bridge", "Glute Bridge", "other", "glutes", 0, 0, ["hamstrings"]],
    ["hip-thrust", "Hip Thrust", "other", "glutes", 0, 0, ["hamstrings"]],
    ["kettlebell-swing", "Kettlebell Swing", "other", "glutes", 0, 1, ["hamstrings"]],
    ["reverse-hyperextension", "Reverse Hyperextension", "other", "glutes", 0, 0, ["hamstrings"]],
    ["rower-abduction-adduction", "Adductor Slide (Rowing Machine)", "other", "hips", 0, 0, []],
    ["copenhagen-adduction", "Copenhagen Adduction", "other", "hips", 0, 1, []],
    ["cable-abduction", "Hip Abduction (Cable)", "other", "hips", 0, 0, []],
    ["hip-adduction-cable", "Hip Adduction (Cable)", "other", "hips", 0, 0, []],
    ["hip-airplane", "Hip Airplane", "other", "hips", 0, 1, []],
    ["hip-airplane-kettlebell", "Hip Airplane (Kettlebell)", "other", "hips", 0, 1, []],
    ["landamine-hip-airplane", "Hip Airplane (Landmine)", "other", "hips", 0, 1, []],
    ["kettlebell-hip-flexor-strength", "Hip Flexor Raise (Kettlebell)", "other", "hips", 0, 1, []],
    ["psoas-back-rock", "Psoas Back Rock", "other", "hips", 0, 1, []],
    ["psoas-march-cable", "Psoas March (Cable)", "other", "hips", 0, 0, []],
    ["seated-calf-raise", "Seated Calf Raise (Machine)", "other", "calves", 0, 0, []],
    ["standing-calf-raise", "Standing Calf Raise", "other", "calves", 0, 0, []],
    ["ab-wheel-rollout", "Ab Wheel Rollout", "other", "core", 0, 1, []],
    ["cable-crunch", "Cable Crunch", "other", "core", 0, 0, []],
    ["candle-raise", "Candle Raise", "other", "core", 0, 1, []],
    ["dead-bugs", "Dead Bug", "other", "core", 0, 0, []],
    ["leg-raises", "Hanging Leg Raise", "other", "core", 0, 0, []],
    ["hollow-body-hold-band", "Hollow Body Hold (Band Resisted)", "other", "core", 0, 1, []],
    ["pallof-press-cable", "Pallof Press (Cable)", "other", "core", 0, 1, []],
    ["plank", "Plank", "other", "core", 0, 1, []],
    ["reverse-crunch", "Reverse Crunch", "other", "core", 0, 1, []],
    ["incline-bench-reverse-crunch", "Reverse Crunch (Incline Bench)", "other", "core", 0, 1, []],
    ["ghd-russian-twist", "Russian Twist (GHD)", "other", "core", 0, 0, []],
    ["side-bend-roman-chair", "Side Bend (Roman Chair)", "other", "core", 0, 0, []],
    ["side-plank", "Side Plank", "other", "core", 0, 1, []],
    ["starfish", "Starfish", "other", "core", 0, 1, []],
    ["suitcase-carry", "Suitcase Carry", "other", "core", 0, 1, []],
    ["farmer-s-carry", "Farmer's Carry", "other", "full", 0, 1, []],
    ["hang-clean", "Hang Clean", "other", "full", 0, 0, []],
    ["kb-overhead-carry", "Overhead Carry (Kettlebell)", "other", "full", 0, 1, []],
    ["power-snach", "Power Snatch", "other", "full", 0, 0, []],
    ["snach-grip-balance", "Snatch Balance", "other", "full", 0, 0, []],
    // dodane z planami z katalogu (11.2026)
    ["halting-deadlift", "Halting Deadlift (to Knees)", "deadlift", "back", 0, 0, ["hamstrings", "glutes"]],
    ["barbell-lunge", "Lunge (Barbell)", "other", "quads", 0, 0, ["glutes"]],
    ["calf-press-leg-press", "Calf Press (Leg Press)", "other", "calves", 0, 0, []],
  ];
  // identyfikatory z pierwszej, małej biblioteki startowej (do 11.2026) → odpowiedniki w obecnej
  const OLD = { "overhead-press": "press", "pull-up": "pullup", "dumbbell-curl": "db-curl", "dumbbell-lateral-raise": "db-lateral-raise", "dumbbell-row": "single-arm-db-row",
    "chest-supported-row": "chest-supported-row-machine", "triceps-pushdown": "tricpes-pushdowns", "walking-lunge": "walking-lunge-dumbbell", "back-extension": "hyper-extensions",
    "hanging-leg-raise": "leg-raises", "incline-bench-press": "incline-barbell-bench-press-30", "dumbbell-shoulder-press": "db-ohp", "paused-deadlift": "bottom-paused-deadlift", "deficit-deadlift": "deficit-comp-deadlift" };
  const BY_ID = new Map(LIB.map((r) => [r[0], r]));
  const make = ([id, name, family, muscle, comp, bw, sec]) => ({ id, name, family, muscle, sec: [...(sec || [])], comp: !!comp, max: null, bw: !!bw, prog: { m: "none", step: 0 }, used: false });
  function library() {
    const out = {};
    for (const r of LIB) out[r[0]] = make(r);
    return out;
  }
  // partia mięśniowa po id albo nazwie (dla ćwiczeń z biblioteki)
  const BY_NAME = new Map(LIB.map((r) => [r[1].toLowerCase(), r]));
  const rowOf = (x) => BY_ID.get(x.id) || BY_NAME.get(String(x.name || "").toLowerCase()) || null;
  function muscleOf(x) { const r = rowOf(x); return r ? r[3] : null; }
  function secOf(x) { const r = rowOf(x); return r ? [...(r[6] || [])] : null; }
  // Wpis planu: T = top set na RPE z progresją +0,5/tydz., B = serie zejściowe −x% z top seta,
  // R = seria na RPE bez progresji, A = akcesorium (ciężar dobierasz, docelowe RPE)
  const T = (ex, sets, reps, rpe) => ({ exId: ex, sets: String(sets), reps: String(reps), type: "rpe", value: rpe, rpe: null, prog: { m: "rpe_step", step: 0.5 }, note: null, top: true });
  const B = (ex, sets, reps, pct) => ({ exId: ex, sets: String(sets), reps: String(reps), type: "pct_top", value: pct, rpe: null, prog: { m: "none", step: 0 }, note: null, back: true });
  const R = (ex, sets, reps, rpe, prog) => ({ exId: ex, sets: String(sets), reps: String(reps), type: "rpe", value: rpe, rpe: null, prog: prog ? { m: "rpe_step", step: 0.5 } : { m: "none", step: 0 }, note: null });
  const A = (ex, sets, reps, rpe, note) => ({ exId: ex, sets: String(sets), reps: String(reps), type: "kg", value: null, rpe: String(rpe), prog: { m: "none", step: 0 }, note: note || null, acc: true });

  // Ciężary na start liczone z „ciężaru na 5 powtórzeń z 2 w zapasie” (ok. 81% 1RM). Bez niego: pusty gryf / typowe minimum.
  const SQ = "competition-squat", BP = "competition-bench-press", DL = "competition-deadlift", OHP = "press", ROW = "barbell-row";
  const DEF = { [SQ]: 20, [BP]: 20, [OHP]: 20, [ROW]: 30, [DL]: 40 };
  const tierOf = (tier) => (tier ? { tier } : {});
  // L = stały ciężar z progresją liniową: rośnie po każdym treningu, w którym zrobisz wszystkie powtórzenia
  //     (w planie liczony na bieżąco z ostatniego wyniku); f = ułamek „ciężaru na 5” dla pierwszego treningu
  const L = (ex, sets, reps, step, f, note, tier) => ({ exId: ex, sets: String(sets), reps: String(reps), type: "kg", value: null, rpe: null, prog: { m: "linear", step }, note: note || null, f, ...tierOf(tier) });
  // D = double progression: zakres powtórzeń, ciężar w górę, gdy dojdziesz do górnej granicy
  const D = (ex, sets, reps, step, f, note, tier) => ({ ...L(ex, sets, reps, step, f, note, tier), prog: { m: "double", step } });
  // K = ciężar dobierasz sam (akcesoria w planach bez RPE)
  const K = (ex, sets, reps, note, tier) => ({ exId: ex, sets: String(sets), reps: String(reps), type: "kg", value: null, rpe: null, prog: { m: "none", step: 0 }, note: note || null, ...tierOf(tier) });
  // P = seria w % Training maxa; ref = TM innego boju (np. przysiad przedni z TM przysiadu)
  const P = (ex, sets, reps, pct, note, ref) => ({ exId: ex, sets: String(sets), reps: String(reps), type: "pct_max", value: pct, rpe: null, prog: { m: "none", step: 0 }, note: note || null, ...(ref ? { refEx: ref } : {}) });
  // W = rozpiska „procent x powtórzenia [x serie]”, np. "50x5 60x4x2 75x3+"; „+” = seria na maksa powtórzeń
  const W = (ex, spec, ref) => spec.trim().split(/\s+/).map((t) => {
    const m = t.match(/^([\d.]+)x(\d+(?:-\d+)?)(\+?)(?:x(\d+))?$/);
    if (!m) throw new Error("Starter: zła rozpiska " + t);
    return P(ex, m[4] || 1, m[2], +m[1], m[3] ? "ile się da (min. " + m[2].split("-")[0] + ")" : null, ref);
  });
  const note1 = (list, note) => list.map((e, i) => (i === 0 ? { ...e, note } : e));
  // rotacja treningów: kolejne sesje biorą kolejne szablony (A, B, A | B, A, B …), perWeek sesji w tygodniu
  const rot = (tpl, perWeek, weeks) => Array.from({ length: weeks }, (_, w) => Array.from({ length: perWeek }, (_, i) => tpl[(w * perWeek + i) % tpl.length]));
  const rep = (days, weeks) => Array.from({ length: weeks }, () => days);

  // ---- 5×5 (StrongLifts)
  const SL_A = ["Trening A", [L(SQ, 5, 5, 2.5, 0.85), L(BP, 5, 5, 2.5, 0.85), L(ROW, 5, 5, 2.5, 0.85)]];
  const SL_B = ["Trening B", [L(SQ, 5, 5, 2.5, 0.85), L(OHP, 5, 5, 2.5, 0.85), L(DL, 1, 5, 5, 0.85)]];

  // ---- GZCLP (Cody Lefever)
  const G1 = "T1 · 5×3, ostatnia seria ile się da. Nie wyjdzie: ten sam ciężar 6×2, potem 10×1";
  const G2 = "T2 · 3×10. Nie wyjdzie: ten sam ciężar 3×8, potem 3×6";
  const G3 = "T3 · ostatnia seria ile się da; 25+ powtórzeń → dodaj ciężar";
  const GZ = [
    ["A1 · Przysiad", [L(SQ, 5, 3, 5, 0.9, G1, "T1"), L(BP, 3, 10, 2.5, 0.7, G2, "T2"), K("lat-pulldown", 3, 15, G3, "T3")]],
    ["B1 · Wyciskanie nad głowę", [L(OHP, 5, 3, 2.5, 0.9, G1, "T1"), L(DL, 3, 10, 5, 0.7, G2, "T2"), K("single-arm-db-row", 3, 15, G3, "T3")]],
    ["A2 · Wyciskanie leżąc", [L(BP, 5, 3, 2.5, 0.9, G1, "T1"), L(SQ, 3, 10, 5, 0.7, G2, "T2"), K("lat-pulldown", 3, 15, G3, "T3")]],
    ["B2 · Martwy ciąg", [L(DL, 5, 3, 5, 0.9, G1, "T1"), L(OHP, 3, 10, 2.5, 0.7, G2, "T2"), K("single-arm-db-row", 3, 15, G3, "T3")]],
  ];

  // ---- Reddit PPL (Metallicadpa)
  const PULL_ACC = [D("lat-pulldown", 3, "8-12", 2.5), D("seated-cable-row", 3, "8-12", 2.5), D("facepulls", 5, "15-20", 2.5), D("db-curls-hammer", 4, "8-12", 2.5), D("db-curl", 4, "8-12", 2.5)];
  const PUSH_ACC = [D("incline-db-bench", 3, "8-12", 2.5), D("tricpes-pushdowns", 3, "8-12", 2.5, 0, "w superserii z unoszeniem bokiem"), D("overhead-extension", 3, "8-12", 2.5, 0, "w superserii z unoszeniem bokiem"), D("db-lateral-raise", 6, "15-20", 2.5, 0, "na zmianę z ćwiczeniami na triceps")];
  const LEGS = ["Nogi", [L(SQ, 3, 5, 2.5, 0.85, "2×5, ostatnia seria ile się da"), D("rdl-deadlift", 3, "8-12", 2.5), D("leg-press", 3, "8-12", 5), D("leg-curl-machine", 3, "8-12", 2.5), D("standing-calf-raise", 5, "8-12", 2.5)]];
  const PPL = [
    ["Pull · martwy ciąg", [L(DL, 1, 5, 5, 0.85, "1 seria: ile się da (min. 5)"), ...PULL_ACC]],
    ["Push · wyciskanie leżąc", [L(BP, 5, 5, 2.5, 0.85, "4×5, ostatnia seria ile się da", "main"), D(OHP, 3, "8-12", 2.5, 0, null, "acc"), ...PUSH_ACC]],
    LEGS,
    ["Pull · wiosłowanie", [L(ROW, 5, 5, 2.5, 0.85, "4×5, ostatnia seria ile się da"), ...PULL_ACC]],
    ["Push · wyciskanie nad głowę", [L(OHP, 5, 5, 2.5, 0.85, "4×5, ostatnia seria ile się da", "main"), D(BP, 3, "8-12", 2.5, 0, null, "acc"), ...PUSH_ACC]],
    LEGS,
  ];

  // ---- PHUL (Brandon Campbell)
  const PHUL = [
    ["Góra · siła", [D(BP, 3, "3-5", 2.5, 1), D("incline-db-bench", 3, "6-10", 2.5), D(ROW, 3, "3-5", 2.5, 1), D("lat-pulldown", 3, "6-10", 2.5), D(OHP, 3, "5-8", 2.5, 0.9), D("bb-curl", 2, "6-10", 2.5), D("skull-crushers-barbell", 2, "6-10", 2.5)]],
    ["Dół · siła", [D(SQ, 3, "3-5", 2.5, 1), D(DL, 3, "3-5", 2.5, 1), D("leg-press", 4, "10-15", 5), D("laying-hamstring-curl", 3, "6-10", 2.5), D("standing-calf-raise", 4, "6-10", 2.5)]],
    ["Góra · objętość", [D("incline-barbell-bench-press-30", 3, "8-12", 2.5), D("db-pec-fly", 3, "8-12", 2.5), D("seated-cable-row", 3, "8-12", 2.5), D("single-arm-db-row", 3, "8-12", 2.5), D("db-lateral-raise", 3, "8-12", 2.5), D("incline-curl-dumbbell", 3, "8-12", 2.5), D("cable-overhead-triceps-extension", 3, "8-12", 2.5)]],
    ["Dół · objętość", [D("front-squat", 3, "8-12", 2.5), D("barbell-lunge", 3, "8-12", 2.5), D("quad-extension", 3, "10-15", 2.5), D("seated-hamstring-curl", 3, "10-15", 2.5), D("seated-calf-raise", 3, "8-12", 2.5), D("calf-press-leg-press", 3, "8-12", 5)]],
  ];

  // ---- nSuns 5/3/1 LP, wersja 4 dni (% Training maxa)
  const NS_TM = "seria na maksa: od niej zależy TM na następny tydzień (0–1 powt. bez zmian, 2–3: +2,5 kg, 4–5: +2,5–5 kg, 6 i więcej: +5–7,5 kg)";
  const NS = (list) => list.map((e) => (e.reps === "1" && e.note ? { ...e, note: NS_TM } : e));
  const NSUNS = [
    ["Dzień 1 · Wyciskanie (objętość) + OHP", [...W(BP, "65x8 75x6 85x4x3 80x5 75x6 70x7 65x8+"), ...W(OHP, "50x6 60x5 70x3 70x5 70x7 70x4 70x6 70x8"), D("lat-pulldown", 3, "8-12", 2.5), D("db-curl", 4, "8-12", 2.5)]],
    ["Dzień 2 · Przysiad + martwy sumo", [...NS(W(SQ, "75x5 85x3 95x1+ 90x3 85x3 80x3 75x5 70x5 65x5+")), ...W("sumo-deadlift", "50x5 60x5 70x3 70x5 70x7 70x4 70x6 70x8", DL), K("leg-raises", 3, 12), D("quad-extension", 3, "8-12", 2.5)]],
    ["Dzień 3 · Wyciskanie (ciężko) + wąskie", [...NS(W(BP, "75x5 85x3 95x1+ 90x3 85x5 80x3 75x5 70x3 65x5+")), ...W("close-grip-bench-press", "40x6 50x5 60x3 60x5 60x7 60x4 60x6 60x8", BP), D("tricpes-pushdowns", 3, "8-12", 2.5), D("db-curls-hammer", 4, "8-12", 2.5)]],
    ["Dzień 4 · Martwy + przysiad przedni", [...NS(W(DL, "75x5 85x3 95x1+ 90x3 85x3 80x3 75x3 70x3 65x3+")), ...W("front-squat", "35x5 45x5 55x3 55x5 55x7 55x4 55x6 55x8", SQ), K("ab-wheel-rollout", 3, 12), K("chinups", 3, 8)]],
  ];

  // ---- Candito 6 Week Strength (% maksa)
  const CA = (r1, r2) => [K("single-arm-db-row", r1.split(",").length, r1, "akcesorium (opcjonalne)"), K("db-ohp", r2.split(",").length, r2, "akcesorium (opcjonalne)"), K("pullup", r2.split(",").length, r2, "akcesorium (opcjonalne)")];
  const CA1 = CA("10,10,8,6", "12,12,10,8"), CA2 = CA("10,8,8", "10,8,6"), CA3 = CA("6,6,6", "6,6,6"), CA5 = CA("8,6,6", "8,6,6");
  const CB1 = W(BP, "50x10 67.5x10 75x8 77.5x6"), CB2 = W(BP, "72.5x10 77.5x8 80x6-8"), CB3 = W(BP, "85x4-6x3");
  const GRIND = "ile się da czysto (1–4); skończ, zanim kolejne powtórzenie byłoby bardzo ciężkie";
  const CANDITO = [
    [["Dzień 1 · Dół", [...W(SQ, "80x6x4"), ...W(DL, "80x6x2")]], ["Dzień 2 · Góra", [...CB1, ...CA1]], ["Dzień 3 · Dół", [...W(SQ, "70x8x4"), ...W(DL, "70x8x2")]], ["Dzień 4 · Góra", [...CB1, ...CA1]], ["Dzień 5 · Góra", [...W(BP, "80x1+"), ...CA1]]],
    [["Dzień 1 · Dół", [...note1(W(SQ, "80x8-10+"), "ile się da, maksymalnie 10"), ...W(SQ, "80x3x5"), K("stiff-leg-deadlift", 3, 8)]], ["Dzień 2 · Góra", [...CB2, ...CA2]],
     ["Dzień 3 · Dół", [...note1(W(SQ, "80x7-10+"), "ile się da, maksymalnie 10"), ...note1(W(SQ, "80x3x10"), "w oryginale serie trójek ok. 5 kg lżej"), K("stiff-leg-deadlift", 3, 8)]], ["Dzień 4 · Góra", [...CB2, ...CA2]], ["Dzień 5 · Góra", [...W(BP, "80x1+"), ...CA2]]],
    [["Dzień 1 · Dół", [...W(SQ, "85x4-6x3"), ...W(DL, "87.5x3-6x2")]], ["Dzień 2 · Góra", [...CB3, ...CA3]], ["Dzień 3 · Dół", [...W(SQ, "85x4-6"), K("stiff-leg-deadlift", 1, 8)]], ["Dzień 4 · Góra", [...CB3, ...CA3]]],
    [["Dzień 1 · Dół", [...W(SQ, "90x3x3"), K("stiff-leg-deadlift", 2, 6)]], ["Dzień 2 · Góra", [...W(BP, "87.5x3 90x3x2"), ...CA1]], ["Dzień 3 · Dół", [...W(SQ, "90x3 95x1-2"), ...W(DL, "90x3 95x1-2")]], ["Dzień 4 · Góra", [...W(BP, "87.5x3 90x2-4 95x1-2"), ...CA1]]],
    [["Dzień 1 · Dół", [...note1(W(SQ, "97.5x1-4+"), GRIND), ...note1(W(DL, "67.5x4 70x4 72.5x2"), "lekko i szybko")]], ["Dzień 2 · Góra", [...note1(W(BP, "97.5x1-4+"), GRIND), ...CA5]], ["Dzień 3 · Dół", [...note1(W(DL, "97.5x1-4+"), GRIND)]]],
    [["Dzień 1 · Dół · lżej lub test", [...W(SQ, "80x6x4"), ...W(DL, "80x6x2")]], ["Dzień 2 · Góra · lżej lub test", [...CB1, ...CA1]], ["Dzień 3 · Dół · lżej lub test", [...W(SQ, "70x8x4"), ...W(DL, "70x8x2")]], ["Dzień 4 · Góra · lżej lub test", [...CB1, ...CA1]]],
  ];

  // ---- Sheiko #29 (blok przygotowawczy, % maksa)
  const HD = "halting-deadlift", BLK = "block-pull", DEFDL = "deficit-comp-deadlift", FS = "front-squat", DBB = "flat-db-bench", GM = "bb-good-morning", SKULL = "skull-crushers-barbell";
  const AUX = "drugie podejście w tym treningu";
  const SHEIKO = [
    [["Dzień 1", [...W(BP, "50x5 60x4x2 70x3x2 75x3x5"), ...W(SQ, "50x5 60x5x2 70x5x5"), ...note1(W(BP, "50x5 60x5 70x4x4"), AUX), K(DBB, 5, 10), K(GM, 5, 5)]],
     ["Dzień 2", [...note1(W(HD, "50x3 60x3x2 70x3x2 75x3x4", DL), "martwy do kolan, % maksa w martwym"), K(DBB, 4, 6), K(SKULL, 5, 5), ...note1(W(BLK, "55x4 65x4 75x4x2 85x3x4", DL), "% maksa w martwym"), K("barbell-lunge", 5, 5), K("leg-raises", 3, 10)]],
     ["Dzień 3", [...W(BP, "50x5 60x5 70x4 75x3x2 80x2x2 75x3x2 70x4 60x6 50x8"), K(DBB, 5, 10), ...W(SQ, "50x5 60x4x2 70x3x2 75x3x5"), K(GM, 5, 5)]]],
    [["Dzień 1", [...W(SQ, "50x5 60x4 70x3x2 80x2x5"), ...W(BP, "50x5 60x4 70x3x2 80x3x5"), K(DBB, 5, 10), K(SKULL, 5, 10), ...W(FS, "45x3x2 55x3x2 60x2x4"), K(GM, 5, 5)]],
     ["Dzień 2", [...note1(W(HD, "50x3 60x3 70x3x2 75x2x4", DL), "martwy do kolan, % maksa w martwym"), ...W(BP, "50x6 60x6x2 65x6x4"), K(DBB, 5, 10), ...note1(W(BLK, "55x4 65x4 75x4x2 80x4x4", DL), "% maksa w martwym"), K("barbell-lunge", 5, 5)]],
     ["Dzień 3", [...W(SQ, "50x5 60x4 70x3x2 80x2x5"), ...W(BP, "50x5 60x4 70x3x2 80x2x2 75x3 65x5 55x7"), K(DBB, 5, 10), ...note1(W(SQ, "50x5 60x5x2 70x4x4"), AUX), K(GM, 5, 5)]]],
    [["Dzień 1", [...W(SQ, "55x5 65x4 75x3x2 85x2x4"), ...W(BP, "50x5 60x4 70x3x2 80x3x6"), K(DBB, 5, 10), K(SKULL, 5, 10), ...note1(W(SQ, "50x3 60x3 70x3 80x3x4"), AUX), K(GM, 5, 5)]],
     ["Dzień 2", [...note1(W(DEFDL, "50x3x2 60x3x2 65x3x4", DL), "% maksa w martwym"), ...W(BP, "50x5 60x4 70x3x2 80x2x3 85x2x2 80x3x2"), K(DBB, 5, 10), ...note1(W(BLK, "60x4 70x4x2 80x3x2 90x2x3", DL), "% maksa w martwym"), K("barbell-lunge", 5, 5)]],
     ["Dzień 3", [...W(SQ, "50x5 60x4 70x3x2 80x3x6"), ...W(BP, "50x5 60x4 70x3x2 80x3x7"), K(DBB, 5, 10), K(OHP, 5, 4), K(GM, 5, 5)]]],
    [["Dzień 1", [...W(SQ, "50x5 60x4 70x3x2 80x3x5"), ...W(BP, "55x5 65x5 75x4x5"), K(DBB, 5, 10), K(SKULL, 5, 8), ...W(FS, "40x5x2 50x4x2 60x3x3"), K(GM, 5, 5)]],
     ["Dzień 2", [...W(BP, "50x5 60x4 70x3x2 80x3x2 85x2x3"), ...W(DL, "50x3 60x3 70x3x2 80x3x2 85x2x3 80x2x3"), ...note1(W(BP, "50x5 60x5 70x5x4"), AUX), K(DBB, 5, 10)]],
     ["Dzień 3", [...W(SQ, "50x5 60x4 70x3x2 80x3x6"), ...W(BP, "50x6 60x5 70x4x2 80x3x2 85x2x2 80x3x2 70x4 60x6 50x8"), K(DBB, 5, 10), K(SKULL, 5, 8), K(GM, 5, 5), K("leg-raises", 3, 10)]]],
  ];

  const PROGRAMS = [
    { id: "fbw5x5", level: "beg", kind: "linear", name: "5×5 (StrongLifts)", days: 3, lifts: [SQ, BP, DL, OHP, ROW],
      desc: "Pełne ciało 3 razy w tygodniu, treningi A i B na zmianę: tydzień A-B-A, następny B-A-B. Ciężar rośnie po każdym treningu, w którym zrobisz wszystkie powtórzenia (+2,5 kg, martwy +5 kg). 3 nieudane treningi z rzędu w jednym boju: zejdź o 10%.",
      cycle: 2, weeks: rot([SL_A, SL_B], 3, 4) },
    { id: "gzclp", level: "beg", kind: "linear", name: "GZCLP", days: 3, lifts: [SQ, BP, DL, OHP],
      desc: "Metoda Cody'ego Lefevera: 4 treningi (A1, B1, A2, B2) po kolei, 3 razy w tygodniu. Każdy trening: bój ciężko (T1, 5×3), drugi bój średnio (T2, 3×10) i lżejsze ćwiczenie (T3, 3×15). Ciężar rośnie po każdym udanym treningu; gdy nie wychodzi, zmieniasz schemat serii (opis przy ćwiczeniu).",
      cycle: 4, weeks: rot(GZ, 3, 4) },
    { id: "531beg", level: "beg", kind: "531", name: "5/3/1 dla początkujących", days: 3, lifts: [SQ, BP, DL, OHP], fsl: true, cycleWeeks: 3,
      desc: "Program Jima Wendlera: 3 dni, dwa boje dziennie w procentach Training maxa, cykl 3 tygodni bez lżejszego tygodnia. Po seriach głównych 5×5 lżej (FSL). Po każdym cyklu TM: +2,5 kg wyciskania, +5 kg przysiad i martwy. Akcesoria: 50–100 powtórzeń pchania, ciągnięcia i nóg/brzucha.",
      mains: [[SQ, BP], [DL, OHP], [BP, SQ]],
      assist: [[K("leg-raises", 5, 10), K("chinups", 5, 10), K("push-up", 5, 15)],
               [K("dips", 5, 10), K("inverted-row", 5, 10), K("bulgarian-split-squats", 5, 10)],
               [K("leg-raises", 5, 10), K("pullup", 5, 10), K("push-up", 5, 15)]] },
    { id: "ppl", level: "beg", kind: "linear", name: "Reddit PPL (Metallicadpa)", days: 6, lifts: [SQ, BP, DL, OHP, ROW],
      desc: "Push, pull, nogi dwa razy w tygodniu (6 dni). Bój główny: progresja liniowa po każdym udanym treningu (+2,5 kg, martwy +5 kg), ostatnia seria ile się da. Akcesoria w zakresie powtórzeń: ciężar w górę, gdy dojdziesz do górnej granicy.",
      cycle: 1, weeks: rep(PPL, 2) },
    { id: "nsuns", level: "mid", kind: "pct", name: "nSuns 5/3/1 · 4 dni", days: 4, lifts: [BP, SQ, DL, OHP], tm: 0.9, label: "% Training maxa, progres co tydzień",
      desc: "Dużo serii na bojach: 9 serii boju głównego i 8 drugiego. Seria „1+” decyduje, o ile podnieść Training max na następny tydzień (opis przy serii). OHP: +2,5 kg TM, gdy zrobisz wszystkie serie. Akcesoria dowolne, 2–3 na trening.",
      weeks: rep(NSUNS, 4) },
    { id: "531bbb", level: "mid", kind: "531", name: "5/3/1 Boring But Big", days: 4, lifts: [OHP, DL, BP, SQ], bbb: true, cycleWeeks: 4,
      desc: "Program Jima Wendlera: 4 dni, jeden bój dziennie w procentach Training maxa, potem 5×10 na 50% TM tego samego boju. Cykl 4 tygodni, ostatni lżejszy. Po cyklu TM: +2,5 kg wyciskania, +5 kg przysiad i martwy.",
      mains: [[OHP], [DL], [BP], [SQ]],
      assist: [[K("chinups", 5, 10)], [K("leg-raises", 5, 15)], [K("single-arm-db-row", 5, 10)], [K("leg-curl-machine", 5, 10)]] },
    { id: "phul", level: "mid", kind: "linear", name: "PHUL", days: 4, lifts: [SQ, BP, DL, OHP, ROW], label: "zakres powtórzeń, ciężar rośnie z wynikami",
      desc: "Program Brandona Campbella: góra i dół dwa razy w tygodniu, dzień siłowy (3–5 powtórzeń) i dzień na masę (8–15). Każde ćwiczenie ma zakres powtórzeń: ciężar w górę, gdy dojdziesz do górnej granicy.",
      cycle: 1, weeks: rep(PHUL, 4) },
    { id: "candito", level: "mid", kind: "pct", name: "Candito · 6 tygodni", days: 5, lifts: [SQ, BP, DL], tm: 1, label: "% maksa, rozpiska na 6 tygodni",
      desc: "Program Jonnie'ego Candito na siłę w trójboju: tydzień objętości, tydzień wytrzymałości siłowej, potem coraz ciężej aż do serii na 97,5% w 5. tygodniu. W 6. tygodniu lżej albo test nowych maksów. Procenty liczone od Twojego maksa.",
      offs: { 5: [0, 1, 3, 4, 5], 4: [0, 1, 3, 4], 3: [0, 2, 4] }, weeks: CANDITO },
    { id: "sheiko29", level: "mid", kind: "pct", name: "Sheiko #29", days: 3, lifts: [SQ, BP, DL], tm: 1, label: "% maksa, rozpiska na 4 tygodnie",
      desc: "Blok przygotowawczy Borysa Szejki (4 tygodnie, 3 dni): dużo serii na umiarkowanym ciężarze (70–85%), wyciskanie na każdym treningu. Procenty od Twojego maksa; przysiad przedni od ok. 80% maksa w przysiadzie.",
      extra: { [FS]: [SQ, 0.8] }, weeks: SHEIKO },
    { id: "rpe3", level: "mid", kind: "rpe", name: "Trójbój na RPE · 3 dni", days: 3, lifts: [SQ, BP, DL],
      desc: "Top set i serie zejściowe (−10%), dni ciężkie i lżejsze. Ciężar dobiera aplikacja z Twoich wyników (RPE). Blok 4 tygodni, ostatni lżejszy.",
      plan: [
        ["Dzień 1 · ciężki przysiad", [T(SQ, 1, 4, 7.5), B(SQ, 2, 4, 10), T(BP, 1, 5, 7), B(BP, 3, 5, 10), R("rdl-deadlift", 3, 6, 7), A("lat-pulldown", 3, 10, 8), A("ab-wheel-rollout", 3, "MAX", 8)]],
        ["Dzień 2 · ciężki martwy", [T(DL, 1, 3, 7.5), B(DL, 2, 3, 10), T("2ct-paused-bench-press", 1, 3, 7.5), B("2ct-paused-bench-press", 3, 3, 10), R("paused-squat", 3, 4, 6), A("seated-cable-row", 3, 10, 8), A("hyper-extensions", 2, 12, 8)]],
        ["Dzień 3 · lekki", [R("highbar-squat", 3, 6, 6), R("close-grip-bench-press", 4, 6, 7, true), A("front-foot-elevated-split-squat", 3, 8, 8), A("chest-supported-row-machine", 3, 10, 8), A("db-lateral-raise", 2, 15, 8)]],
      ] },
    { id: "rpe4", level: "mid", kind: "rpe", name: "Trójbój na RPE · 4 dni", days: 4, lifts: [SQ, BP, DL],
      desc: "Jak wyżej, ale każdy bój ma swój dzień, a wyciskanie dwa. Ciężar dobiera aplikacja z RPE. Blok 4 tygodni, ostatni lżejszy.",
      plan: [
        ["Dzień 1 · przysiad", [T(SQ, 1, 3, 7.5), B(SQ, 3, 3, 10), R("rdl-deadlift", 3, 6, 7), A("leg-curl-machine", 3, 10, 8), A("ab-wheel-rollout", 3, "MAX", 8)]],
        ["Dzień 2 · wyciskanie", [T(BP, 1, 3, 7.5), B(BP, 3, 3, 10), A("chest-supported-row-machine", 3, 8, 8), R(OHP, 3, 6, 7), A("tricpes-pushdowns", 2, 12, 8)]],
        ["Dzień 3 · martwy", [T(DL, 1, 3, 7.5), B(DL, 2, 3, 10), R("paused-squat", 3, 4, 6), A("front-foot-elevated-split-squat", 3, 8, 8), A("hyper-extensions", 2, 12, 8)]],
        ["Dzień 4 · wyciskanie objętość", [T("2ct-paused-bench-press", 1, 4, 7), B("2ct-paused-bench-press", 3, 4, 10), R("close-grip-bench-press", 3, 6, 7), A("lat-pulldown", 3, 10, 8), A("db-lateral-raise", 2, 15, 8), A("db-curl", 2, 12, 8)]],
      ] },
  ];

  // 5/3/1: procenty TM i powtórzenia w tygodniach 1–4 (tydzień 4 = lżejszy)
  const W531 = [[65, 75, 85], [70, 80, 90], [75, 85, 95], [40, 50, 60]];
  const R531 = [[5, 5, 5], [3, 3, 3], [5, 3, 1], [5, 5, 5]];
  const strip = (x) => { const { top, back, acc, f, ...e } = x; return JSON.parse(JSON.stringify(e)); };

  /** Buduje tygodnie planu. w5: {exId: ciężar na 5 z 2 w zapasie}. roundTo, rpePct z silnika.
   *  Zwraca {weeks: [[{name, entries}]], bases: {exId: TM}, e1rm: {exId: kg}, rpeBlock, cycle, live, offs}. */
  function build(prog, w5, roundTo, rpePct) {
    const out = { weeks: [], bases: {}, e1rm: {}, rpeBlock: false, cycle: 0, live: false, offs: prog.offs || null };
    const est = (ex) => w5[ex] / 0.811; // szacowany 1RM z 5 powtórzeń przy RPE 8
    if (prog.kind === "linear") {
      // ciężar startowy tylko przy pierwszym wystąpieniu ćwiczenia (i poziomu T1/T2); dalej liczony na bieżąco z wyników
      out.live = true; out.cycle = prog.cycle || 1;
      const seen = new Set();
      out.weeks = prog.weeks.map((days) => days.map(([name, ents]) => ({ name, entries: ents.map((x) => {
        const e = strip(x);
        const key = x.exId + "|" + (x.tier || "");
        if (x.f && !seen.has(key)) { seen.add(key); e.value = w5[x.exId] > 0 ? Math.max(20, roundTo(w5[x.exId] * x.f, 2.5)) : DEF[x.exId] || 20; }
        return e;
      }) })));
    } else if (prog.kind === "531") {
      for (const ex of prog.lifts) if (w5[ex] > 0) out.bases[ex] = roundTo(est(ex) * 0.9, 2.5); // TM = 90% szacowanego 1RM
      const nw = prog.cycleWeeks || 4;
      for (let w = 0; w < nw; w++) {
        out.weeks.push(prog.mains.map((lifts, di) => {
          const entries = [];
          for (const ex of lifts) {
            W531[w].forEach((pct, i) => entries.push({ exId: ex, sets: "1", reps: String(R531[w][i]), type: "pct_max", value: pct, rpe: null, prog: { m: "none", step: 0 }, note: i === 2 && w < 3 ? "ostatnia seria: ile się da (min. " + R531[w][i] + ")" : null }));
            if (w < 3 && prog.fsl) entries.push({ exId: ex, sets: "5", reps: "5", type: "pct_max", value: W531[w][0], rpe: null, prog: { m: "none", step: 0 }, note: "FSL: jak pierwsza seria" });
            if (w < 3 && prog.bbb) entries.push({ exId: ex, sets: "5", reps: "10", type: "pct_max", value: 50, rpe: null, prog: { m: "none", step: 0 }, note: "BBB: 5×10 na 50% TM" });
          }
          for (const a of prog.assist[di] || []) entries.push(strip(a));
          return { name: `Dzień ${di + 1}` + (w === 3 ? " · lżej" : ""), entries };
        }));
      }
    } else if (prog.kind === "pct") {
      for (const ex of prog.lifts) if (w5[ex] > 0) out.bases[ex] = roundTo(est(ex) * (prog.tm || 1), 2.5);
      for (const [ex, [src, k]] of Object.entries(prog.extra || {})) if (out.bases[src]) out.bases[ex] = roundTo(out.bases[src] * k, 2.5);
      out.weeks = prog.weeks.map((days) => days.map(([name, ents]) => ({ name, entries: ents.map(strip) })));
    } else {
      out.rpeBlock = true;
      for (const ex of prog.lifts) if (w5[ex] > 0) out.e1rm[ex] = Math.round((w5[ex] / rpePct(5, 8)) * 10) / 10;
      out.weeks.push(prog.plan.map(([name, ents]) => ({ name, entries: ents.map(strip) })));
    }
    return out;
  }
  return { library, PROGRAMS, build, VERSION, MUSCLES, OLD, LIB: BY_ID, make, muscleOf, secOf };
})();
