# Requirements Document

## Introduction

Study Slime Pomodoro extends the existing root-level vanilla web app (`index.html`, `style.css`, `kiroween.js`), which currently runs a Teachable Machine pose model on the webcam. The feature adds a Pomodoro timer in one corner, a camera preview with pose detection in another corner, and a slime pet that fills most of the screen. The slime reacts to the user's study behavior: idle while the user studies, angry after more than 2 minutes of distraction, and sad when the user ends a session early. A completed session plays a reward animation and randomly unlocks a slime customisation overlay.

The root app is the base. The CRA React app in `kiroween/` is an unmodified template and is out of scope. The app does not run today. The code loads the model from `./my-pose-model/`, but the model files are in `ai detection/my-pose-model/`. The app also needs to be served over `http://localhost` for model loading and camera access.

The pose model has six classes: `study 1`, `thinking`, `thinking 2`, `distracted`, `study left hand`, `think left hand`.

## Glossary

- **App**: The root-level vanilla web application made of `index.html`, `style.css`, and `kiroween.js`.
- **Local_Server**: A static HTTP server that serves the workspace root on `http://localhost`.
- **Pose_Model**: The Teachable Machine pose model in `ai detection/my-pose-model/`.
- **Pose_Detector**: The App component that reads the webcam and classifies each frame with the Pose_Model.
- **Camera_Panel**: The corner panel that shows the webcam preview and the current detected class.
- **Study_Class**: Any Pose_Model class labeled `study 1`, `thinking`, `thinking 2`, `study left hand`, or `think left hand`.
- **Distracted_Class**: The Pose_Model class labeled `distracted`.
- **Confidence_Threshold**: The minimum class probability of 0.7 required to accept a detection.
- **Pomodoro_Timer**: The corner component that counts down a study session.
- **Study_Session**: One countdown run of the Pomodoro_Timer from start to completion or early end.
- **Session_Duration**: The length of a Study_Session, 25 minutes by default.
- **Distraction_Time**: The continuous time during which the Pose_Detector reports the Distracted_Class during a running Study_Session.
- **Distraction_Limit**: 120 seconds of Distraction_Time.
- **Slime**: The pet character shown in the main area of the screen.
- **Slime_Animation**: One of the GIF files in `slime animation copy/`: `idle_smile.gif`, `smile_to_angry.gif`, `smile_to_sad_angry.gif`, `smile_to_happy_closed.gif`, `smile_to_eyes_closed.gif`, `smile_to_neutral.gif`, `smile_to_shock.gif`.
- **Accessory**: A customisation overlay image in `Slime customisation/` (`Untitled4 8.png`, `Untitled4 9.png`, `Untitled4 10.png`), pre-aligned to the Slime.
- **Accessory_Collection**: The set of Accessories the user has unlocked, stored in browser `localStorage`.
- **End_Button**: The button that requests an early end of a Study_Session.
- **Confirm_Dialog**: The dialog that asks the user to confirm or cancel an early end.
- **Reward_Animation**: The animation played when a Study_Session completes.

## Requirements

### Requirement 1: Run the existing program

**User Story:** As a user, I want the app to start without errors, so that I can use the study pet.

#### Acceptance Criteria

1. WHEN the user clicks the start control, THE App SHALL request the Pose_Model files (`model.json`, `metadata.json`, `weights.bin`) from `ai detection/my-pose-model/` relative to the workspace root, and SHALL finish loading them within 10 seconds.
2. THE App SHALL be servable by a Local_Server started with one documented command run from the workspace root, and the App's start page SHALL be reachable at the Local_Server address within 5 seconds of the command being started.
3. WHEN the user opens the App through the Local_Server and clicks the start control, THE App SHALL load the Pose_Model and then request webcam access within 1 second of the Pose_Model finishing loading.
4. IF any Pose_Model file fails to load or does not finish loading within 10 seconds, THEN THE App SHALL display an error message naming the failed file path, SHALL NOT request webcam access, and SHALL keep the start control available for retry.
5. IF webcam access is denied or unavailable, THEN THE App SHALL display an error message within 2 seconds stating whether access was denied or no webcam was found, and SHALL keep the Pomodoro_Timer usable.
6. IF the App is opened from a `file://` address, THEN THE App SHALL display a message within 1 second of page load instructing the user to open the App through the Local_Server address, and SHALL NOT attempt to load the Pose_Model.
7. WHEN the App page loads through the Local_Server, THE App SHALL load every Slime_Animation and Accessory image from paths that resolve when served from the workspace root, with 0 failed image requests.
8. IF a Slime_Animation or Accessory image fails to load for any reason, including a network failure or a rendering failure, THEN THE App SHALL count it as a failed image request, display an error message naming the failed file path, and keep the remaining App features usable.

