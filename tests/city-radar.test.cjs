const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
class Element {
  constructor(tag = "div") {
    this.tag = tag;
    this.children = [];
    this.value = "";
    this.textContent = "";
    this.handlers = {};
    this.dataset = {};
    this.disabled = false;
    this.isConnected = true;
  }
  append(...nodes) {
    this.children.push(...nodes);
  }
  prepend(...nodes) {
    this.children.unshift(...nodes);
  }
  replaceChildren(...nodes) {
    this.children = nodes;
  }
  setAttribute(key, value) {
    this[key] = value;
  }
  addEventListener(key, fn) {
    this.handlers[key] = fn;
  }
  querySelectorAll(selector) {
    const walk = (node) => [node, ...(node.children || []).flatMap(walk)];
    const all = walk(this).slice(1);
    if (selector === "button") return all.filter((node) => node.tag === "button");
    if (selector === "a[data-original-title]") {
      return all.filter((node) => node.tag === "a" && node.dataset.originalTitle != null);
    }
    return [];
  }
  reportValidity() {
    return true;
  }
  scrollIntoView() {}
}
const tick = () => new Promise((resolve) => setImmediate(resolve));
function setup({ admin = false, allowed = true, detail = false, gathering = false, createGathering = false } = {}) {
  const elements = new Map(),
    calls = [],
    events = {};
  const el = (id) => {
    if (!elements.has(id)) elements.set(id, new Element());
    return elements.get(id);
  };
  const sections = ["sources", "drafts", "events"].map((id) => {
    const b = new Element("button");
    b.dataset.section = id;
    return b;
  });
  const context = {
    URL,
    URLSearchParams,
    crypto: require("node:crypto").webcrypto,
    Intl,
    Date,
    console,
    location: {
      pathname: gathering ? (createGathering ? "/telegram/create-gathering.html" : "/telegram/gathering.html") : detail ? "/telegram/event.html" : "/telegram/events.html",
      search: detail || (gathering && !createGathering) ? "?id=1" : "",
    },
    document: {
      createElement: (tag) => new Element(tag),
      getElementById: el,
      querySelectorAll: (selector) =>
        selector === "[data-section]" ? sections : [],
      addEventListener: (key, fn) => (events[key] = fn),
    },
    addEventListener() {},
    IntersectionObserver: class {
      constructor(callback) { context.observer = callback; }
      observe() {}
      disconnect() {}
    },
    UyDosh: {
      getLang: () => "ru",
      initTelegramMiniApp() {},
      loadingMarkup(){return '<span class="loading-spinner"></span>';},
      ensureTelegramMiniAppSession: async () => allowed,
      isAdmin: () => allowed,
    },
  };
  const request = (path, options) =>
    new Promise((resolve, reject) =>
      calls.push({ path, options, resolve, reject }),
    );
  context.UyDosh.cityRadarPublic = request;
  context.UyDosh.cityRadarAdmin = request;
  context.UyDosh.communityEvent = request;
  context.UyDosh.communityEventPublic = request;
  context.window = context;
  vm.createContext(context);
  vm.runInContext(fs.readFileSync("assets/i18n/ru.js", "utf8"), context);
  context.UyDosh.t = key => context.I18N.ru[key];
  vm.runInContext(fs.readFileSync("assets/city-radar-ui.js", "utf8"), context);
  vm.runInContext(
    fs.readFileSync(
      gathering ? "assets/telegram-gatherings.js" : admin ? "assets/telegram-admin-events.js" : "assets/telegram-events.js",
      "utf8",
    ),
    context,
  );
  return { context, el, calls, events, sections };
}
const event = {
  id: "1",
  title: "<img src=x onerror=alert(1)>",
  category: "sports_and_fitness",
  starts_at: "2026-12-01T18:00:00+05:00",
  venue: "Ташкент",
  price: null,
  registration_url: "javascript:alert(1)",
  source_url: "https://t.me/example/1",
};
test("late public responses cannot overwrite filters; pagination uses server next offset", async () => {
  const s = setup();
  assert.ok(s.el("event-categories").children.some(button => button.dataset.category === "nightlife_and_parties"));
  s.el("event-categories").children.find(button => button.dataset.category === "sports_and_fitness").handlers.click();
  assert.equal(s.calls[1].options.category, "sports_and_fitness");
  s.calls[1].resolve({ events: [event], next_offset: 20 });
  await tick();
  s.calls[0].resolve({ events: [], next_offset: null });
  await tick();
  assert.equal(s.el("radar-list").children.length, 1);
  s.context.observer([{ isIntersecting: true }]);
  assert.equal(s.calls[2].options.offset, 20);
  s.calls[2].resolve({
    events: [event, { ...event, id: "2" }],
    next_offset: null,
  });
  await tick();
  assert.equal(s.el("radar-list").children.length, 2);
  assert.equal(s.el("radar-more").hidden, true);
  s.el("event-categories").children[0].handlers.click();
  assert.equal(s.calls[3].options.offset, 0);
  assert.equal(s.calls[3].options.date_from, undefined);
  s.calls[3].resolve({ events: [], next_offset: null });
  await tick();
});
test("event title stays text, unsafe URLs are omitted and unknown price stays unknown", async () => {
  const s = setup({ detail: true });
  s.calls[0].resolve(event);
  await tick();
  const card = s.el("radar-list").children[0].children[0];
  assert.equal(card.children[1].textContent, event.title);
  assert.equal(
    card.children.find((n) => n.tag === "strong").textContent,
    "Стоимость не указана",
  );
  const links = card.children.at(-1).children;
  assert.equal(links.length, 1);
  assert.equal(links[0].href, event.source_url);
});
test("503 clears old events and offers retry", async () => {
  const s = setup();
  s.calls[0].reject({ status: 503 });
  await tick();
  assert.match(s.el("radar-status").textContent, /недоступна/);
  assert.equal(s.el("radar-list").children.length, 0);
  assert.equal(s.el("radar-retry").hidden, false);
});
test("non-admin never requests private endpoints", async () => {
  const s = setup({ admin: true, allowed: false });
  await tick();
  assert.equal(s.calls.length, 0);
  assert.match(s.el("radar-status").textContent, /администратора/);
});
test("source review preserves revision and never starts collection on opening", async () => {
  const s = setup({ admin: true });
  await tick();
  s.calls[0].resolve({
    sources: [
      {
        id: 7,
        revision: 12,
        handle: "example",
        enabled: false,
        access_status: "pending",
        collection_permission: "pending",
        ai_permission: "pending",
        publication_permission: "pending",
      },
    ],
  });
  await tick();
  s.el("radar-list").children[0].children.at(-1).handlers.click();
  assert.equal(s.calls.length, 1);
  const form = s
    .el("radar-editor")
    .children[0].children.find((e) => e.tag === "form");
  form.handlers.submit({ preventDefault() {} });
  assert.equal(s.calls[1].path, "/sources/7/review");
  assert.equal(s.calls[1].options.body.expected_revision, 12);
  assert.equal(s.calls[1].options.body.enabled, false);
  s.calls[1].reject({ status: 409 });
  await tick();
  assert.match(s.el("radar-status").textContent, /Обновите/);
  assert.equal(s.el("radar-editor").children.length, 0);
});

