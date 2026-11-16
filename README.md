# Study Slime Pomodoro

A static web app: a Pomodoro timer with a slime companion that reacts to your posture and attention via the webcam.

## Run locally

No build step is needed. From this directory, start a static server:

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000> in your browser and allow camera access when prompted.

## Tests

```sh
npm install
npm test
```

Tests live in `tests/` (property-based tests in `tests/props/`) and use Node's built-in test runner with `fast-check`.
