// Ask Claude: opens Claude with a prompt filled in. Week Planner doesn't send anything to Claude itself;
// the person reads the prompt in Claude and presses send there.
"use strict";
const { app, shell } = require("electron");
module.exports = function (ctx) {
  return {
    tools: {
      async open(args) {
        const text = String(args.text || "").slice(0, 14000);
        const q = encodeURIComponent(text);
        const web = "https://claude.ai/new?q=" + q;
        if ((ctx.getSetting("openIn") || "app") === "app") {
          let hasApp = true;
          try { hasApp = !!app.getApplicationNameForProtocol("claude://"); } catch (e) {}
          if (hasApp) {
            try { await shell.openExternal("claude://claude.ai/new?q=" + q); return { opened: "app" }; } catch (e) { /* fall back to the browser */ }
          }
        }
        await shell.openExternal(web);
        return { opened: "web" };
      }
    },
    async status() { return { ok: true, text: "Opens in " + ((ctx.getSetting("openIn") || "app") === "app" ? "the Claude desktop app" : "claude.ai in your browser") + ". Nothing is sent until you press send in Claude." }; }
  };
};
