# How many lineups survive one opposing pick?

## Finding a shared bottleneck

Crosscheck treats a candidate name as a resource that can fill one role. It normalizes case, compatibility characters and whitespace, then excludes picks already used in the series. Hall’s marriage theorem gives a small exact test. Each of the 31 nonempty subsets of five roles needs at least as many distinct candidates as roles.

When coverage fails, the planner displays a group with the largest shortage and prefers smaller groups on ties. When coverage holds, any group with exactly enough names reveals choices that cannot be lost. A matching search fixes each candidate in turn and checks whether the other four roles can still be filled. The displayed assignment is one witness. A flexible pick can move across roles.

## Why try the deciding game?

In the fictional deciding game, Top and Jungle share the same two choices. The other three roles have independent pairs. That yields 2 × 2 × 2 × 2 = 16 assignments. Taking either shared choice removes all of them. Giving Jungle one more option doubles the assignments to 32 and protects the lineup against any single loss in this example.

The Python builder enumerates each ordered assignment for the two small examples and counts what survives each possible opposing pick. Selecting a card runs the browser planner against the chosen scenario and checks that both methods agree on feasibility. Counts measure coverage in the exercise. They say nothing about the probability of winning.

## Tools and checks

We used JetBrains PyCharm Community Edition 2020.3.1, build PC-203.6682.86, on the Python generator for the deciding-game exercise. We ran the IDE's command-line formatter on the generator and its offline inspector with the [Crosscheck inspection profile](.idea/inspectionProfiles/Crosscheck.xml). The inspector flagged the missing project interpreter and the spelling of “walkthrough” in the isolated inspection project. We kept the filename and ran the builder separately under Python 3.9.2. Codex assisted with implementation and testing. The application itself uses vanilla JavaScript, HTML and CSS.

- [Rules suite](tests/rules.cjs) checks 57 cases, including 4,000 synthetic candidate sets. For 2,000 of those it independently enumerates assignments to verify the lineup and viable role choices.
- [Interaction suite](tests/steps.cjs) exercises the page's event handlers with a simulated document. It covers guided steps, both Game 5 transfers, all 17 loss scenarios, duplicate picks, Undo and series export/import. It does not exercise native file dialogs.
- The Game 3 walkthrough was also exercised in Chrome. It showed the shortage, recovery, opposing pick and Undo.

The samples use fictional data only. Trial counts describe tests and do not estimate performance in real matches.