test("draft acceptance stays separate from publication and preserves Tashkent time", async () => {
  const s = setup({ admin: true });
  await tick();
  s.calls[0].resolve({ sources: [] });
  await tick();
  s.sections[1].handlers.click();
  const d = {
    id: "4",
    revision: 9,
    status: "needs_review",
    source: { handle: "example" },
    text: "Event",
    verification: { canAccept: true, blockers: [] },
    event: {
      ...event,
      title: "Event",
      announcement_status: "scheduled",
      registration_url: null,
      evidence: { title: "Event", date: null, venue: null, price: null },
    },
  };
  s.calls[1].resolve({ drafts: [d] });
  await tick();
  s.el("radar-list").children[0].children.at(-1).handlers.click();
  s.calls[2].resolve(d);
  await tick();
  const form = s
    .el("radar-editor")
    .children[0].children.find((n) => n.tag === "details" && n.children.some(c => c.tag === "form")).children.find(n => n.tag === "form");
  const decision = form.children.find((n) => n.textContent === "Решение")
    .children[0];
  decision.value = "accepted";
  form.handlers.submit({ preventDefault() {} });
  assert.equal(s.calls[3].path, "/drafts/4/review");
  assert.equal(s.calls[3].options.body.expected_revision, 9);
  assert.equal(
    s.calls[3].options.body.event.starts_at,
    "2026-12-01T18:00:00+05:00",
  );
  assert.equal(
    s.calls.some((call) => call.path.endsWith("/publish")),
    false,
  );
  s.calls[3].reject({ status: 409 });
  await tick();
});

