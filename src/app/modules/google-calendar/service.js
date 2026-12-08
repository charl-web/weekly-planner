// Google Calendar & Meet module: reads events and creates meetings (with Meet links and invites),
// using the app's shared Google sign-in. Talks only to the Google Calendar API.
"use strict";
const crypto = require("crypto");
const API = "https://www.googleapis.com/calendar/v3";
const tz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; } catch (e) { return "UTC"; } };
module.exports = function (ctx) {
  async function api(method, p, body) {
    const res = await ctx.fetch(API + p, { method, headers: { Authorization: "Bearer " + await ctx.googleToken(), "Content-Type": "application/json", Accept: "application/json" }, body: body ? JSON.stringify(body) : undefined });
    const t = await res.text(); let j = {}; try { j = t ? JSON.parse(t) : {}; } catch (e) {}
    if (res.status === 401) throw ctx.error("Google sign-in needs refreshing: Settings → Google account → Sign in with Google.", "needs_reauth");
    if (!res.ok) throw ctx.error((j.error && j.error.message) || ("HTTP " + res.status));
    return j;
  }
  const toISO = local => { const d = new Date(local); if (isNaN(d)) throw ctx.error("bad time " + local); return d.toISOString(); };
  // The meeting's video link: Google Meet, or a Zoom / Teams / Webex / Whereby link in the location or description.
  const CALL = /https:\/\/(?:[a-z0-9-]+\.)*(?:meet\.google\.com|zoom\.us|teams\.microsoft\.com|teams\.live\.com|webex\.com|whereby\.com)\/[^\s"'<>)]+/i;
  const findCall = e => { for (const t of [e.location, e.description]) { const m = CALL.exec(String(t || "").replace(/&amp;/g, "&")); if (m) return m[0]; } };
  const plain = e => Object.assign({}, e, { conferenceUrl: e.hangoutLink || (e.conferenceData && e.conferenceData.entryPoints && (e.conferenceData.entryPoints.find(x => x.entryPointType === "video") || {}).uri) || findCall(e) || undefined });
  return {
    tools: {
      async list_events(args) {
        const q = new URLSearchParams({ timeMin: toISO(args.startTime), timeMax: toISO(args.endTime), singleEvents: "true", orderBy: "startTime", maxResults: String(Math.min(250, Number(args.pageSize) || 250)) });
        return { events: ((await api("GET", "/calendars/primary/events?" + q.toString())).items || []).map(plain) };
      },
      // One meeting by its id, including cancelled ones (used to tell a moved meeting from a cancelled one).
      async get_event(args) {
        if (typeof args.id !== "string" || !/^[A-Za-z0-9_@.-]{1,200}$/.test(args.id)) throw ctx.error("bad meeting id");
        return plain(await api("GET", "/calendars/primary/events/" + encodeURIComponent(args.id)));
      },
      async create_event(args) {
        if (!args.summary || !args.startTime || !args.endTime) throw ctx.error("a meeting needs a title, start and end.");
        const body = { summary: String(args.summary).slice(0, 500), start: { dateTime: args.startTime, timeZone: tz() }, end: { dateTime: args.endTime, timeZone: tz() } };
        if (args.description) body.description = String(args.description).slice(0, 8000);
        if (args.location) body.location = String(args.location).slice(0, 500);
        if (Array.isArray(args.attendees) && args.attendees.length) body.attendees = args.attendees.filter(a => a && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a.email || "")).slice(0, 100).map(a => ({ email: a.email }));
        if (args.addGoogleMeetUrl) body.conferenceData = { createRequest: { requestId: crypto.randomUUID(), conferenceSolutionKey: { type: "hangoutsMeet" } } };
        const send = body.attendees && args.notificationLevel !== "NONE" ? "all" : "none";
        return plain(await api("POST", "/calendars/primary/events?conferenceDataVersion=1&sendUpdates=" + send, body));
      }
    },
    async status() {
      const g = ctx.googleStatus();
      if (!g.signedIn) return { ok: false, text: "Sign in with Google (Settings → Google account)." };
      if (g.missing.length) return { ok: false, text: "Sign in with Google again to allow Calendar." };
      return { ok: true, text: "Using Google sign-in" + (g.who ? " (" + g.who + ")" : "") };
    }
  };
};
