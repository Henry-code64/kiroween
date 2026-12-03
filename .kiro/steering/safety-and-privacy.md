# Safety and privacy

## Webcam
- Video never leaves the device and is never stored. No uploads, no recording, no screenshots, no analytics on frames. Only the class label is used. The class label is never uploaded or saved.
- Ask permission only after showing a plain-language explanation of what the camera is used for and that nothing is sent or saved.
- Always offer "Start without webcam". The app must be fully usable without the camera.
- Stop the camera stream when the timer ends, the user stops it, or the page closes.


## Visual safety
No flashing or strobing effects, at any rate. Keep fades and transitions smooth.

## Assets
Use only assets we created or that are licensed for use. Record every asset (file, author or source, license) in `docs/ASSETS.md` when it is added. Do not add unlisted assets, fonts, sounds or models.

## Data
Guest save data stays in the browser's local storage. A signed-in player's save is also stored in their own row in Supabase, readable by no other player; the project owner can see it in Supabase. The only personal data collected is what the sign-in method needs (an email address), used only to sign in. Webcam video, frames and focus readings are never uploaded.
