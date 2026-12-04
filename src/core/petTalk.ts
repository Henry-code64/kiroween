const MINUTE = 60000;

const SPOOKY = ['Boo! Just me.', 'Spooky study night', 'Did you hear that?'];
const BREAK = ['Drink some water', 'Stretch time!', 'Rest your eyes'];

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
    options.push("You've got this!");
    if (ctx.minutesLeft !== undefined) options.push(`${ctx.minutesLeft} min left`);
  } else if (ctx.state === 'break') {
    options.push(...BREAK);
  }
  const i = Math.min(options.length - 1, Math.floor(rand() * options.length));
  return options[i];
}

export function nextTalkDelayMs(rand: () => number): number {
  return Math.round((2 + rand() * 2) * MINUTE);
}