test("load-more failure keeps the feed and retry requests the same offset", async () => {
  const s = setup();
  s.calls[0].resolve({ events: [event], next_offset: 20 });
  await tick();
  s.context.observer([{ isIntersecting: true }]);
  s.calls[1].reject({ status: 500 });
  await tick();
  assert.equal(s.el("radar-list").children.length, 1);
  s.el("radar-retry").handlers.click();
  assert.equal(s.calls[2].options.offset, 20);
  s.calls[2].resolve({ events: [{ ...event, id: "2" }], next_offset: null });
  await tick();
  assert.equal(s.el("radar-list").children.length, 2);
});

test("covers use only guarded API URLs and disappear cleanly on download error",async()=>{
 const s=setup();s.calls[0].resolve({events:[{...event,photo_url:"/events/1/photo"},{...event,id:"2",photo_url:"https://tracker.invalid/image.jpg"}],next_offset:null});await tick();
 const first=s.el("radar-list").children[0],second=s.el("radar-list").children[1];
 assert.equal(first.children[0].tag,"img");assert.equal(first.children[0].src,"https://api.uydosh.com/events/1/photo");
 first.children[0].handlers.error();assert.equal(first.children[0].hidden,true);
 assert.equal(second.children[0].tag,"div");
});

test("event detail hides deletion from ordinary visitors", async () => {
  const s = setup({ detail: true, allowed: false });
  s.calls[0].resolve(event);
  await tick();
  assert.equal(s.el("radar-list").children.length, 1);
  assert.equal(s.calls.length, 1);
});

test("admin deletion requires confirmation and uses the current publication revision", async () => {
  const s = setup({ detail: true });
  s.context.confirm = () => false;
  s.calls[0].resolve(event);
  await tick();
  const button = s.el("radar-list").children.at(-1);
  assert.equal(button.textContent, "Удалить мероприятие");
  await button.handlers.click();
  assert.equal(s.calls.length, 1);
  s.context.confirm = () => true;
  const deleting = button.handlers.click();
  assert.equal(s.calls[1].path, "/events/1");
  s.calls[1].resolve({ event: { id: "1", revision: 7 } });
  await tick();
  assert.equal(s.calls[2].path, "/events/1/withdraw");
  assert.equal(s.calls[2].options.body.expected_revision, 7);
  assert.equal(s.calls[2].options.method, "POST");
  s.calls[2].resolve({ event: { status: "withdrawn" } });
  await deleting;
  assert.equal(s.el("radar-list").children.length, 0);
  assert.equal(s.el("radar-status").textContent, "Мероприятие удалено из афиши.");
});

test("a rejected admin deletion keeps the event visible and allows retry", async () => {
  const s = setup({ detail: true });
  s.context.confirm = () => true;
  s.calls[0].resolve(event);
  await tick();
  const button = s.el("radar-list").children.at(-1);
  const deleting = button.handlers.click();
  s.calls[1].reject({ status: 403 });
  await deleting;
  assert.equal(s.el("radar-list").children.length, 2);
  assert.equal(button.disabled, false);
  assert.equal(s.calls.length, 2);
});

