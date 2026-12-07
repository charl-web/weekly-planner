#!/usr/bin/env python3
"""Make the Mac app's copy of the planner from the Claude version:
- no Claude manifest, no Google Fonts (fonts are bundled), a policy that blocks all network from the page
- loads host.js (the app's local link) and uses it instead of Claude's runtime
- wording that refers to Claude is replaced."""
import re, sys
src = open(sys.argv[1]).read()
out = src

def rep(a, b, count=1):
    global out
    n = out.count(a)
    if n != count:
        sys.exit(f"expected {count} of {a[:70]!r}, found {n}")
    out = out.replace(a, b)

FONTS = "".join(
    f"@font-face{{font-family:'{fam}';font-weight:{w};font-style:normal;font-display:swap;src:url(fonts/{file}-latin-{w}-normal.woff2) format('woff2')}}\n"
    for fam, file, ws in [("IBM Plex Sans", "ibm-plex-sans", (400, 500, 600)),
                          ("IBM Plex Sans Condensed", "ibm-plex-sans-condensed", (500, 600, 700)),
                          ("IBM Plex Mono", "ibm-plex-mono", (400, 500))]
    for w in ws)

rep('<script type="application/json" id="claude-artifacts-manifest">{"permissions": ["menu-bar", "full-access"]}</script>\n',
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'self\' \'unsafe-inline\'; style-src \'self\' \'unsafe-inline\'; font-src \'self\'; img-src \'self\' data: blob:; connect-src \'none\'; frame-src \'none\'; form-action \'none\'">\n')
out = re.sub(r'<link rel="preconnect"[^>]*>\n', '', out)
out = re.sub(r'<link href="https://fonts\.googleapis\.com[^>]*>\n', '', out)
rep('<style>\n', '<style>\n' + FONTS, 1)
rep('<script>\n"use strict";', '<script src="host.js"></script>\n<script>\n"use strict";')
rep('window.claude', 'window.plannerHost', 2)

# Wording
rep('case "needs_reauth": return `Reconnect ${name} in claude.ai Settings → Connectors.`;',
    'case "needs_reauth": return `Check your ${name} key in Settings (⌘,).`;')
rep('''case "server_not_connected": return server === S_EV ? "Everhour's local connector isn't reachable here." : `Add the ${name} connector in claude.ai Settings → Connectors.`;''',
    '''case "server_not_connected": return `${name} isn't connected. Add your key in Settings (⌘,).`;''')
rep('Choose one when Claude asks.', 'Check Settings (⌘,).')
rep("Allow it when Claude asks.", "Check Settings (⌘,).")
for what in ["Everhour", "Asana", "Google Calendar"]:
    n = out.count(f'"Waiting for {what}… click Allow if the Claude app asks."')
    out = out.replace(f'"Waiting for {what}… click Allow if the Claude app asks."', f'"Waiting for {what}…"')
    if n == 0: sys.exit("missing waiting text for " + what)
rep('"This view can\'t reach your connectors. Open the page in Claude."', '"This app can\'t reach Asana or Everhour. Check Settings (⌘,)."')
rep('". Use the planner inside the Claude desktop app for time tracking."', '". Check your Everhour key in Settings (⌘,)."')
rep('"Everhour\'s local connector isn\'t running in the Claude desktop app."', '"Everhour isn\'t connected. Add your API key in Settings (⌘,)."')
rep('"Everhour can\'t run in a browser. Use the Mac app installed from the Claude desktop app."', '"Everhour isn\'t connected. Add your API key in Settings (⌘,)."')
rep('"Claude\'s local connector"', '"Direct to Everhour (your API key)"')
rep('"Mac app installed from Claude"', '"Week Planner for Mac"')
rep('installState === "available" ? "Claude desktop app" : installState === "installed" ? "Claude desktop app (Mac app already installed)" : "A browser or browser web app, not Claude\'s Mac app"', '"Week Planner for Mac"')
rep("It's saved only in a private file on this Mac, never in Claude.", "It's saved only on this Mac.")
rep('"Plan saved to your account"', '"Plan saved on this computer"')
rep('"Connecting to Asana, Gmail and Slack…"', '"Connecting to Asana and Everhour…"', out.count('"Connecting to Asana, Gmail and Slack…"') or 0) if '"Connecting to Asana, Gmail and Slack…"' in out else None