### Requirement 2: Screen layout

**User Story:** As a user, I want the slime to dominate the screen with the timer and camera in corners, so that the pet is the focus.

#### Acceptance Criteria

1. THE App SHALL display the Slime in a main area that occupies at least 60% of the viewport width and at least 60% of the viewport height, measured at viewport sizes from 1024×600 pixels to 3840×2160 pixels.
2. THE App SHALL display the Pomodoro_Timer in the top-left corner of the viewport, with its bounding box no more than 24 pixels from the top edge and no more than 24 pixels from the left edge.
3. THE App SHALL display the Camera_Panel in the top-right, bottom-left, or bottom-right corner of the viewport, with its bounding box no more than 24 pixels from each of the two nearest viewport edges and in a different corner from the Pomodoro_Timer.
4. WHEN the viewport is resized to a size from 1024×600 pixels to 3840×2160 pixels, THE App SHALL complete re-layout within 300 milliseconds and keep the Slime, the Pomodoro_Timer, and the Camera_Panel fully inside the viewport with 0 pixels of overlap between any two of their bounding boxes.
5. IF the viewport is smaller than 1024×600 pixels (1024×600 itself is the minimum supported size and criterion 1 applies exactly at that size), THEN THE App SHALL keep the Slime, the Pomodoro_Timer, and the Camera_Panel fully inside the viewport with 0 pixels of overlap between any two of their bounding boxes by reducing the Slime main area below 60% of the viewport width and height, and THE App SHALL NOT display scrollbars.

### Requirement 3: Pomodoro timer

**User Story:** As a student, I want a Pomodoro countdown, so that I can study in focused sessions.

#### Acceptance Criteria

1. THE Pomodoro_Timer SHALL display the remaining time in `MM:SS` format, with two-digit zero-padded minutes (00 to 120) and two-digit zero-padded seconds (00 to 59).
2. THE Pomodoro_Timer SHALL use a Session_Duration of 25 minutes by default and SHALL display 25:00 before the first Study_Session starts.
3. WHEN the user clicks the start control while no Study_Session is running, THE Pomodoro_Timer SHALL begin a Study_Session and decrease the displayed remaining time by 1 second every 1 second (±100 ms per tick).
4. WHILE a Study_Session is running, THE Pomodoro_Timer SHALL display the End_Button and SHALL ignore further clicks on the start control.
5. WHEN the user clicks the End_Button, THE Pomodoro_Timer SHALL stop the countdown, hide the End_Button, mark the Study_Session as ended early (not completed), and reset the displayed time to the current Session_Duration.
6. WHEN the remaining time reaches 00:00, THE Pomodoro_Timer SHALL stop the countdown, hide the End_Button, mark the Study_Session as completed, and keep the display at 00:00 until the user starts a new Study_Session.
7. WHERE the user selects a whole-number Session_Duration from 1 to 120 minutes inclusive, THE Pomodoro_Timer SHALL use the selected duration for the next Study_Session and SHALL NOT change the remaining time of a Study_Session already running.
8. IF the user enters a Session_Duration that is below 1, above 120, non-numeric, empty, or not a whole number, THEN THE Pomodoro_Timer SHALL reject the value, keep the previous Session_Duration, and display an error message indicating that the allowed range is 1 to 120 whole minutes.

### Requirement 4: Study detection and slime idle state

**User Story:** As a student, I want the slime to stay calm while I study, so that I get feedback that I am on track.

#### Acceptance Criteria