function descendants(node) { return [node, ...node.children.flatMap(descendants)]; }
test('community feed cards route to the gathering instead of a Telegram event', () => {
  const s=setup();
  const card=s.context.CityRadarUI.card({...event,id:'community:42',source_kind:'community'});
  const links=descendants(card).filter(e=>e.tag==='a');
  assert.equal(links.length,1);
  assert.equal(links[0].href,'/telegram/gathering.html?id=42');
  assert.equal(descendants(card).some(e=>String(e.className).includes('radar-event-chevron')), true);
  assert.equal(descendants(card).some(e=>e.textContent==='Подробнее'), false);
});
test('gathering form sends a private address separately and preserves Tashkent time', async()=>{
  const s=setup({gathering:true,createGathering:true});await tick();
  const form=descendants(s.el('radar-list')).find(e=>e.tag==='form');
  const fields=descendants(form).filter(e=>['input','textarea','select'].includes(e.tag)&&e.type!=='file');
  ['Мафия дома','Играем в мафию с новыми друзьями','board_games_and_social','2026-12-12T18:00','Ташкент, Юнусабад','Квартира 99','6','0'].forEach((v,i)=>fields[i].value=v);
  const action=form.handlers.submit({preventDefault(){}});await tick();
  assert.equal(s.calls[0].options.body.starts_at,'2026-12-12T18:00:00+05:00');
  assert.equal(s.calls[0].options.body.private_location,'Квартира 99');
  assert.equal(s.calls[0].options.body.venue,'Ташкент, Юнусабад');
  assert.equal(s.calls[0].options.body.price.amount,0);
  s.calls[0].resolve({id:'42'});await action;
  assert.equal(s.context.location.href,'/telegram/gathering.html?id=42');
});
test('requesting to join refreshes membership instead of granting immediate admission',async()=>{
  const s=setup({gathering:true});await tick();
  const detail={...event,starts_at:new Date(Date.now()+86400000).toISOString(),description:'Мафия с друзьями',owner_name:'Организатор',capacity:6,spots_left:5,status:'published',is_owner:false,can_manage:false,my_status:null,private_location:null};
  s.calls[0].resolve(detail);await tick();
  const join=descendants(s.el('radar-list')).find(e=>e.textContent==='Хочу с вами');
  const action=join.handlers.click();assert.equal(s.calls[1].path,'/1/join');
  s.calls[1].resolve({status:'pending'});await tick();
  s.calls[2].resolve({...detail,my_status:'pending'});await action;
  assert.ok(descendants(s.el('radar-list')).some(e=>e.textContent.includes('Ждём решения организатора')));
});

test('gathering cover uploads after creation and a failed upload retries the same event',async()=>{
  const s=setup({gathering:true,createGathering:true});await tick();
  s.context.UyDosh.resizeImageFileForUpload=async()=> 'data:image/jpeg;base64,dGVzdA==';
  const form=descendants(s.el('radar-list')).find(e=>e.tag==='form');
  const file=descendants(form).find(e=>e.type==='file');file.files=[{type:'image/jpeg',size:100}];file.handlers.change();await tick();
  const fields=descendants(form).filter(e=>['input','textarea','select'].includes(e.tag)&&e.type!=='file');
  ['Мафия дома','Играем в мафию с друзьями','board_games_and_social','2026-12-12T18:00','Ташкент','Дом 1','6','0'].forEach((v,i)=>fields[i].value=v);
  const first=form.handlers.submit({preventDefault(){}});await tick();s.calls[0].resolve({id:'42'});await tick();
  assert.equal(s.calls[1].path,'/42/photo');
  assert.equal(s.calls[1].options.body.imageData,'data:image/jpeg;base64,dGVzdA==');
  s.calls[1].reject({status:500});await first;
  const second=form.handlers.submit({preventDefault(){}});await tick();
  assert.equal(s.calls.length,3);assert.equal(s.calls[2].path,'/42/photo');
  s.calls[2].resolve({photo_url:'/community-events/42/photo'});await second;
  assert.equal(s.context.location.href,'/telegram/gathering.html?id=42');
});

