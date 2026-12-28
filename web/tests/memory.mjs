// Peak memory of the browser's graphics process while the garden loads (Windows): node tests/memory.mjs <url>
import { chromium } from '@playwright/test'
import { execSync } from 'node:child_process'
const browser = await chromium.launch({ channel: 'chromium', args: ['--ignore-gpu-blocklist', '--enable-gpu'] })
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
const { processInfo } = await (await browser.newBrowserCDPSession()).send('SystemInfo.getProcessInfo')
await page.goto(process.argv[2])
await page.waitForFunction(() => performance.getEntriesByName('garden-grown').length, null, { timeout: 60000 })
const id = processInfo.find(p => p.type === 'GPU').id
console.log('peak MB', execSync(`powershell -NoProfile -Command "[int]((Get-Process -Id ${id}).PeakPagedMemorySize64/1MB)"`).toString().trim())
await browser.close()
