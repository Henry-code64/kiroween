import { app } from 'electron'
import * as path from 'node:path'
import { pathToFileURL } from 'node:url'
import { startCompanion } from './companion'
import type { AppContext } from './companion'
import { startStandalone } from './standalone'

// Keep the web app's timer and webcam running while hidden (standalone mode), and keep the
// overlay animating. These must be set before the app is ready.
app.commandLine.appendSwitch('disable-renderer-backgrounding')
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows')
if (process.platform === 'win32') {
  app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion')
  app.setAppUserModelId('dev.studyslime.desktop') // needed for notifications
}

const standalone = process.argv.includes('--standalone')
const devUrl = process.env.STUDY_SLIME_DEV_URL // set by `npm run desktop:dev`
const webDir = path.join(__dirname, '..', 'web-dist')
const ctx: AppContext = {
  devUrl,
  webDir,
  indexFile: path.join(webDir, 'index.html'),
  /** Our own pages: the dev server origin, or the built web app folder. */
  appBase: devUrl ? new URL(devUrl).origin + '/' : pathToFileURL(webDir + path.sep).href,
  devHost: devUrl ? new URL(devUrl).host : undefined,
}

if (!standalone && process.platform !== 'darwin' && process.platform !== 'win32') {
  console.error('The Study Slime companion supports Windows and macOS only. Use --standalone on this system.')
  app.quit()
} else if (!app.requestSingleInstanceLock()) {
  app.quit()
} else if (standalone) {
  startStandalone(ctx)
} else {
  startCompanion(ctx)
}