# --- standalone app: Settings button, no meeting creation until Calendar is connected, neutral shortcut wording
rep('<button class="btn" type="button" id="refreshBtn" title="Fetch Asana, email, calendar and Everhour again">Refresh</button>',
    '<button class="btn" type="button" id="refreshBtn" title="Fetch Asana and Everhour again">Refresh</button>\n      <button class="btn" type="button" id="appSettingsBtn" title="Asana and Everhour keys, export or import your plan" onclick="window.plannerBridge.invoke(\'settings:open\')">Settings</button>')
rep('function openMeet(pre, tab) {\n  if (tab) createTab = tab;', 'function openMeet(pre, tab) {\n  if (tab) createTab = tab;\n  if (window.NO_CALENDAR) createTab = "task";')
rep('tabs.replaceChildren(...[["meet", "Meeting"], ["task", "Asana task"]]', 'tabs.replaceChildren(...[["meet", "Meeting"], ["task", "Asana task"]].filter(([v]) => !(window.NO_CALENDAR && v === "meet"))')
rep('h("button", { class: "btn small", type: "button", text: "+ Meeting",', 'window.NO_CALENDAR ? null : h("button", { class: "btn small", type: "button", text: "+ Meeting",')
out = out.replace("Settings (⌘,)", "Settings")

rep('[["Asana", data.asana], ["Email", data.email], ["Calendar", data.cal]].forEach(', '[["Asana", data.asana], ["Email", data.email], ["Calendar", data.cal]].filter(([l]) => !((l === "Calendar" && window.NO_CALENDAR) || (l === "Email" && window.NO_EMAIL))).forEach(')
rep('[["all", "All"], ["asana", "Asana"], ["email", "Email"], ["slack", "Slack"]].forEach(', '[["all", "All"], ["asana", "Asana"], ["email", "Email"], ["slack", "Slack"]].filter(([v]) => !((v === "email" && window.NO_EMAIL) || (v === "slack" && window.NO_SLACK))).forEach(')

rep('{ saved: "Saved for later", pin: "📌 Pinned" }[it.kind] || "Slack"', '{ saved: "Saved for later", pin: "Picked in Slack" }[it.kind] || "Slack"')

# --- module hooks
rep('function renderAll() { pendingRender = false; catMemo = new Map(); renderSync(); renderTimer(); renderDays(); renderFilterChips(); renderBacklog(); renderDone(); refreshModal(); }',
    'function renderAll() { pendingRender = false; catMemo = new Map(); renderSync(); renderTimer(); renderDays(); renderFilterChips(); renderBacklog(); renderDone(); refreshModal(); if (window.WP) WP.runRender(); }')
rep('const evs = data.cal.items.concat(pendingMeets.filter(', 'const evs = data.cal.items.concat(window.WP ? WP.extraEvents() : [], pendingMeets.filter(')
rep('      window.NO_CALENDAR ? null : h("button", { class: "btn small", type: "button", text: "+ Meeting",',
    '      ...(window.WP ? WP.navButtons.map(b => h("button", { class: "btn small", type: "button", text: b.label, title: b.title || "", onclick: () => b.onClick() })) : []),\n      window.NO_CALENDAR ? null : h("button", { class: "btn small", type: "button", text: "+ Meeting",')

left = [m for m in re.findall(r'"[^"\n]*\bClaude\b[^"\n]*"|`[^`\n]*\bClaude\b[^`\n]*`', out)]
open(sys.argv[2], "w").write(out)
print("ok; strings still mentioning Claude:", len(left))
for l in left: print("  ", l[:120])
