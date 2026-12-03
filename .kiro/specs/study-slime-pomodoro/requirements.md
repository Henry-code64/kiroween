# Requirements Document

## Introduction

Study Slime is a virtual pet study timer. A slime lives in an isometric room on the Home page. A Pomodoro-style timer sits beside the room (below it on narrow screens). An optional webcam check classifies whether the user is focused. Finishing a study session earns coins and unlocks a random accessory. Coins are spent in a separate Shop page on furniture and decor for the room. Everything runs in the browser and is saved in `localStorage`. There are no accounts and no backend.

This document describes the app as it is built today: the Vite, React and TypeScript app in `src/`. The earlier vanilla JavaScript version in `pomodoro/` and `legacy/` is out of scope.

Related specs: the desktop companion is covered by `.kiro/specs/desktop-companion` and `.kiro/specs/desktop-wrapper`. Room editing rules are in `.kiro/steering/art-and-ui.md` and `.kiro/steering/data-model.md`.

## Glossary

- **App**: The Vite, React and TypeScript web app in `src/`.
- **Home**: The page with the Room, the timer and the webcam box.
- **Shop**: The page where the user buys room items and wears accessories.
- **Room**: The fixed 8x8 tile isometric room drawn on a canvas.
- **Slime**: The pet drawn from layered 64x64 art parts.
- **Timer**: The study and break timer, a pure reducer in `src/core/timer.ts`.
- **Phase**: One of `idle`, `study` or `break`.
- **Study_Session**: A run of the Timer in the `study` phase.
- **Break**: A run of the Timer in the `break` phase.
- **Break_Pending**: The state after a Study_Session finishes by itself, in which the user chooses the break length and then starts or skips the Break.
- **Focus_Model**: The Teachable Machine pose model bundled in `public/models/focus/`, running on PoseNet in `public/models/posenet/`.
- **Focus_State**: One of `focused`, `looking away` or `away`, derived from the Focus_Model. It is unknown while the camera is off, loading, or has no stable reading.
- **Distraction_Time**: Continuous time in a Study_Session during which the Focus_State is `looking away` or `away`.
- **Angry_Limit**: 2 minutes of Distraction_Time.
- **Mood**: One of `idle`, `happy`, `angry`, `sad` or `gifting`.
- **Reaction**: A `gifting` or `sad` Mood that lasts 6 seconds and overrides other Moods.
- **Coin**: The currency. One Coin is earned per whole minute of a Study_Session that finishes by itself. A Study_Session stopped early earns nothing.
- **Confirm_Dialog**: The dialog that asks the user to confirm stopping a Study_Session early.
- **Accessory**: A wearable item (`hat`, `bow`, `sprout`, `headphones`, `moustache`, `camera`) in `src/data/accessories.json`. Each has a slot: `head`, `ears`, `face` or `body`.
- **Save**: The versioned JSON in `localStorage` under the key `studySlime.save`.
- **Webcam_Consent**: One of `unknown`, `granted` or `declined`.

## Requirements

### Requirement 1: Run and build the app

**User Story:** As a developer, I want standard commands to run, test and build the app, so that I can work on it and ship it.

#### Acceptance Criteria

1. THE App SHALL start with `npm run dev`, pass its tests with `npm test`, and build with `npm run build`.
2. THE App SHALL load the Focus_Model and PoseNet from files bundled under `public/models/`, and SHALL NOT request any model, font or script from an external host.
3. THE App SHALL load the Focus_Model only after the user has allowed the camera, so that a user who never enables the camera downloads no model files.
4. IF the Focus_Model fails to load, THEN THE App SHALL show the message "Focus check could not load. You can keep studying." and SHALL keep the camera preview, the Timer and the rest of the App usable.
5. IF a later attempt to load the Focus_Model is made after a failure, THEN THE App SHALL retry the load instead of reusing the failed result.

### Requirement 2: Home layout

**User Story:** As a user, I want the room, timer and camera together on one page, so that I can study with the pet in view.

#### Acceptance Criteria

