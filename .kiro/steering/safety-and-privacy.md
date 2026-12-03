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
Guest save data stays in the browser's local storage. Signing in is optional. Supabase then holds the account's email address, password hash and the save, readable by no other player (row level security); the project owner can see it in Supabase. The email address is used only to sign in and reset the password. Webcam video, frames and focus readings are never uploaded. Only the publishable key goes in the app.
