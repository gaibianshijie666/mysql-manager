const { execSync } = require('child_process')
const fs = require('fs')
const path = require('path')

// Ensure resources directory exists
const resourcesDir = path.join(__dirname, '..', 'resources')
if (!fs.existsSync(resourcesDir)) {
  fs.mkdirSync(resourcesDir, { recursive: true })
}

// Create a default icon if none exists (placeholder PNG)
const iconPng = path.join(resourcesDir, 'icon.png')
const iconIco = path.join(resourcesDir, 'icon.ico')
const iconIcns = path.join(resourcesDir, 'icon.icns')

if (!fs.existsSync(iconPng)) {
  // Create a minimal 256x256 placeholder PNG with the dolphin emoji theme
  console.log('Post-install: Creating placeholder icon...')
  // We'll note that the user should replace these with real icons
  const placeholderSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
  <rect width="256" height="256" rx="40" fill="#165DFF"/>
  <text x="128" y="160" font-size="120" text-anchor="middle" fill="white">🐬</text>
</svg>`
  fs.writeFileSync(path.join(resourcesDir, 'icon.svg'), placeholderSvg)
}

// Ensure electron is installed for dev
try {
  console.log('Post-install: Checking electron...')
  const electronVersion = require('electron/package.json').version
  console.log(`Post-install: Electron ${electronVersion} found`)
} catch {
  console.log('Post-install: Electron not found (normal for production build)')
}

console.log('Post-install: Done ✓')
