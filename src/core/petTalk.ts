const MINUTE = 60000;

const SPOOKY = ['Boo! Just me.', 'Spooky study night', 'Did you hear that?'];
const BREAK = ['Drink some water', 'Stretch time!', 'Rest your eyes'];
/** Nudges while nothing runs: get the user studying. */
const NUDGE = ['Time to study!', 'Start a session?', 'Less scrolling, more study!', 'Your books miss you', "Let's go! Focus time!"];
/** Hurry-ups while studying. */
const RUSH = ['Keep going!', 'Eyes on the work!', 'No phone! Focus!', 'Almost there!', 'Faster! You can do it!'];
const TICKLE = ['Hehe, that tickles!', 'Hey! That tickles!', 'Eep! Boop!', 'Hehehe!'];

function greeting(hour: number): string {
  if (hour >= 5 && hour <= 11) return 'Good morning!';
  if (hour >= 12 && hour <= 16) return 'Good afternoon!';
  if (hour >= 17 && hour <= 21) return 'Good evening!';
  return "It's late. Sleep soon?";
}

function timeLine(now: Date): string {
  return `It's ${now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
}

export function talkLine(
  now: Date,
  ctx: { state: string; minutesLeft?: number },
  rand: () => number,
): string {
  if (now.getMinutes() === 0) return timeLine(now);
  const options = [timeLine(now), greeting(now.getHours()), ...SPOOKY];
  if (ctx.state === 'study') {
    options.push("You've got this!", ...RUSH);
    if (ctx.minutesLeft !== undefined) options.push(`${ctx.minutesLeft} min left`);
  } else if (ctx.state === 'break') {
    options.push(...BREAK);
  } else {
    options.push(...NUDGE);
  }
  const i = Math.min(options.length - 1, Math.floor(rand() * options.length));
  return options[i];
}

/** What the slime says when clicked: a giggle, the time left, or the clock. */
export function pokeLine(now: Date, ctx: { state: string; minutesLeft?: number }, rand: () => number): string {
  const options = [...TICKLE, timeLine(now)];
  if (ctx.minutesLeft !== undefined) options.push(`${ctx.minutesLeft} min left`);
  return options[Math.min(options.length - 1, Math.floor(rand() * options.length))];
}

export function nextTalkDelayMs(rand: () => number): number {
  return Math.round((0.5 + rand() * 0.5) * MINUTE);
}