test("detail keeps a collapsed map for the event address", () => {
  const s = setup();
  const ui = s.context.CityRadarUI;
  const description = [
    "Адрес: VM Bar",
    "Яшнабадский р-н, улица Садыка",
    "Азимова,50",
    "Здание Semurg Insurance",
    "Ориентир: через дорогу от Корзинки",
    "Бронирование через телеграм",
  ].join("\n");
  assert.equal(
    ui.eventMapQuery({ venue: "VM Bar", description }),
    "VM Bar Яшнабадский р-н, улица Садыка Азимова,50 Здание Semurg Insurance, Ташкент",
  );
  assert.equal(ui.eventMapQuery({ venue: "Бизнес-центр ALPHA" }), "Бизнес-центр ALPHA, Ташкент");
  assert.equal(ui.eventMapQuery({ description: "Вход свободный" }), "");
  const card = ui.card({ ...event, venue: "VM Bar", description }, true);
  const panel = descendants(card).find((node) => String(node.className).includes("radar-event-map"));
  assert.equal(panel.tag, "details");
  assert.notEqual(panel.open, true);
  assert.equal(descendants(panel).some((node) => node.textContent === "Карта"), true);
  assert.equal(
    descendants(ui.card({ ...event, description: "Вход свободный", venue: "" }, true)).some((node) =>
      String(node.className).includes("radar-event-map"),
    ),
    false,
  );
  assert.equal(
    descendants(ui.card({ ...event, venue: "VM Bar", description }, false)).some((node) =>
      String(node.className).includes("radar-event-map"),
    ),
    false,
  );
});

test("event detail puts the price under the description and the place under that", () => {
  const card = setup().context.CityRadarUI.card({
    ...event,
    description: "Играем дома",
    venue: "Учтепа 26",
    price: { amount: 0, currency: "UZS" },
  }, true);
  const body = descendants(card).find((node) => String(node.className).includes("radar-card-body"));
  const index = (className) => body.children.findIndex((node) => String(node.className).includes(className));
  const descriptionAt = index("radar-event-description");
  const priceAt = index("radar-event-price");
  const mapAt = index("radar-event-map");
  assert.ok(descriptionAt >= 0 && descriptionAt < priceAt && priceAt < mapAt);
});

test("detail registration button uses a website instead of a Telegram link", () => {
  const ui = setup().context.CityRadarUI;
  const anchors = (card) => descendants(card).filter((node) => node.tag === "a" && String(node.className).includes("radar-icon-action"));
  assert.equal(ui.eventRegistrationUrl({ registration_url: "https://t.me/vm_bar_bot" }), "");
  assert.equal(
    ui.eventRegistrationUrl({
      registration_url: "https://t.me/FARRUKH_NAGLIY",
      description: "Билеты: https://iticket.uz/ru/event/1\nКарта https://yandex.ru/maps/-/abc",
    }),
    "https://iticket.uz/ru/event/1",
  );
  const telegramOnly = ui.card({ ...event, registration_url: "https://t.me/vm_bar_bot", description: "Бронь в боте" }, true);
  assert.deepEqual(anchors(telegramOnly).map((anchor) => anchor.textContent), ["Пост в Telegram"]);
  const site = ui.card({
    ...event,
    registration_url: "https://anons.uz/ru/concerts/1",
    description: "Подробности в посте",
  }, true);
  const labels = anchors(site).map((anchor) => [anchor.textContent, anchor.href]);
  assert.deepEqual(labels, [
    ["Регистрация", "https://anons.uz/ru/concerts/1"],
    ["Пост в Telegram", "https://t.me/example/1"],
  ]);
  assert.equal(
    anchors(ui.card({ ...event, registration_url: "https://anons.uz/ru/concerts/1" }, false)).some((anchor) => anchor.textContent === "Регистрация"),
    false,
  );
});

test("detail adds a call button when the text contains a phone", () => {
  const s = setup();
  const ui = s.context.CityRadarUI;
  assert.equal(ui.eventPhoneNumber("Все вопросы по телефону +998 90 097\n19 41"), "+998900971941");
  assert.equal(ui.eventPhoneNumber("998 90 097 19 41"), "+998900971941");
  assert.equal(ui.eventPhoneNumber("Начало в 19:00, билет 50 000 сум"), "");
  const card = ui.card({ ...event, description: "Звоните +998 90 097 19 41" }, true);
  const call = descendants(card).find((node) => String(node.className).includes("radar-call"));
  assert.equal(call.tag, "button");
  assert.equal(call.textContent, "Позвонить");
  const opened = [];
  s.context.open = (url) => opened.push(url);
  call.handlers.click();
  assert.deepEqual(opened, ["tel:+998900971941"]);
  assert.equal(
    descendants(ui.card({ ...event, description: "Звоните +998 90 097 19 41" }, false)).some((node) =>
      String(node.className).includes("radar-call"),
    ),
    false,
  );
  assert.equal(
    descendants(ui.card({ ...event, description: "Начало в 19:00" }, true)).some((node) =>
      String(node.className).includes("radar-call"),
    ),
    false,
  );
});

