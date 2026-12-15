# Changelog

How the extension changes from one version to the next. See [CONTRIBUTING.md](CONTRIBUTING.md#changelog) for how entries are written.

## Unreleased

### Improvements

- **Spaces are easier to tell apart when picking a category.** In the toolbar popup's category list and in **Move to…**, a line separates each space and its categories from the next

## 0.6.0 - 2026-12-11

A Masonry layout, a clearer first page with help on importing, a bookmarks folder named after Chickadee, text fields that are easy to see in every theme, and fixes for Firefox and big spaces.

### Features

- **A Masonry layout.** Under **Layout** in the settings panel, **Masonry** stacks the cards in columns, each right under the card above it, so short categories next to a long one leave no empty space. When a card changes height or a category is added, deleted or moved, the other cards slide to their new place. Cards share one column width, so **Card sizing** is hidden while it's chosen ([#172](https://github.com/joaotav/chickadee/issues/172))

### Improvements

- **A clearer first page.** With no spaces yet, the page explains spaces and categories, and **Create your first space** is its main button. **Import them** brings bookmarks from another browser or tool, and the help icon next to it opens a window that shows where Chickadee keeps your bookmarks, how folders become spaces and categories, and what importing does. A new space says to add a category, and the keyboard focus goes to **+ New category** ([#138](https://github.com/joaotav/chickadee/issues/138))
- **The bookmarks folder is called Chickadee.** The folder in Other Bookmarks that holds your spaces was called `Workspace`, which didn't say which extension it belongs to. New installs create `Chickadee` instead, and Chickadee's help names the folder the way your browser does, like "Other favorites › Chickadee" in Edge. If you already have a `Workspace` folder, Chickadee keeps using it: rename it to `Chickadee` so that Chickadee on another device finds it instead of creating a new one. Files exported before this version still import ([#167](https://github.com/joaotav/chickadee/issues/167))
- **Text fields are easy to see in every theme.** Their borders are darker in light themes and lighter in dark ones, reaching the 3:1 contrast that WCAG asks of controls, and a field with the focus gets a 2px ring like buttons do, instead of only a change of border color ([#135](https://github.com/joaotav/chickadee/issues/135))
- **Export says where it saved your data.** After **Export**, a message names the file, like "Exported data to chickadee-bookmarks-2026-12-10.html", since the browser may save it without showing anything ([#143](https://github.com/joaotav/chickadee/issues/143))

### Bug fixes

- **Chickadee no longer takes over a folder of yours called Workspace.** On a new install or a new device, it used the first bookmark folder with that name anywhere in your bookmarks, showing its folders as spaces. It now only uses a `Chickadee` folder directly in Other Bookmarks ([#167](https://github.com/joaotav/chickadee/issues/167))
- **Enter in Move to… no longer opens a bookmark.** In Firefox, picking a place with Enter could also open the next bookmark in the category the moved one left ([#161](https://github.com/joaotav/chickadee/pull/161))
- **Every bookmark shows in a space that grows while it's open.** A space shown while it had few bookmarks, then given many more, for example by an import or by sync, showed only its first 150 until you switched spaces

## 0.5.0 - 2026-12-06

Undo a save from the toolbar popup, undo with Ctrl+Z, switch spaces with the number keys and see every keyboard shortcut, with significant performance improvements for large spaces, readable text in every theme, menus that open where there's room and keyboard focus that stays where you were.

### Features

- **Undo a save from the toolbar popup.** **Undo** on the "Saved" message removes the page or tabs just saved and shows the form again as it was, to pick another place and save again. It takes the place of **Dismiss**, since clicking outside the popup or pressing Esc closes it ([#119](https://github.com/joaotav/chickadee/issues/119))
- **Undo with Ctrl+Z** (Cmd+Z on a Mac) while a message offers **Undo**, on the new tab page or in the toolbar popup. In a text field it still undoes the typing ([#153](https://github.com/joaotav/chickadee/issues/153))
- **Switch spaces with the number keys.** Pressing 1 to 9 outside a text field switches to that space, in the order the tabs are shown ([#102](https://github.com/joaotav/chickadee/issues/102))
- **See every keyboard shortcut,** with **Keyboard shortcuts** under **Help** in the settings panel ([#145](https://github.com/joaotav/chickadee/issues/145))

### Improvements

- **Large spaces perform much better.** Switching to a space with thousands of bookmarks shows its first cards in about 50 ms, down from nearly 2 seconds, opening a new tab on one takes about a third of the time, and the page no longer stalls for a moment after each bookmark change ([#115](https://github.com/joaotav/chickadee/issues/115), [#127](https://github.com/joaotav/chickadee/issues/127), [#128](https://github.com/joaotav/chickadee/issues/128))
- **The keyboard stays where you were after an action.** After deleting, moving, renaming, adding, editing or Undo, focus goes to the nearest bookmark, card or button instead of back to the top of the page, and a ⋯ menu closes when you Tab out of it ([#122](https://github.com/joaotav/chickadee/issues/122))
- **Undo says what it did,** like "Restored “GitHub”" or "Moved “Repos” back", so it shows even when what came back is out of sight. In the toolbar popup, the form that comes back says "Action undone" ([#153](https://github.com/joaotav/chickadee/issues/153))
- **Menus open where there's room.** A ⋯ menu near the bottom of the window opens upwards instead of running off-screen, and **Move to…**'s list of places scrolls inside itself when the window is too short for it ([#120](https://github.com/joaotav/chickadee/issues/120))
- **One word for what you save: bookmarks.** The page, its settings and the README now say "bookmarks" everywhere, where some places said "links", like "No bookmarks yet" in an empty category ([#141](https://github.com/joaotav/chickadee/issues/141))
- **A few controls match the rest of the page.** The popup's category list highlights the option under the pointer, "No bookmarks yet" lines up with the bookmarks, the Settings button is the size of the other top bar buttons, and **+ New category** lights up on hover like **+ Add bookmark** ([#126](https://github.com/joaotav/chickadee/issues/126))

### Bug fixes

- **Red, gray and accent text are easier to read in every theme.** Text that fell below the WCAG AA contrast minimum now reaches it: a hovered **Delete** gets a faint red background instead of the gray one, gray text is lighter on a highlighted row, and the reds and accent text in some themes are a shade lighter or darker ([#133](https://github.com/joaotav/chickadee/issues/133))
- **Reduced motion stops every slide and fold.** With the system's reduced-motion setting on, the space highlight, folding cards and reordering now change at once ([#123](https://github.com/joaotav/chickadee/issues/123))
- **A bookmark's ⋯ menu no longer opens behind the bookmarks below it** for a moment, when opened quickly or from the keyboard ([#124](https://github.com/joaotav/chickadee/issues/124))
- **"/" focuses the search on keyboard layouts that type it with AltGr** ([#75](https://github.com/joaotav/chickadee/issues/75))
- **Chrome refuses an address with spaces in its site name,** like "not a url", with the usual message, instead of saving it as a broken bookmark ([#125](https://github.com/joaotav/chickadee/issues/125))
- **The popup says it couldn't load your bookmarks** when loading fails, instead of "Couldn't save" ([#126](https://github.com/joaotav/chickadee/issues/126))

## 0.4.0 - 2026-11-30

Export and import your bookmarks, find a category by typing when saving, go straight from the popup to what you just saved, spot links saved more than once, and pick from five new themes.

### Features

- **Export and import your bookmarks,** from the new **Bookmarks** section of the settings panel, as a bookmarks file that browsers and other tools can read. Import works with files from Firefox, Chrome and most bookmark tools, merges spaces with the same name after asking, never changes what you have, and **Undo** removes what it added. The empty page offers it too, for bringing your links in from another browser ([#41](https://github.com/joaotav/chickadee/issues/41))
- **Find a category by typing,** when saving from the toolbar popup. The **Category** box opens a list of your categories by space, and typing part of a category's or space's name narrows it, so there's no scrolling through dozens of them. **All tabs** finds its space the same way ([#100](https://github.com/joaotav/chickadee/issues/100))
- **Open Chickadee from the toolbar popup,** with **Open the Chickadee app** at the top. It opens Chickadee in a new tab even when the browser's new tab page is set to something else ([#99](https://github.com/joaotav/chickadee/issues/99))
- **Go straight to what you just saved,** with **Go to category** in the popup's "Saved" message. Chickadee opens on the category and outlines its card for a moment. The message now stays for 6 seconds instead of 4, to leave time for it ([#103](https://github.com/joaotav/chickadee/issues/103))

### Improvements

- **Five new themes:** Neutral light, a plain light theme to match Neutral dark, Solarized Light, Nord, Gruvbox Dark and Everforest Dark. Settings lists the dark themes first, then the light ones. Tokyo Night is gone, being very close to Neutral dark, and if you used it, Chickadee switches to Neutral dark. Every theme's text is also a little easier on the eyes: secondary text, like URLs and counts, is easier to read, and the brightest text is softer ([#104](https://github.com/joaotav/chickadee/issues/104))
- **Links saved more than once are marked,** with a red warning sign. Clicking it lists the other places the link is saved in, so you can delete the copies you don't need. Turn the marks off in the settings panel, under **Links saved more than once** ([#45](https://github.com/joaotav/chickadee/issues/45))
- **Spaces, and categories in the same space, can't share a name.** **New space**, **Rename space**, **+ New category**, a category's **Rename** and the popup's **All tabs** say so when a name is taken, ignoring the space's icon and letter case. Moving a category to a space that already has one with its name asks to merge them, and **Undo** splits them again ([#92](https://github.com/joaotav/chickadee/issues/92))
- **Edit a bookmark's title and URL in one form,** from **Edit bookmark** in its **⋯** menu, which replaces **Rename** and **Edit URL**. The form is the same as **+ Add bookmark** ([#82](https://github.com/joaotav/chickadee/issues/82))
- **Messages say Dismiss instead of OK,** in the popup and on the new tab page, since the button only closes the message ([#103](https://github.com/joaotav/chickadee/issues/103))

### Bug fixes

- **Saving all tabs for the first time works in one go in Firefox.** Firefox's permission prompt opened hidden under the popup, and closing the popup to reach it lost the save. Now **Save tabs** closes the popup to show the prompt, and your tabs are saved as soon as you allow it, with the popup coming back to say so ([#105](https://github.com/joaotav/chickadee/issues/105))
- **Space tabs no longer jump when you switch spaces.** The selected tab widens to fit its ⋯ menu, which made the tabs after it jump into place. They now glide along with the sliding highlight ([#114](https://github.com/joaotav/chickadee/issues/114))
- **The popup's lists follow the theme.** The open **Category** and **Space** lists showed in the browser's own colors, like plain white in Rosé Pine Dawn. They're now drawn in the theme's colors ([#101](https://github.com/joaotav/chickadee/issues/101))
- **Long names no longer stretch the popup's lists across the screen.** In the **Category** and **Space** lists, long names are cut with "…", and hovering one shows it whole ([#95](https://github.com/joaotav/chickadee/issues/95))

## 0.3.0 - 2026-11-22

Save all your open tabs as a session, move categories and bookmarks to another space, find links by the name of their space or category, and pick any emoji as a space's icon.

### Features

- **Save all the tabs in a window as a new category,** from **All tabs** at the top of the toolbar popup, to close a working session and reopen it later with **Open all bookmarks**. Pinned tabs and pages that aren't web pages are left out. The first time, Chickadee asks for permission to read your tabs ([#35](https://github.com/joaotav/chickadee/issues/35))
- **Move a category to another space, or a bookmark to a category in any space,** with **Move to…** in its **⋯** menu. The list of places has a search field, and **Undo** puts it back ([#59](https://github.com/joaotav/chickadee/issues/59))

### Improvements

- **Search finds links by the name of their space or category too.** Typing "taxes" lists the links in Taxes, after any links whose own title or site matches, and words can be mixed, as in "taxes bank" ([#43](https://github.com/joaotav/chickadee/issues/43))
- **Pick a space's icon from every emoji,** with search and categories, from a button inside the name field of **New space** and **Rename space**. An emoji with skin tones offers them when you pick it, and **Random** picks one for you. The emoji are part of the extension, so nothing is downloaded ([#64](https://github.com/joaotav/chickadee/issues/64))
- **Drag a bookmark from anywhere on it,** as with categories, instead of by a grip over its icon. A click still opens it. With the keyboard, Tab to a bookmark's grip, now shown as an outline around it, and Space picks it up as before ([#72](https://github.com/joaotav/chickadee/issues/72))
- **The popup's message after saving shows the bookmark and where it went,** with the space's icon, and a line along the bottom counts down until the popup closes ([#78](https://github.com/joaotav/chickadee/issues/78))
- **Search lists up to 50 results instead of 10.** The list shows 10 at a time and scrolls for the rest
- **The popup's Save button reads "Save anyway" when the page is already saved,** since saving adds a second copy ([#44](https://github.com/joaotav/chickadee/issues/44))
- **+ New category has Add and Cancel buttons,** like + Add bookmark. A click elsewhere no longer creates the category: it closes the form if nothing is typed, and keeps it open otherwise
- **The card sizing option "Fixed" is now "Fixed width",** to say what stays the same

### Bug fixes

- **Messages at the bottom of the page no longer stretch across it for a long name.** They stop at 480 pixels and cut the name short, and hovering shows the whole message
- **The popup keeps a long category name to one line,** in the "Already in" note and after saving, cutting it short. Hovering shows it whole

## 0.2.0 - 2026-11-17

### Improvements

- Drag a category by its header instead of a small grip beside it. A click still collapses the category. With the keyboard, Tab to a category's grip, now shown as an outline around the header, and Space picks it up as before ([#27](https://github.com/joaotav/chickadee/issues/27))
- A category's collapse chevron sits at the right of its header, after the link count, pointing up while the category is open and down while it's collapsed ([#28](https://github.com/joaotav/chickadee/issues/28))
- The settings button shows a gear ([#24](https://github.com/joaotav/chickadee/issues/24))
- A category's **⋯** menu lists **Open all bookmarks** first, then **Rename** and **Delete**
- Messages stay longer and wait for you: the toolbar popup's "Saved to …" shows for 4 seconds instead of 1, and the messages at the bottom of the new tab page for 10 seconds instead of 8. Both pause while the pointer is over them. The popup's **OK** and the messages' **Undo** or **OK** close them at once, and a line around the messages shrinks as their time runs out ([#48](https://github.com/joaotav/chickadee/issues/48))
- A space's **⋯** menu sits inside its tab, on the selected tab only, so it's clear which space **Rename** and **Delete** change. The rename form opens under the tab ([#25](https://github.com/joaotav/chickadee/issues/25))
- Deleting a space that holds categories or bookmarks asks first, saying how many of each will go, as in "Delete space “Work” and its 3 categories (24 bookmarks)?". **Cancel**, Escape or a click elsewhere keeps it. An empty space is still deleted straight away, and **Undo** still follows ([#50](https://github.com/joaotav/chickadee/issues/50))
- With more spaces than fit in the top bar, the bar shows the tabs that fit and lists the rest under **N more ▾**, instead of making the page wider. The selected space always has its tab, so a space picked from the list shows up in the bar. To keep a space in view, drag its tab nearer the start. Long space names are cut short with "…", and hovering over one shows it whole ([#55](https://github.com/joaotav/chickadee/issues/55))
- The search results end with a line showing their keys: the arrow keys select a result, Enter opens it, and Ctrl+Enter or Ctrl+click opens it in a new tab in the background, keeping the search open. A Mac shows ⌘ instead of Ctrl ([#31](https://github.com/joaotav/chickadee/issues/31))
- In the Rosé Pine Dawn theme, filled buttons like **Save**, **Add** and **Delete** use deeper shades of the theme's purple and red, so their text is easier to read ([#60](https://github.com/joaotav/chickadee/issues/60))
- The **New space** and **Rename space** form, **+ Add bookmark** and the "Open N tabs?" question close when you click anywhere else, including on another menu or form, so only one is open at a time. A form you've typed in, or picked a new icon in, stays open until you save or cancel, so a stray click doesn't lose it ([#63](https://github.com/joaotav/chickadee/issues/63))

## 0.1.0 - 2026-11-08

The first release.

### Features

- The new tab page shows the bookmarks in **Other Bookmarks › Workspace**. Each folder in Workspace is a space, shown as a tab in the top bar, and each folder in a space is a card of links. The Workspace folder is created on first use.
- Collapse and expand categories by clicking their header, or all of a space's categories at once. Collapsed categories stay collapsed in new tabs and in other open tabs.
- A settings panel, opened from the button at the right of the top bar, changes how the page looks: five themes (Neutral dark, Tokyo Night, Rosé Pine, Dracula and the light Rosé Pine Dawn), comfortable or compact density, link titles on one line, up to two lines or with their URL, and cards that fit their content or share a fixed column width. Settings apply to every open tab right away, and sync to other computers through the browser's add-on or extension sync.
- Create spaces with the **+** button next to the tabs, picking an icon from a grid or typing any emoji, and rename them from the **⋯** button. Add categories with **+ New category** and links with **+ Add bookmark**, where a link without a title is named after its site. Rename categories and links, or change a link's URL, from their **⋯** menu. Clearing a link's title gives it back its site name. Enter saves and Escape cancels, and every change is saved to the browser's bookmarks.
- Delete spaces, categories and links from their **⋯** menu. A message at the bottom of the page offers **Undo** for 8 seconds, which puts back what was deleted in its old place, with everything inside it and its collapsed state. Only the most recent delete can be undone.
- **Open all bookmarks** in a category's **⋯** menu opens its links in background tabs, asking first when there are more than 10.
- Drag links within a category or into another one, categories within a space, and space tabs, and the browser's bookmarks follow. Links and categories have a grip that appears on hover, over the link's icon and left of the category's name. Tabs are dragged as a whole. With the keyboard, Space on a grip or tab picks it up, the arrow keys move it, and Space drops it. The Unsorted card and tab stay where they are.
- Save the page you're on from the extension's toolbar button. The popup lets you change the title and URL and pick a category, grouped by space, starting with the one you saved to last. It says where the page is already saved, if anywhere, and still lets you save it again. After saving it shows where the page went and closes. In Firefox, the page's icon is kept and shows on the new tab page.
- Search every link in every space from the box at the right of the top bar, including links in collapsed categories. Press `/` to jump to it once the page has focus. It matches titles and sites, forgives skipped letters ("gthb" finds GitHub), ignores accents and takes words in any order. Each result shows where the link lives and its address, with the matched letters highlighted. The arrow keys pick a result, Enter opens it, Ctrl+Enter or Cmd+Enter opens it in a background tab, and Escape clears the search.
