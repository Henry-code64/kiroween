# Product: Study Slime

Kiroween 2026 hackathon, Frankenstein category. Team of two, one week. Cut scope before cutting quality of the MUST tier.

## Concept
A Halloween-themed study timer website with a pixel-art slime pet. The pet lives in an isometric corner room in the hero section. The timer sits below the hero. A webcam running a Teachable Machine model (in-browser, TensorFlow.js) classifies `focused`, `looking away`, `away`. Focused study earns stitches (currency) and EXP. These are spent in a separate Shop page on food, furniture and clothes for the pet. Progress is saved locally in the browser. No accounts, no backend. A desktop wrapper around the same web code is a possible stretch goal.

## Theme
Halloween with a Frankenstein twist: a stitched-together slime, patchwork items, mad-lab furniture, midnight palette. Friendly and cosy, not scary.

## Core loop
Study -> stay focused -> earn stitches and EXP -> customise the pet and room -> want to study again.

## Scope tiers
- MUST: hero room with a walking slime; timer with presets and scrolling-wheel adjustment; break step; webcam focus detection; stitches and EXP; Shop with 4 to 5 items per category; local save; Demo Mode; Gentle mode.
- SHOULD: rest corner; click reactions.
- LATER: locked items; export/import pet; desktop pop-out.

Do not start a SHOULD or LATER item until every MUST item works. Do not add features outside these tiers without asking.