1. THE Home page SHALL show the Room canvas, a timer pill, the Timer panel, a button to edit the room, and the webcam box.
2. THE timer pill SHALL show the remaining time as `MM:SS` and SHALL expose an accessible name stating the time and whether the Timer is not started, studying, paused or on a break.
3. WHILE the viewport is at least 1024 pixels wide, THE Timer panel SHALL sit beside the Room. WHILE it is narrower, THE Timer panel SHALL sit below the Room.
4. THE App SHALL provide a navigation bar with links to Home and Shop.
5. WHILE the user is on the Shop page, THE Timer SHALL keep running, because the Timer state is held above both pages.
6. THE Room canvas SHALL be drawn on a 256x192 view at the largest whole-number scale that fits, with pixelated rendering, and SHALL follow window resizes.
7. THE App SHALL follow the visual rules in `.kiro/steering/design.md`: no rounded corners, no gradients, no blur, a visible 3px focus outline on every control, and controls at least 44px high.

### Requirement 3: Timer

**User Story:** As a student, I want a study timer with breaks, so that I can study in focused blocks.

#### Acceptance Criteria

1. THE Timer SHALL display the remaining time as `MM:SS` with two-digit zero-padded minutes and seconds.
2. THE Timer SHALL default to 25 minutes of study and 5 minutes of break, and SHALL show 25:00 before the first Study_Session.
3. THE Timer SHALL offer two presets, 25 study / 5 break and 55 study / 15 break, and a Custom option that focuses the minutes wheel.
4. THE Timer SHALL provide a scrolling wheel to set the study length from 1 to 120 whole minutes, and the break length from 1 to 60 whole minutes.
5. WHILE the Phase is `idle`, THE Timer SHALL allow the lengths and the presets to change. WHILE a Study_Session or Break is running or paused, THE Timer SHALL ignore changes to the lengths and disable the presets and the wheel.
6. THE Timer SHALL round a requested length to a whole number, clamp it into the allowed range, and use the default for a value that is not a finite number.
7. WHEN the user starts a Study_Session, THE Timer SHALL enter the `study` phase and store the time the phase ends, not a tick count.
8. THE Timer SHALL work out the remaining time from the clock each time it is shown, so that a throttled background tab still shows the correct time. A tick that arrives after the end time SHALL end the Phase exactly once.
9. WHILE a Study_Session or Break is running, THE Timer SHALL offer Pause and Stop. WHILE paused, THE Timer SHALL offer Resume and Stop. Pause SHALL freeze the remaining seconds, and Resume SHALL continue from them.
10. WHEN a Study_Session reaches zero, THE Timer SHALL return to `idle`, set Break_Pending, and increase `finishedCount` by 1.
11. WHILE Break_Pending is true, THE Timer SHALL show the break length on the wheel, allow it to change, and offer Start break and Skip break.
12. WHEN the user starts the Break, THE Timer SHALL run it for the chosen break length. WHEN the Break reaches zero, THE Timer SHALL return to `idle`, with no Break_Pending, and increase `finishedCount` by 1.
13. WHEN the user presses Stop during a Break, THE Timer SHALL return to `idle` at once, clear Break_Pending, and leave `finishedCount` unchanged. A Break needs no confirmation.
14. WHEN the user presses Stop during a Study_Session, THE App SHALL open the Confirm_Dialog as in Requirement 14, and SHALL stop the Study_Session only after the user confirms. A stopped Study_Session SHALL return the Timer to `idle`, clear Break_Pending, and leave `finishedCount` unchanged.
15. WHEN the user presses Skip break, THE Timer SHALL clear Break_Pending and return to the study length.
16. THE Timer SHALL show a status line that describes the current state, for example "Session done. Choose your break time, then start the break or skip it."

### Requirement 4: Webcam consent and privacy

**User Story:** As a user, I want to know what the camera is used for before I allow it, so that I stay in control of my privacy.

#### Acceptance Criteria

