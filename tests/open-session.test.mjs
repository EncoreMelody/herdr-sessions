// Clicking a session row: resume() and findOpen() of mods/sessions/main.js, with stubs for herdr.
// Run:  node --test open-session.test.mjs        (Node 20 or later, no dependencies, synthetic data only)
// REF=<git ref> tests the files of that commit instead of the working tree, for example REF=bb6912b.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const ROOT = execFileSync("git", ["-C", import.meta.dirname, "rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim();
const source = (rel) => process.env.REF
  ? execFileSync("git", ["-C", ROOT, "show", `${process.env.REF}:${rel}`], { encoding: "utf8" })
  : fs.readFileSync(path.join(ROOT, rel), "utf8");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "herdr-test-"));

const world = globalThis.world = { panes: [], terminals: [], agents: [], ran: [], closed: 0 };
fs.writeFileSync(path.join(tmp, "main.mjs"), "const w = globalThis.world; class View {}; const div=()=>{}, svg=div, v_flex=div, h_flex=div, InputState={}, Input={};" +
  "const agents=()=>w.agents, panes=()=>w.panes, terminals=()=>w.terminals, exec=div, home=()=>'H', run=(c,a)=>{w.ran.push([c,a])}, theme=div, props=()=>({overlay:1}), closeOverlay=()=>{w.closed++}, window=div;\n" +
  source("mods/sessions/main.js").replace(/^import .*$/gm, ""));
const { default: Sessions } = await import(pathToFileURL(path.join(tmp, "main.mjs")));
const ID = "1dc47dea-08cf-454a-a4f1-0931ab3aeb46";
const row = (o = {}) => ({ id: ID, agent: "agy", cwd: "D:\\w", title: "t", name: "", ...o });
function setup(terms, sessions = [row()]) {
  Object.assign(world, { ran: [], closed: 0, agents: [],
    terminals: terms.map((t, i) => ({ address: `t${i}`, state: "live", labels: {}, argv: ["pwsh", "-NoExit"], created_ms: 0, status: "idle", ...t })),
    panes: terms.map((t, i) => ({ pane: `p${i}`, terminal: `t${i}`, cwd: t.cwd ?? "D:/w/", app: t.app ?? null, focused: !!t.focused, program: { key: "x" } })) });
  const v = new Sessions(); v.popup = true; v.sessions = sessions; v.notice = ""; v.noticeText = "";
  const cx = { notify() {} };
  return { v, click: (s = sessions[0]) => { world.ran = []; v.resume(s, cx); return world.ran.map(([c, a]) => `${c}:${a.pane ?? a.argv.join(" ")}`).join(); } };
}
const OPENED = `tab.new:agy --conversation ${ID}`;
const PS = ["pwsh.exe", "-NoExit", "-Command", `& 'agy' '--conversation' '${ID}'`];

test("not open: opens a tab", () => assert.equal(setup([]).click(), OPENED));
test("session label: jumps", () => assert.equal(setup([{ labels: { "resume.session": ID, "resume.agent": "agy" }, app: "antigravity" }]).click(), "pane.focus:p0"));
test("id in the PowerShell command line: jumps", () => assert.equal(setup([{ argv: PS, app: "antigravity" }]).click(), "pane.focus:p0"));
test("tab just opened, no status yet: jumps, not a second copy", () => assert.equal(setup([{ argv: PS, status: null, created_ms: Date.now() }]).click(), "pane.focus:p0"));
test("agent gone (no status, old tab): opens", () => assert.equal(setup([{ argv: PS, status: null }]).click(), OPENED));
test("the label wins over an old command line (after /new)", () => assert.equal(setup([{ argv: PS, labels: { "resume.session": "other" }, app: "antigravity" }]).click(), OPENED));
test("already looking at it: asks once, then opens a copy", () => {
  const { v, click } = setup([{ argv: PS, app: "antigravity", focused: true }]);
  assert.equal(click(), ""); assert.match(v.noticeText, /click again/); assert.equal(click(), OPENED);
});
test("same agent, same folder, no session named: asks once, then opens", () => {
  const { click } = setup([{ app: "antigravity" }]);
  assert.equal(click(), ""); assert.equal(click(), OPENED);
});
test("asking is per row", () => {
  const b = row({ id: "ffffffff-0000-0000-0000-000000000000" });
  const { click } = setup([{ app: "antigravity" }], [row(), b]);
  assert.equal(click(), ""); assert.equal(click(b), ""); assert.equal(click(), "");
});
test("another agent or another folder: opens at once", () => {
  assert.equal(setup([{ app: "codex" }]).click(), OPENED);
  assert.equal(setup([{ app: "antigravity", cwd: "D:/x" }]).click(), OPENED);
});
test("the folder's agent is known to run another session: opens at once", () => {
  const other = "aaaaaaaa-0000-0000-0000-000000000000";
  assert.equal(setup([{ app: "antigravity", argv: ["agy", "--conversation", other] }], [row(), row({ id: other })]).click(), OPENED);
});
test("a finished terminal is ignored", () => assert.equal(setup([{ argv: PS, state: "finished" }]).click(), OPENED));
test("part of an id is not a match", () => assert.equal(setup([{ argv: ["agy", "--conversation", `${ID}0`], app: "codex" }]).click(), OPENED));
test("Claude running, label found: jumps even with no name", () => assert.equal(
  setup([{ labels: { "resume.session": ID }, app: "claude-code" }, { app: "claude-code" }], [row({ agent: "claude", live: true })]).click(), "pane.focus:p0"));
test("Claude not running: resumes, whatever an old command line says", () => assert.equal(
  setup([{ argv: ["claude", "--resume", ID], app: "claude-code" }], [row({ agent: "claude", live: false })]).click(), `tab.new:claude --resume ${ID}`));
test("Claude running outside herdr: notice as before", () => {
  const { v, click } = setup([], [row({ agent: "claude", live: true })]);
  assert.equal(click(), ""); assert.equal(v.notice, ID); assert.equal(v.noticeText, "");
});
test("another session is named by the label, same folder: opens at once", () => assert.equal(
  setup([{ labels: { "resume.session": "other" }, app: "antigravity" }]).click(), OPENED));
test("Claude running, its terminal is focused already: jumps there (the popup closes)", () => {
  const { click } = setup([{ labels: { "resume.session": ID }, app: "claude-code", focused: true }], [row({ agent: "claude", live: true })]);
  assert.equal(click(), "pane.focus:p0"); assert.equal(world.closed, 1);
});
test("a notice of one row does not leave its text on the next", () => {
  const c = row({ id: "cccccccc-0000-0000-0000-000000000000", agent: "claude", live: true, cwd: "D:/z" });
  const { v, click } = setup([{ app: "antigravity" }], [row(), c]);
  click(); assert.match(v.noticeText, /maybe open/); click(c); assert.equal(v.notice, c.id); assert.equal(v.noticeText, "");
});