test('detail preserves full description as text and highlights paid prices',()=>{
  const s=setup();
  const description='Полное описание\nВторая строка <script>alert(1)</script>';
  const card=s.context.CityRadarUI.card({...event,description,price:{amount:50000,currency:'UZS'}},true);
  const nodes=descendants(card),text=nodes.find(e=>e.className==='radar-event-description');
  const plain=node=>node.children?.length?node.children.map(plain).join(''):String(node.textContent||'');
  assert.equal(plain(text),description);assert.equal(text.innerHTML,undefined);
  const mentioned=s.context.CityRadarUI.card({...event,description:'Пишите @NAGLOSTY_MANAGER и https://t.me/FARRUKH_NAGLIY, не на почту name@domain.com и не пост https://t.me/example/1'},true);
  const block=descendants(mentioned).find(e=>e.className==='radar-event-description');
  const links=descendants(block).filter(e=>e.tag==='a');
  assert.deepEqual(links.map(e=>e.textContent),['@NAGLOSTY_MANAGER','@FARRUKH_NAGLIY']);
  assert.deepEqual(links.map(e=>e.href),['https://t.me/NAGLOSTY_MANAGER','https://t.me/FARRUKH_NAGLIY']);
  assert.equal(plain(block).includes('https://t.me/example/1'),true);
  assert.equal(plain(block).includes('name@domain.com'),true);
  const price=nodes.find(e=>e.className==='radar-event-price radar-price-free');
  assert.ok(price);
  assert.equal(price.children.find(e=>e.className==='radar-price-icon')!=null,true);
  assert.equal(price.children.find(e=>e.tag==='span'&&e.textContent)?.textContent,'50.000 UZS');
  assert.equal(descendants(s.context.CityRadarUI.card({...event,price:{amount:1500000,currency:'UZS'}},false)).find(e=>e.textContent==='1.500.000 UZS')!=null,true);
  assert.equal(descendants(s.context.CityRadarUI.card({...event,description},false)).some(e=>e.className==='radar-event-description'),false);
});

function tashkentStart(dayOffset) {
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tashkent", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date());
  const [year, month, day] = today.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + dayOffset, 13, 0, 0)).toISOString();
}
function whenBadge(card) {
  return descendants(card).find((node) => String(node.className).includes("radar-event-when"));
}
function whenLabel(card) {
  const badge = whenBadge(card);
  return badge?.children.find((node) => node.tag === "span" && node.className !== "radar-meta-icon")?.textContent;
}
test("event cards count calendar days in Tashkent and color them by urgency", () => {
  const s = setup();
  const ui = s.context.CityRadarUI;
  const shown = (dayOffset, extra = {}) => {
    const card = ui.card({ ...event, starts_at: tashkentStart(dayOffset), ...extra });
    return { text: whenLabel(card), className: whenBadge(card).className, card };
  };
  assert.deepEqual(
    [0, 1, 2, 3, 5, 21, -1].map((day) => shown(day).text),
    ["Сегодня", "Завтра", "Через 2 дня", "Через 3 дня", "Через 5 дней", "Через 21 день", "Уже прошло"],
  );
  assert.match(shown(0).className, /radar-event-when--today/);
  assert.match(shown(1).className, /radar-event-when--soon/);
  assert.match(shown(2).className, /radar-event-when--soon/);
  assert.match(shown(3).className, /radar-event-when--later/);
  assert.match(shown(-1).className, /radar-event-when--past/);
  assert.equal(shown(2).className.includes("is-overlay"), false);
  const row = descendants(shown(1).card).find((node) => String(node.className).includes("radar-event-meta-top"));
  assert.equal(String(row.children[0].className).includes("radar-event-meta-lead"), true);
  assert.equal(row.children[0].children.some((node) => String(node.className).includes("radar-tag")), true);
  assert.equal(String(row.children.at(-1).className).includes("is-end"), true);
  const covered = shown(4, { photo_url: "/events/1/photo" });
  assert.match(covered.className, /is-overlay/);
  assert.equal(covered.card.children.some((node) => String(node.className).includes("radar-event-when")), true);
  s.context.UyDosh.getLang = () => "en";
  assert.equal(shown(2).text, "In 2 days");
  s.context.UyDosh.getLang = () => "uz";
  assert.equal(shown(5).text, "5 kundan keyin");
  assert.equal(whenBadge(ui.card({ ...event, starts_at: null })), undefined);
});