1. THE App SHALL NOT request camera access until the user has pressed a button that does so, after reading a plain-language explanation.
2. THE explanation SHALL state that the camera is used to tell whether the user is focused, that video is analysed on the device only, and that it is never recorded, saved or sent.
3. THE App SHALL offer "Allow camera" and "Start without webcam" together in the explanation.
4. WHEN the user chooses "Start without webcam", THE App SHALL set Webcam_Consent to `declined`, close the explanation, and stay fully usable.
5. WHEN the camera is allowed, THE App SHALL show a small live preview, set Webcam_Consent to `granted`, and offer "Turn off camera".
6. IF the camera is blocked or unavailable, THEN THE App SHALL keep the explanation open and show "Camera unavailable or blocked. You can still study without it.".
7. WHEN the user presses "Turn off camera", or the page unmounts the webcam box, THE App SHALL stop every camera track and stop the Focus_Model.
8. THE App SHALL draw each frame to an off-screen canvas for the Focus_Model only, SHALL NOT store, record, upload or screenshot frames, and SHALL use only the resulting Focus_State.
9. THE App SHALL NOT use the Focus_State when the camera is off. WHILE the camera is off, THE Timer SHALL work unchanged.

### Requirement 5: Focus detection

**User Story:** As a student, I want the app to notice whether I am focused, so that my pet can react.

#### Acceptance Criteria

1. THE App SHALL classify one frame about every 200 milliseconds while the camera is on.
2. THE App SHALL map the model labels `study 1`, `thinking`, `thinking 2`, `study left hand` and `think left hand` to `focused`, and the label `distracted` to `looking away`. A label that is not in either list SHALL give no reading.
3. THE App SHALL accept a class only when its probability is at least 0.7. A weaker frame SHALL leave the shown Focus_State unchanged.
4. WHEN PoseNet finds no pose, or its pose score is below 0.2, THE App SHALL read the frame as `away`.
5. THE App SHALL change the shown Focus_State only after the same new reading has been seen on 3 frames in a row, so that the display does not flicker.
6. THE webcam box SHALL show the current state as "Focused", "Looking away" or "Away from desk". It SHALL show "Loading focus check..." while the model loads, and "Looking for you..." until the first stable reading.
7. IF one frame fails to classify, THEN THE App SHALL log the error and continue with the next frame.

### Requirement 6: Slime moods

**User Story:** As a student, I want the slime to react to how I study, so that I get feedback on my focus.

#### Acceptance Criteria

1. WHILE a Reaction is playing, THE Slime SHALL show that Reaction's Mood.
2. WHILE a Study_Session is running and not paused, and Distraction_Time is at least the Angry_Limit, THE Slime SHALL be `angry`.
3. WHILE a Study_Session is running and not paused, and the Focus_State is `focused`, THE Slime SHALL be `happy`.
4. OTHERWISE, THE Slime SHALL be `idle`.
5. WHILE a Study_Session is running and not paused, THE App SHALL add 1 second to Distraction_Time for each second in which the Focus_State is `looking away` or `away`.
6. WHEN the Focus_State becomes `focused`, THE App SHALL reset Distraction_Time to 0.
7. WHILE the Focus_State is unknown (camera off, loading or no reading), THE App SHALL keep Distraction_Time as it was.
8. WHEN a Study_Session stops or is paused, THE App SHALL reset Distraction_Time to 0.
9. WHEN a Study_Session finishes by itself, THE App SHALL start a `gifting` Reaction lasting 6 seconds.
10. WHEN the user confirms stopping a Study_Session before it ends, THE App SHALL start a `sad` Reaction lasting 6 seconds, and THE Slime SHALL return to `idle` when the 6 seconds are over. Starting a second Reaction SHALL restart the 6 seconds.
11. WHEN a Break ends or is stopped, THE App SHALL NOT start a Reaction.
12. THE Slime SHALL use a different eye set per Mood (`neutral`, `happy`, `angry`, `cry`) and a mouth that depends on the Mood. Idle SHALL pick a happy mouth 75% of the time and a neutral one otherwise, and SHALL pick again every 1 to 2 minutes. Angry SHALL pick a neutral or sad mouth when the Mood starts.
13. THE `gifting` Mood SHALL show the Slime holding a gift, facing down-left, towards the user.

### Requirement 7: Rewards

**User Story:** As a student, I want a reward when I finish a session, so that I feel motivated to study again.

#### Acceptance Criteria

