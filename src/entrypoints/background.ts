import { browser } from 'wxt/browser';
import { defineBackground } from 'wxt/utils/define-background';
import { savePendingSession } from '@/lib/session';

// Only for saving all tabs the first time. Firefox opens its permission prompt under the
// popup, so the popup remembers the session and closes to show the prompt. Once it's allowed,
// the tabs are saved here and the popup reopens on "Saved" (#105). The browser loads this
// only for that event.
export default defineBackground(() => {
  browser.permissions.onAdded.addListener(({ permissions }) => {
    if (permissions?.includes('tabs')) void savePendingSession();
  });
});