test("a vague venue still becomes a point inside Uzbekistan", () => {
  const s = setup();
  const ui = s.context.CityRadarUI;
  assert.equal(ui.eventMapQuery({ venue: "Заамин" }), "Заамин");
  assert.equal(ui.eventMapQuery({ venue: "Ташкент, офлайн" }), "Ташкент, офлайн");
  assert.equal(ui.eventMapPoint(null, null), null);
  assert.equal(ui.eventMapPoint(0, 0), null);
  const point = ui.eventMapPoint(41.31, 69.28);
  assert.equal(point.latitude, 41.31);
  assert.equal(point.longitude, 69.28);
  const school = "Школа имени Аль-Хорезми (Ташкент, ул. Махтумкули, 28)";
  assert.equal(ui.eventGeocodeCandidates(school)[0], "Ташкент, ул. Махтумкули, 28");
  assert.equal(ui.eventGeocodeCandidates("Ташкент, офлайн").at(-1), "Ташкент");
  const parking = ui.eventGeocodeCandidates("парковка сзади гостиницы Le Grand Plaza (бывшая Тата), Ташкент");
  assert.equal(parking[0].includes("Le Grand Plaza"), true);
  assert.equal(parking.includes("бывшая Тата"), false);
});

test("a gathering card says how many people are going", () => {
  const s = setup();
  const ui = s.context.CityRadarUI;
  const label = (card) => descendants(card).find((node) => String(node.className).split(/\s+/).includes("radar-event-going"))
    ?.children.find((node) => node.tag === "span" && node.className !== "radar-meta-icon")?.textContent;
  assert.equal(label(ui.card({ ...event, source_kind: "community", capacity: 6, spots_left: 3 }, false)), "Идут 3");
  assert.equal(label(ui.card({ ...event, source_kind: "community", going_count: 1 }, true)), "Идёт 1");
  assert.equal(label(ui.card({ ...event, source_kind: "telegram" }, false)), undefined);
});