1. WHEN a Study_Session finishes by itself, THE App SHALL add one Coin per whole minute of the session's study length to the Save, and SHALL show the amount earned.
2. WHEN a Study_Session finishes by itself and at least one Accessory is not owned, THE App SHALL pick one of the unowned Accessories at random, with equal probability, add it to `ownedItems`, and put it on the Slime.
3. WHEN an Accessory is put on, THE App SHALL take off any other Accessory in the same slot.
4. WHEN a Study_Session finishes by itself and every Accessory is owned, THE App SHALL still add the Coins and leave `ownedItems` unchanged.
5. THE App SHALL show a message for the length of the `gifting` Reaction, stating the Coins earned and either the name of the unlocked Accessory or "You have every accessory.".
6. WHEN the user confirms stopping a Study_Session before it ends, or a Break ends or is stopped, THE App SHALL NOT change Coins, `ownedItems` or `wornItems`.
7. THE App SHALL NOT award Coins or Accessories for clicking the slime.
8. THE App SHALL NOT make an Accessory available for purchase. It is earned only by finishing a Study_Session.
9. THE random roll SHALL be passed into the pure reducer as an argument, so that rewards are testable.

### Requirement 8: Shop

**User Story:** As a user, I want to spend my Coins on items for my room, so that I can customise my pet's home.

#### Acceptance Criteria

1. THE Shop SHALL show a Room tab and a Clothes tab, a sidebar of sub-categories, a grid of item cards, the Coin balance, and a bar describing the selected item with a buy or wear button.
2. THE Room tab SHALL have the sub-categories Walls, Floors, Rugs, Seating, Tables, Beds, Storage, Kitchen, Bath, Decor and Table add-ons. THE Clothes tab SHALL have Hats and bows, and Extras.
3. THE catalog in `src/data/items.json` SHALL hold 46 items. Each item SHALL have a unique kebab-case `id`, a category of `food`, `furniture` or `clothes`, a subcategory, a name, an integer price of 0 or more, and a sprite.
4. THE Shop SHALL show each item as one of four states: default, owned, locked, or unaffordable.
5. WHEN the user buys an item in the default state, THE App SHALL subtract its price from Coins and add its id to `ownedItems`.
6. WHEN the user buys a wall or floor style, THE App SHALL also use it for the Room.
7. THE App SHALL NOT allow a purchase that is not in the default state, and SHALL NOT let Coins go below 0.
8. WHEN an Accessory is owned, THE Shop SHALL offer "Wear" or "Take off" for it. WHEN an Accessory is not owned, THE Shop SHALL show it as locked with the text "Unlocks when you finish a study session".
9. THE Shop SHALL show an item's 128x128 icon made from the room art, not the room sprite.
10. WHEN an owned item can be placed, THE Shop SHALL tell the user to add it with Edit room on Home.
11. WHERE the app runs under `npm run dev`, or the address has `?dev`, THE Shop SHALL offer "Add 100 coins (dev only)".

### Requirement 9: Room and editing

**User Story:** As a user, I want to arrange my room, so that the pet's home looks the way I like.

#### Acceptance Criteria

1. THE Room SHALL be a fixed 8x8 tile floor with tall walls on the two back sides and low walls on the two front sides. THE user SHALL NOT be able to change its size.
2. THE App SHALL draw the walls and floors in code in the Sage, Rose and Blue palettes, and the furniture from the Cozy Interiors pack at its large size.
3. A new Save SHALL own and place a sage wall, an oak floor, an armchair, a floor lamp, a potted fern and a sage rug in fixed positions.
4. WHEN the user presses "Edit room", THE Home page SHALL replace the Timer panel with the room editor. THE Timer SHALL keep running and stay visible in the timer pill.
5. THE room editor SHALL let the user put an owned item in the first free spot, move it, drag it to a tile, rotate it a quarter turn through the four facings (SE, SW, NW, NE), and put it away.
6. THE room editor SHALL be usable by keyboard.
7. THE App SHALL snap every placed item to whole tiles. Furniture and rugs SHALL cover the cells of their footprint. Table add-ons SHALL sit on one cell of a table top.
8. THE App SHALL reject a placement that leaves the room, overlaps other furniture, or puts an add-on where there is no table top. A rejected command SHALL leave the Save unchanged.
9. THE App SHALL place each owned item at most once.
10. THE App SHALL let the user switch between owned wall styles and owned floor styles.