1. WHEN the Pose_Detector classifies a webcam frame and the highest class probability is greater than or equal to the Confidence_Threshold, THE Pose_Detector SHALL report that class as the current detected class within 500 milliseconds of the frame being captured.
2. WHILE the webcam is streaming, THE Camera_Panel SHALL display the live webcam preview and the name of the current detected class, and SHALL update the displayed class name within 200 milliseconds of the current detected class changing.
3. WHILE a Study_Session is running and the current detected class is a Study_Class, THE Slime SHALL play the `idle_smile.gif` Slime_Animation in a continuous loop.
4. WHEN the current detected class changes from a non-Study_Class to a Study_Class during a running Study_Session, THE Slime SHALL switch to the `idle_smile.gif` Slime_Animation within 500 milliseconds.
5. WHILE the highest class probability of the classified frame is below the Confidence_Threshold, THE Pose_Detector SHALL keep the previous detected class unchanged.
6. IF the Pose_Detector has not yet reported any class and the highest class probability is below the Confidence_Threshold, THEN THE Camera_Panel SHALL display a "no class detected" indication in place of the class name and THE Slime SHALL play the `idle_smile.gif` Slime_Animation as its default animation.
7. IF the webcam is unavailable or camera permission is denied, THEN THE Camera_Panel SHALL display an error indication stating that the camera cannot be accessed, THE Pose_Detector SHALL stop classifying, and THE Slime SHALL keep its current Slime_Animation.

### Requirement 5: Distraction tracking

**User Story:** As a student, I want the app to notice when I am distracted for too long, so that I am nudged back to work.

#### Acceptance Criteria

1. WHILE a Study_Session is running and the current detected class is the Distracted_Class, THE Pose_Detector SHALL increase Distraction_Time by 1 second for every 1 second of elapsed time, with a measurement error of no more than 0.5 seconds per 60 seconds.
2. WHEN the current detected class changes from the Distracted_Class to a Study_Class, THE Pose_Detector SHALL reset Distraction_Time to 0 seconds within 1 second of the class change.
3. WHEN Distraction_Time exceeds the Distraction_Limit, THE Slime SHALL play the `smile_to_angry.gif` Slime_Animation once, starting within 500 milliseconds of the limit being exceeded, and then hold the angry state until criterion 4 applies.
4. WHEN the Slime is in the angry state and the current detected class changes to a Study_Class, THE Slime SHALL play the `idle_smile.gif` Slime_Animation within 1 second of the class change.
5. WHILE the Pomodoro_Timer is not running a Study_Session, THE Pose_Detector SHALL keep Distraction_Time unchanged at its current value, and WHEN a Study_Session ends, THE Pose_Detector SHALL reset Distraction_Time to 0 seconds.
6. IF the webcam becomes unavailable during a Study_Session, THEN THE App SHALL display a camera-lost message within 2 seconds, stop accumulating Distraction_Time, and retain the Distraction_Time value reached at the moment of loss.
7. IF the webcam becomes available again during a Study_Session after a camera loss, THEN THE App SHALL remove the camera-lost message within 2 seconds and resume classification, with Distraction_Time resuming immediately from the retained value, without a stability delay, as soon as classification resumes and the current detected class is the Distracted_Class.

### Requirement 6: Early end with double confirmation

**User Story:** As a student, I want to confirm before quitting a session, so that I do not end it by accident.

#### Acceptance Criteria

1. WHEN the user clicks the End_Button while a Study_Session is active, THE App SHALL display the Confirm_Dialog and pause the Pomodoro_Timer within 200 ms, retaining the remaining time at the moment of the click.
2. THE Confirm_Dialog SHALL offer exactly one confirm control and exactly one cancel control, each with a visible text label.
3. WHEN the user clicks the cancel control, THE App SHALL close the Confirm_Dialog within 200 ms and resume the Pomodoro_Timer from the paused remaining time, with the Study_Session still active.
4. WHEN the user clicks the confirm control, THE App SHALL close the Confirm_Dialog, end the Study_Session, reset the Pomodoro_Timer to the Session_Duration, and play the `smile_to_sad_angry.gif` Slime_Animation once on the Slime, all within 500 ms.
5. WHEN a Study_Session ends early, THE App SHALL grant zero Accessories and leave the user's existing Accessories unchanged.
6. WHILE the Confirm_Dialog is displayed, THE Pose_Detector SHALL NOT accumulate Distraction_Time, and Distraction_Time recorded before the dialog opened SHALL remain unchanged.
7. WHEN the user clicks the End_Button while the Confirm_Dialog is already displayed or while no Study_Session is active, THE App SHALL take no action and leave the Pomodoro_Timer state unchanged.
8. IF the `smile_to_sad_angry.gif` Slime_Animation fails to load after the user clicks the confirm control, THEN THE App SHALL still end the Study_Session and reset the Pomodoro_Timer to the Session_Duration, and display the Slime in its idle state.

### Requirement 7: Session completion reward

**User Story:** As a student, I want a reward when I finish a session, so that I feel motivated to study.

#### Acceptance Criteria

