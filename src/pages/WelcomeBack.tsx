/** Shown briefly when the player comes back after being away. Styled in src/styles. */
export function WelcomeBack() {
  return (
    <div className="welcome-back" role="status">
      <div className="welcome-back__face" aria-hidden="true" />
      <p className="bubble">Oh. You're back.</p>
    </div>
  )
}