### Requirement 10: Slime walking and art

**User Story:** As a user, I want the slime to move around its room, so that it feels alive.

#### Acceptance Criteria

1. THE Slime SHALL be stacked from art layers in this order: body, face (eyes and mouth), then accessories ordered body, ears, face, head. Every layer in one draw SHALL use the same frame number.
2. THE Slime SHALL alternate between frame 1 and frame 2 every second.
3. THE Slime SHALL face down-left in the art. Facing down-right SHALL mirror the art. THE two up facings SHALL show the back, with no eyes, mouth or moustache.
4. THE Slime SHALL walk only while a Study_Session or Break is running and not paused, and never during the `gifting` Mood.
5. THE Slime SHALL stand still for a random 1 to 2 minutes, then take 4 one-tile steps, each in a random open direction. THE Slime SHALL avoid stepping straight back when it has another choice, and SHALL stop early if it is boxed in.
6. THE Slime SHALL NOT step outside the Room or onto a tile covered by furniture. Rugs SHALL be walkable.
7. WHEN the Mood changes, THE Slime SHALL stop walking and face down-left.
8. THE Slime SHALL take one second to cross a tile, in 4 hard steps, with no easing.
9. WHERE `prefers-reduced-motion` is set, THE App SHALL NOT walk the Slime or swap frames, and SHALL show a static pose.
10. THE Slime art SHALL be drawn on the Room canvas at display scale times device pixel ratio, so that it stays sharp.
11. THE App SHALL NOT show flashing or strobing effects.

### Requirement 11: Save and persistence

**User Story:** As a user, I want my progress kept in the browser, so that it is there when I come back.

#### Acceptance Criteria

1. THE App SHALL save the whole game to `localStorage` under `studySlime.save` each time it changes.
2. THE Save SHALL be versioned JSON at version 4, with `coins`, `exp`, `level`, `energy`, `ownedItems`, `placedItems`, `petColor`, `wallStyle`, `floorStyle` and `wornItems`.
3. THE App SHALL load the Save on start. Loading SHALL never throw. Missing, malformed or inconsistent data SHALL give a fresh default Save.
4. THE Save SHALL be consistent only if: `ownedItems` has no duplicates; the wall and floor styles are owned walls and floors; every worn item is an owned Accessory with a distinct slot; every placed item is owned, placeable and placed once; and every placement fits the room rules.
5. THE App SHALL migrate saves of versions 1, 2 and 3. Version 1 SHALL keep coins, EXP, level, energy and pet colour and get the starter room. Versions 2 and 3 SHALL get an empty `wornItems`. THE old currency name `stitches` SHALL be read as `coins`.
6. IF `localStorage` is blocked or full, THEN THE App SHALL keep running with the in-memory game and SHALL NOT show an error.
7. THE App SHALL keep one game store. THE UI and the canvas SHALL read it and send actions to pure reducers in `src/core`.
8. THE App SHALL collect no personal data and use no accounts.

### Requirement 12: Accessibility and motion

**User Story:** As a user with different needs, I want the app to be usable by keyboard and to respect my motion settings.

#### Acceptance Criteria

1. THE App SHALL make every control reachable by keyboard, with a visible label and a visible focus outline.
2. THE minutes wheel SHALL be a focusable listbox with an accessible name, "Study minutes" or "Break minutes", and SHALL report its selected option.
3. THE Timer status line and the webcam focus line SHALL be live regions with `role="status"`.
4. WHERE `prefers-reduced-motion: reduce` is set, THE App SHALL NOT play hops, wiggles or the room intro, and colour changes SHALL stay.
5. THE App SHALL use text colours that meet WCAG AA, and SHALL NOT dim text with opacity.
6. THE button labels SHALL start with a verb and say what happens, for example "Start session" and "Buy for 10 coins".

### Requirement 13: Desktop companion link

**User Story:** As a user, I want an optional desktop slime that follows my session, so that the pet is with me while I work in other windows.

This requirement only lists what the web app must do. The desktop side is specified in `.kiro/specs/desktop-companion`.