test("the organizer can edit the gathering and a guest cannot", async () => {
  const detail = {
    ...event,
    title: "DOTA по сетке",
    description: "Играем в Доту десять на десять дома.",
    starts_at: "2026-12-25T19:00:00+05:00",
    venue: "Учтепа 26",
    private_location: "Квартира 4",
    capacity: 6,
    spots_left: 4,
    price: { amount: 0, currency: "UZS" },
    status: "published",
    revision: 3,
    is_owner: true,
    can_manage: true,
    can_delete: true,
  };
  const guest = setup({ gathering: true });
  await tick();
  guest.calls[0].resolve({ ...detail, is_owner: false, can_manage: false, can_delete: false });
  await tick();
  assert.equal(descendants(guest.el("radar-list")).some((node) => node.textContent === "Редактировать"), false);
  const s = setup({ gathering: true });
  await tick();
  s.calls[0].resolve(detail);
  await tick();
  const edit = descendants(s.el("radar-list")).find((node) => node.textContent === "Редактировать");
  const opening = edit.handlers.click();
  assert.equal(s.calls[1].path, "/1");
  s.calls[1].resolve({ ...detail, title: "DOTA дома" });
  await opening;
  const form = descendants(s.el("radar-list")).find((node) => node.tag === "form");
  const fields = descendants(form).filter((node) => ["input", "textarea", "select"].includes(node.tag));
  assert.equal(fields[0].value, "DOTA дома");
  assert.equal(fields[1].value, detail.description);
  assert.equal(fields[2].value, "sports_and_fitness");
  assert.equal(fields[3].value, "2026-12-25T19:00");
  assert.equal(fields[4].value, "Учтепа 26");
  assert.equal(fields[5].value, "Квартира 4");
  fields[0].value = "DOTA вечером";
  const saving = form.handlers.submit({ preventDefault() {} });
  await tick();
  assert.equal(s.calls[2].options.method, "POST");
  assert.equal(s.calls[2].options.body.title, "DOTA вечером");
  assert.equal(s.calls[2].options.body.expected_revision, 3);
  assert.equal(s.calls[2].options.body.starts_at, "2026-12-25T19:00:00+05:00");
  assert.equal(s.calls[2].options.body.private_location, "Квартира 4");
  assert.equal(s.calls[2].options.body.capacity, 6);
  assert.equal(s.calls[2].options.body.price.amount, 0);
  s.calls[2].resolve({ id: "1", revision: 4 });
  await tick();
  s.calls[3].resolve({ ...detail, title: "DOTA вечером", revision: 4 });
  await saving;
  assert.equal(descendants(s.el("radar-list")).some((node) => node.textContent === "DOTA вечером"), true);
});

test("gathering detail keeps participants and the group chat on the second tab", async () => {
  const s = setup({ gathering: true });
  s.context.UyDosh.t = (key) => (key === "detail.group.openChat" ? "Групповой чат" : key);
  s.context.UyDosh.chatPageUrl = (chatId) => `/telegram/chat.html?id=${chatId}`;
  await tick();
  s.calls[0].resolve({
    ...event,
    title: "DOTA по сетке",
    description: "Играем в Доту дома.",
    starts_at: "2026-12-25T19:00:00+05:00",
    venue: "Учтепа 26",
    status: "published",
    is_owner: true,
    can_manage: true,
    conversation_id: 22,
    requests: [{ user_id: 2, name: "Vano", status: "approved" }],
  });
  await tick();
  const nodes = () => descendants(s.el("radar-list"));
  const panels = () => nodes().filter((node) => String(node.className).split(/\s+/).includes("gathering-tab"));
  assert.equal(panels()[0].hidden, false);
  assert.equal(panels()[1].hidden, true);
  assert.equal(nodes().some((node) => node.textContent === "DOTA по сетке"), true);
  assert.equal(nodes().some((node) => node.textContent === "Vano"), true);
  nodes().find((node) => node.dataset.gatheringTab === "people").handlers.click();
  const after = descendants(s.el("radar-list"));
  const shown = after.filter((node) => String(node.className).split(/\s+/).includes("gathering-tab"));
  assert.equal(shown[0].hidden, true);
  assert.equal(shown[1].hidden, false);
  assert.equal(after.some((node) => node.textContent === "Групповой чат"), true);
  assert.equal(after.find((node) => String(node.className).split(/\s+/).includes("radar-event-chat")).href, "/telegram/chat.html?id=22");
});

test("event attendance puts the count before the faces", () => {
  const context = {
    document: {
      createElement: (tag) => {
        const el = new Element(tag);
        el.style = {};
        return el;
      },
    },
    UyDosh: { getLang: () => "ru" },
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(fs.readFileSync("assets/city-radar-ui.js", "utf8"), context);
  const going = {
    id: "1",
    title: "Ночной квиз",
    category: "board_games_and_social",
    going_count: 3,
    going_preview: [{ avatar_url: "https://example.com/a.jpg" }],
  };
  const rowOf = (card) => descendants(card).find((node) => String(node.className).split(/\s+/).includes("radar-going-faces"));
  for (const detail of [false, true]) {
    const row = rowOf(context.CityRadarUI.card(going, detail, { going: true }));
    assert.deepEqual(row.children.map((node) => node.className), ["radar-going-faces-count", "radar-going-stack"]);
    assert.equal(row.children[0].textContent, "Идут 3");
  }
});
