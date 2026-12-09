import { formatUtcDate, parseUtcDate } from './core/date';
import { saveLastSelection } from './storage';

const MENU_ID = 'convert-utc';

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_ID,
      title: 'Convert UTC Date Time',
      contexts: ['selection'],
    });
  });
});

chrome.contextMenus.onClicked.addListener((info) => {
  if (info.menuItemId !== MENU_ID || !info.selectionText) return;

  const parsed = parseUtcDate(info.selectionText);
  if (!parsed) return;

  // Start the write first so the popup has data to load, but do not await it:
  // openPopup() must run synchronously inside this user-gesture handler.
  void saveLastSelection(formatUtcDate(parsed), parsed.getTime());

  if (typeof chrome.action.openPopup !== 'function') return;

  chrome.action.openPopup().catch(() => {
    // Rejected when there is no focused window or the popup is already open.
  });
});