#### Acceptance Criteria

1. THE App SHALL show a "Launch desktop slime" control on Home only where the desktop link is supported.
2. WHEN the user presses it and Webcam_Consent is `unknown`, THE App SHALL show the camera question first and launch only after the user answers it either way.
3. IF the user closes the camera question without answering, THEN THE App SHALL cancel the pending launch.
4. WHILE the link is connected, THE App SHALL send the Timer state to the desktop, and the Room SHALL say the slime is out.
5. WHILE the slime is out, THE Room SHALL offer "Call slime back".
6. WHILE a Study_Session or Break is running, THE App SHALL set the desktop tray tooltip to the remaining time, and SHALL clear it when the Timer is idle.
7. THE App SHALL send the neutral snapshot values documented in `src/core/desktopLink.ts` for data it does not yet have.

### Requirement 14: Stopping a study session early

**User Story:** As a student, I want to be asked before I quit a session, and told that I will not be rewarded, so that I do not quit by accident.

#### Acceptance Criteria

1. WHEN the user presses Stop during a Study_Session, THE App SHALL pause the Timer at that moment, keeping the remaining time, and open the Confirm_Dialog.
2. THE Confirm_Dialog SHALL show the title "Stop session?" and the text "A session stopped midway won't award you any coins."
3. THE Confirm_Dialog SHALL offer exactly two controls: "Keep studying" and "Stop without coins".
4. WHEN the user presses "Keep studying" or Escape, THE App SHALL close the Confirm_Dialog and resume the Timer from the paused remaining time, with the Study_Session still running. IF the Timer was already paused before Stop was pressed, THEN it SHALL stay paused.
5. WHEN the user presses "Stop without coins", THE App SHALL close the Confirm_Dialog, return the Timer to `idle` at the full study length, and start the `sad` Reaction.
6. WHEN a Study_Session is stopped early, THE App SHALL NOT add Coins, unlock an Accessory, or change `wornItems`.
7. THE Slime SHALL be `sad` for 6 seconds after the user confirms, then return to `idle`.
8. WHILE the Confirm_Dialog is open, the Timer is paused, so THE App SHALL NOT add Distraction_Time and SHALL reset it to 0 as in Requirement 6.
9. WHEN the Confirm_Dialog opens, THE App SHALL move keyboard focus to "Keep studying". WHEN it closes, THE App SHALL move focus to the Stop control, or to the Start control if the session was stopped.
10. THE Confirm_Dialog SHALL open as a modal where the browser supports it. IF the browser cannot open a modal dialog, THEN THE App SHALL show the Confirm_Dialog as a plain popup with the same text, controls and Escape behaviour, so that Stop always shows the question.
11. IF the Study_Session ends while the Confirm_Dialog is open, THEN THE App SHALL close the dialog.
12. THE App SHALL NOT ask for confirmation when stopping a Break.

### Requirement 15: Angry alert

**User Story:** As a student, I want a clear alert when my slime gets angry, so that I notice I have been distracted and get back to studying.

#### Acceptance Criteria

1. WHEN the Slime's Mood changes to `angry` (Distraction_Time reaches the Angry_Limit during a Study_Session), THE App SHALL shake the Home room once and play the angry sound once.
2. WHILE the Slime stays `angry`, THE App SHALL NOT shake the room or play the sound again. WHEN the Slime leaves `angry` and later becomes `angry` again, THE App SHALL alert again.
3. THE shake SHALL move the Home room side to side by at most 8 pixels, in hard steps, for 400 milliseconds, and SHALL NOT change brightness or colour, so that it never flashes.
4. WHERE `prefers-reduced-motion: reduce` is set, THE App SHALL NOT shake the room, and SHALL still play the sound.
5. THE angry sound SHALL be a growl of about 0.7 seconds at a moderate volume, made in code with the Web Audio API, with no audio file.
6. THE App SHALL unlock audio on the user's first click, tap or key press on the page. IF audio has not been unlocked, or the browser has no Web Audio, THEN THE App SHALL show the angry Slime without sound and without an error.
7. THE decision to alert SHALL be a pure function in `src/core` that takes the previous and the new Mood.

