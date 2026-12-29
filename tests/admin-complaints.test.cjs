const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const source = fs.readFileSync("assets/telegram-admin-complaints.js", "utf8");

function mockNode(tag = "div") {
  return {
    tag, children: [], textContent: "", className: "", dataset: {}, hidden: false, value: "",
    events: {}, append(...children) {
      this.children.push(...children);
      for (const child of children) if (this.tag === "select" && child.selected) this.value = child.value;
    },
    replaceChildren(...children) { this.children = children; },
    setAttribute() {},
    addEventListener(type, cb) { this.events[type] = cb; },
    querySelectorAll() { return []; },
  };
}
const flatten = (node) => [node, ...node.children.flatMap(flatten)];
const settled = () => new Promise(resolve => setImmediate(resolve));

function boot(admin, respond) {
  const nodes = Object.fromEntries(["toolbar", "filter", "refresh", "total", "status", "list", "more"]
    .map(name => [name, mockNode()]));
  nodes.filter.value = "pending";
  nodes.toolbar.hidden = true;
  const root = { querySelector: key => nodes[key.replace("[data-complaint-", "").replace("]", "")] };
  const calls = [], opened = [];
  const UyDosh = {
    t: key => key, getLang: () => "ru", initTelegramMiniApp() {},
    ensureTelegramMiniAppSession: async () => true, isAdmin: () => admin,
  };
  vm.runInNewContext(source, {
    UyDosh, console, URLSearchParams, Intl,
    window: { Telegram: { WebApp: { openTelegramLink: url => opened.push(url) } } },
    document: { readyState: "complete", querySelector: () => root, createElement: mockNode, addEventListener() {} },
    fetchJsonAuth: async (path, options) => { calls.push({ path, options }); return respond(path, options); },
  });
  return { nodes, calls, opened };
}

test("non-admins do not fetch the complaint list", async () => {
  const { nodes, calls } = boot(false, () => { throw Error("unexpected fetch"); });
  await settled();
  assert.equal(calls.length, 0);
  assert.equal(nodes.toolbar.hidden, true);
  assert.equal(nodes.status.textContent, "admin.denied");
});

test("admin sees complaint, reporter's Telegram fallback, original listing, and can update status", async () => {
  const report = {
    id: 10, status: "pending", listing_id: 3763, complainant_id: 930,
    text: "<img src=x onerror=alert(1)>", created_at: "2026-12-29T10:54:00Z",
    category: { name_ru: "Риэлтор / Не хозяин" },
    complainant: { id: 930, telegram_username: "", profile: { name: "Example", telegram: "@example_user" } },
    listing: { id: 3763, title: "Test listing", user_id: 42, user: { id: 42, telegram_username: "owner_test" } },
  };
  const app = boot(true, (path) => path.endsWith("/status")
    ? { id: 10, status: "resolved" }
    : { complaints: [report], total: 1 });
  await settled();
  assert.equal(app.calls[0].path, "/admin/complaints");
  assert.equal(app.calls[0].options.params.status, "pending");
  const all = flatten(app.nodes.list);
  assert.ok(all.some(node => node.textContent === "Риэлтор / Не хозяин"));
  assert.ok(all.some(node => node.textContent === report.text && node.tag === "p"));
  assert.ok(all.some(node => node.href?.includes("id=3763")));
  assert.ok(all.some(node => node.href?.includes("user=930")));
  const telegram = all.find(node => node.textContent === "@example_user");
  telegram.events.click();
  assert.equal(app.opened[0], "https://t.me/example_user");
  const select = all.find(node => node.tag === "select");
  const save = all.find(node => Object.hasOwn(node.dataset, "saveStatus"));
  select.value = "resolved";
  select.events.change();
  assert.equal(save.disabled, false);
  await save.events.click();
  assert.equal(app.calls[1].path, "/admin/complaints/10/status");
  assert.equal(app.calls[1].options.method, "PATCH");
  assert.equal(app.calls[1].options.body.status, "resolved");
});

test("401/403 clears complaint list and disables access", async () => {
  const { nodes, calls } = boot(true, () => { throw Object.assign(new Error(), { status: 403 }); });
  await settled();
  assert.equal(calls.length, 1);
  assert.equal(nodes.toolbar.hidden, true);
  assert.equal(nodes.list.hidden, true);
  assert.equal(nodes.status.textContent, "admin.denied");
});
