# Product: Study Slime

Kiroween 2026 hackathon, Frankenstein category. 

## Concept
A virtual pet study timer website with a slime pet. The pet lives in an customizeable isometric room. The timer sits beside the slime room or below when the screen is minimised. A webcam running a Teachable Machine model (in-browser, TensorFlow.js) classifies `focused`, `distracted`, `away`. 
- Focused means that the user is detected to be studying. 
- Distracted is when the camera is detecting user doing something else beside being focused
- Away is when the user is not seen on the screen. 

User is awarded with coins when finishing a study session. These are spent in a separate Shop page furniture and clothes for the pet. Progress is saved locally in the browser. Accounts are optional: guests need no account and no backend. Signed-in players also keep a copy of their save in Supabase. A desktop wrapper around the same web code is a possible stretch goal.


## Core loop
Study -> stay focused -> earn coins and accessories (reward system) -> customise the pet and room -> motivates user to study.

## Scope tiers
- MUST: room with a walking slime; timer with presets and scrolling-wheel adjustment; break step; webcam focus detection; coins and EXP; Shop; local save; Demo Mode; Gentle mode.
- APPROVED EARLY: cloud save with optional login. The owner allowed it before Demo Mode on 2026-12-03.
- LATER: locked items; export/import pet; desktop pop-out.

Do not start a SHOULD or LATER item until every MUST item works. Do not add features outside these tiers without asking.
