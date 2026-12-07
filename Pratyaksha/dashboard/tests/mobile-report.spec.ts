import { devices } from '@playwright/test';
import { test } from './support/quiet';
import { settle } from './support/ready';
import * as fs from 'fs';
import * as path from 'path';
import {
  checkResponsiveLayout,
  checkTouchTargets,
  checkTextReadability,
  fullPageScreenshot,
} from './helpers/viewport-utils';

const mobileDevices = [
  { name: 'iphone14', device: 'iPhone 14', width: 390, height: 844 },
  { name: 'iphone14promax', device: 'iPhone 14 Pro Max', width: 430, height: 932 },
  { name: 'iphonese', device: 'iPhone SE', width: 375, height: 667 },
  { name: 'pixel7', device: 'Pixel 7', width: 412, height: 915 },
  { name: 'galaxys23', device: 'Galaxy S23', width: 360, height: 780 }
];

const testPages = [
  { name: 'landing', path: '/' },
  { name: 'dashboard', path: '/dashboard' },
  { name: 'logs', path: '/logs' }
];

const outputDir = 'test-results/mobile-report';
const testResults: any[] = [];

if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true });
}

// Every test adds its row to one report file, so they run in order in one worker.
test.describe.configure({ mode: 'default' });
// A full-page picture of the long landing page at three times the pixels takes CI's small runner most of 30 s.
test.describe.configure({ timeout: 90_000 });

for (const deviceConfig of mobileDevices) {
  for (const pageConfig of testPages) {
    test(`${pageConfig.name} on ${deviceConfig.name}`, async ({ browser, baseURL }) => {
      const context = await browser.newContext({
        ...devices[deviceConfig.device],
        baseURL,
        viewport: { width: deviceConfig.width, height: deviceConfig.height }
      });
      
      const page = await context.newPage();
      
      console.log(`Testing ${pageConfig.name} on ${deviceConfig.name} (${deviceConfig.width}x${deviceConfig.height})...`);
      
      await page.route('**/api/**', (route) => route.fulfill({ json: { success: true } }));
      await page.goto(pageConfig.path);
      await settle(page);
      
      const screenshotName = `${pageConfig.name}-${deviceConfig.name}-${deviceConfig.width}x${deviceConfig.height}-2026-01-08.png`;
      await fullPageScreenshot(page, { path: path.join(outputDir, screenshotName) });
      
      const touchCheck = await checkTouchTargets(page);
      const textCheck = await checkTextReadability(page);
      const layoutCheck = await checkResponsiveLayout(page);
      
      const result = {
        device: deviceConfig.name,
        deviceSize: `${deviceConfig.width}x${deviceConfig.height}`,
        page: pageConfig.name,
        screenshot: screenshotName,
        touchTargets: touchCheck.smallTargets,
        touchTargetsPassed: touchCheck.passed,
        smallText: textCheck.smallText,
        textReadabilityPassed: textCheck.passed,
        overflow: {
          hasOverflow: layoutCheck.hasHorizontalScroll,
          elementsOutOfView: layoutCheck.elementsOutOfView
        }
      };
      
      testResults.push(result);
      
      fs.writeFileSync(
        path.join(outputDir, 'test-results.json'),
        JSON.stringify(testResults, null, 2)
      );
      
      console.log(`  - Screenshot: ${screenshotName}`);
      console.log(`  - Touch targets: ${touchCheck.passed ? 'PASS' : 'FAIL'} (${touchCheck.smallTargets.length} issues)`);
      console.log(`  - Text readability: ${textCheck.passed ? 'PASS' : 'FAIL'} (${textCheck.smallText.length} issues)`);
      console.log(`  - Horizontal overflow: ${layoutCheck.hasHorizontalScroll ? 'FAIL' : 'PASS'}`);
      
      await context.close();
    });
  }
}