1. WHEN a Study_Session is completed, THE App SHALL play the Reward_Animation using the `smile_to_happy_closed.gif` Slime_Animation once, from its first frame to its last frame, within 500 milliseconds of completion.
2. WHEN a Study_Session is completed, THE App SHALL stop the Distraction_Time accumulation, freeze the Distraction_Time value at its value at completion, and exit the angry state within 500 milliseconds of completion.
3. WHEN a Study_Session is completed and at least one Accessory is not in the Accessory_Collection, THE App SHALL select exactly one Accessory, each with a probability of 1/N where N is the number of Accessories not in the Accessory_Collection.
4. WHEN an Accessory is selected, THE App SHALL add the Accessory to the Accessory_Collection exactly once and display a message containing the name of the newly unlocked Accessory for at least 3 seconds.
5. IF every Accessory is already in the Accessory_Collection when a Study_Session is completed, THEN THE App SHALL leave the Accessory_Collection unchanged and display a message indicating that all Accessories are unlocked for at least 3 seconds.
6. IF the Accessory_Collection cannot be updated when an Accessory is selected, THEN THE App SHALL leave the Accessory_Collection unchanged and display an error message indicating that the reward could not be saved, while leaving the already-applied Reward_Animation playback and Distraction_Time freeze in place.

### Requirement 8: Accessory overlay and persistence

**User Story:** As a user, I want unlocked accessories to appear on my slime, so that my pet looks personalized.

#### Acceptance Criteria

1. WHEN the Accessory_Collection contains one or more Accessories, THE App SHALL render each Accessory as an image whose top-left position and width and height are identical to those of the Slime image, and stacked above the Slime image.
2. WHEN the Slime_Animation changes, THE App SHALL keep every Accessory in the Accessory_Collection displayed over the Slime with no frame during the change in which any Accessory is hidden.
3. WHEN an Accessory is added to the Accessory_Collection, THE App SHALL write the Accessory_Collection to `localStorage` within 100 ms.
4. WHEN the App starts, THE App SHALL read the Accessory_Collection from `localStorage` and display every stored Accessory over the Slime within 1 second of start.
5. IF the stored Accessory_Collection is missing, cannot be parsed, or contains an Accessory identifier that is not in the set of all defined Accessories, THEN THE App SHALL start with an empty Accessory_Collection and SHALL NOT display an error to the user.
6. IF writing the Accessory_Collection to `localStorage` fails, THEN THE App SHALL discard the new Accessory, leave the Accessory_Collection unchanged, and display a message indicating that the Accessory could not be saved.
7. FOR ALL valid Accessory_Collections containing 0 to the total number of defined Accessories, writing to `localStorage` then reading back SHALL produce an equal Accessory_Collection, with the same Accessories in the same order (round-trip property).
8. WHILE the App is displayed, THE App SHALL display the count of unlocked Accessories and the total count of defined Accessories in the form "unlocked / total", and SHALL update both values within 100 ms of a change to the Accessory_Collection.

### Requirement 9: Slime animation transitions

**User Story:** As a user, I want smooth, predictable slime reactions, so that the pet feels alive.

#### Acceptance Criteria

1. WHEN the slime state changes to idle, angry, sad, or reward, THE Slime SHALL start playing the mapped Slime_Animation from its first frame within 100 ms of the state change: idle to `idle_smile.gif`, angry to `smile_to_angry.gif`, sad to `smile_to_sad_angry.gif`, reward to `smile_to_happy_closed.gif`.
2. WHEN the slime state changes while a non-idle Slime_Animation is playing, THE Slime SHALL stop the current Slime_Animation and start the Slime_Animation mapped to the new state, so that no more than one Slime_Animation is visible at any time.
3. WHEN the sad Slime_Animation finishes playing once through its last frame, THE Slime SHALL return to the idle state within 100 ms.
4. WHEN the Reward_Animation finishes playing once through its last frame, THE Slime SHALL return to the idle state within 100 ms.
5. WHILE no Study_Session is running and neither the reward nor the sad Slime_Animation is playing, THE Slime SHALL loop the `idle_smile.gif` Slime_Animation.
6. IF a Slime_Animation file fails to load, THEN THE Slime SHALL keep displaying the last successfully displayed Slime_Animation frame and SHALL remain in the new state.
7. WHEN the Slime enters a state whose Slime_Animation previously failed to load, THE Slime SHALL retry loading that Slime_Animation file and, if the load succeeds, SHALL display it.
