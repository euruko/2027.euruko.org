const data = JSON.parse(document.getElementById("sponsorship-data").textContent);
const tiers = Object.fromEntries(data.tiers.map((tier) => [tier.id, tier]));
const addons = Object.fromEntries(data.addons.map((addon) => [addon.id, addon]));
const extraNames = Object.fromEntries(data.extras.map((extra) => [extra.id, extra.name]));
const state = { tier: null, extras: [], addons: new Set(), community: false };
const pool = document.querySelector("[data-pool]");
let dragged = null;

const euro = (amount) => `€${amount.toLocaleString("en-US")}`;
const available = (item) => item.max - item.taken > 0;
const included = () => (state.tier ? tiers[state.tier].extras : 0);
const takesExtras = () => included() > 0;

document.querySelectorAll("[data-js-only]").forEach((element) => (element.hidden = false));

const chooseTier = (id, { toggle = true } = {}) => {
  if (!available(tiers[id])) return;
  state.tier = toggle && state.tier === id ? null : id;
  if (!takesExtras()) state.extras = [];
};

const placeExtra = (name, index) => {
  const from = state.extras.indexOf(name);
  const current = state.extras[index];
  if (from === index) return;

  const extras = [...state.extras];
  if (current !== undefined) {
    if (from >= 0) extras[from] = current;
    extras[index] = name;
    state.extras = extras;
  } else {
    state.extras = [...extras.filter((extra) => extra !== name), name];
  }
};

const appendExtra = (name) => {
  state.extras = [...state.extras.filter((extra) => extra !== name), name];
};

const removeExtra = (name) => {
  state.extras = state.extras.filter((extra) => extra !== name);
};

const toggleAddon = (id) => {
  if (!available(addons[id])) return;
  if (state.addons.has(id)) state.addons.delete(id);
  else state.addons.add(id);
};

const toggleCommunity = () => {
  state.community = !state.community;
};

const option = (id) => {
  const item = document.createElement("li");
  item.className = "picker__option";
  item.dataset.extra = id;
  item.textContent = extraNames[id];
  return item;
};

const renderExtrasCell = (cell) => {
  const id = cell.dataset.extrasCell;
  const chosen = state.tier === id;
  const list = document.createElement("ul");
  list.className = "picker__slots";

  for (let index = 0; index < tiers[id].extras; index++) {
    const slot = document.createElement("li");
    slot.className = "picker__slot";
    slot.dataset.tier = id;
    slot.dataset.slot = index;
    if (chosen && state.extras[index]) slot.append(option(state.extras[index]));
    list.append(slot);
  }

  if (chosen) {
    state.extras.slice(tiers[id].extras).forEach((name) => {
      const slot = document.createElement("li");
      slot.className = "picker__slot is-paid";
      slot.append(option(name));
      slot.dataset.price = `+${euro(data.extra_price)}`;
      list.append(slot);
    });

    const more = document.createElement("li");
    more.className = "picker__more";
    more.dataset.more = id;
    more.textContent = `More extras: ${euro(data.extra_price)} each`;
    list.append(more);
  }

  cell.replaceChildren(list);
};

const lines = () => {
  const result = [];
  if (state.tier) {
    const tier = tiers[state.tier];
    result.push([`${tier.name} package`, tier.price]);
    const free = state.extras.slice(0, tier.extras);
    if (free.length) result.push([`Included extras: ${free.map((id) => extraNames[id]).join(", ")}`, null]);
    state.extras.slice(tier.extras).forEach((id) => result.push([`Extra: ${extraNames[id]}`, data.extra_price]));
  }
  data.addons.filter((addon) => state.addons.has(addon.id)).forEach((addon) => result.push([addon.name, addon.price]));
  if (state.community) result.push([data.community.name, data.community.price]);
  return result;
};

const form = document.querySelector("[data-summary-form]");
const status = document.querySelector("[data-summary-status]");
let sentChoice = null;
let choice = "";

const choiceText = (summary, total) =>
  [
    ...summary.map(([label, price]) => `- ${label}${price ? ` (${euro(price)})` : ""}`),
    "",
    `Total: ${euro(total)} excl. VAT`,
  ].join("\n");

const renderSummary = () => {
  const summary = lines();
  const total = summary.reduce((sum, [, price]) => sum + (price || 0), 0);
  const empty = summary.length === 0;
  const missing = Math.max(0, included() - state.extras.length);

  document.querySelector("[data-summary-empty]").hidden = !empty;
  document.querySelector("[data-summary-lines]").replaceChildren(
    ...summary.map(([label, price]) => {
      const item = document.createElement("li");
      const text = document.createElement("span");
      text.textContent = label;
      const amount = document.createElement("span");
      amount.textContent = price ? euro(price) : "included";
      item.append(text, amount);
      return item;
    }),
  );

  const todo = document.querySelector("[data-summary-todo]");
  todo.hidden = missing === 0;
  todo.textContent = `You can still pick ${missing} included ${missing === 1 ? "extra" : "extras"}.`;

  const totalLine = document.querySelector("[data-summary-total]");
  totalLine.hidden = empty;
  totalLine.textContent = `Total ${euro(total)} excl. VAT`;

  choice = empty ? "" : choiceText(summary, total);
  const sent = choice === sentChoice;
  form.hidden = sent;
  form.querySelector("button").textContent = empty ? "Send us your message \u2192" : "Send us this package \u2192";
  document.querySelector("[data-summary-note]").hidden = sent;
  if (!sent) status.hidden = true;
};

const render = () => {
  document.querySelectorAll("[data-col]").forEach((col) => {
    col.classList.toggle("is-chosen", col.dataset.col === state.tier);
  });

  document.querySelectorAll("[data-choose-tier]").forEach((button) => {
    const tier = tiers[button.dataset.chooseTier];
    if (!available(tier)) return;
    const chosen = state.tier === tier.id;
    button.setAttribute("aria-pressed", chosen);
    button.textContent = chosen ? `${tier.name} chosen` : `Choose ${tier.name}`;
  });

  document.querySelectorAll("[data-extras-cell]").forEach(renderExtrasCell);

  pool.classList.toggle("is-inactive", !takesExtras());
  pool.querySelectorAll(".picker__option").forEach((item) => {
    item.classList.toggle("is-chosen", state.extras.includes(item.dataset.extra));
  });

  document.querySelectorAll("[data-addon]").forEach((button) => {
    if (!available(addons[button.dataset.addon])) return;
    const chosen = state.addons.has(button.dataset.addon);
    button.setAttribute("aria-pressed", chosen);
    button.textContent = chosen ? "Added" : "Add";
    button.closest("[data-card]").classList.toggle("is-chosen", chosen);
  });

  const community = document.querySelector("[data-community]");
  community.setAttribute("aria-pressed", state.community);
  community.textContent = state.community ? "Chosen" : "Choose";
  community.closest("[data-card]").classList.toggle("is-chosen", state.community);

  document.querySelectorAll(".picker__option").forEach((item) => {
    item.draggable = true;
    item.tabIndex = 0;
    item.setAttribute("role", "button");
  });

  renderSummary();
};

const warnNoTier = () => {
  const warning = pool.querySelector("[data-pool-warning]");
  warning.hidden = false;
  clearTimeout(warnNoTier.timer);
  warnNoTier.timer = setTimeout(() => (warning.hidden = true), 2500);
};

document.addEventListener("click", (event) => {
  const target = event.target;
  const extra = target.closest(".picker__option");

  if (target.closest("[data-choose-tier]")) chooseTier(target.closest("[data-choose-tier]").dataset.chooseTier);
  else if (target.closest("[data-addon]")) toggleAddon(target.closest("[data-addon]").dataset.addon);
  else if (target.closest("[data-community]")) toggleCommunity();
  else if (extra && extra.closest("[data-extras-cell]")) removeExtra(extra.dataset.extra);
  else if (extra && !takesExtras()) return warnNoTier();
  else if (extra && state.extras.includes(extra.dataset.extra)) removeExtra(extra.dataset.extra);
  else if (extra) appendExtra(extra.dataset.extra);
  else return;

  render();
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Enter" && event.key !== " ") return;
  const extra = event.target.closest(".picker__option");
  if (!extra) return;
  event.preventDefault();
  extra.click();
});

document.addEventListener("dragstart", (event) => {
  const extra = event.target.closest?.(".picker__option");
  if (!extra) return;
  dragged = extra.dataset.extra;
  event.dataTransfer.effectAllowed = "move";
  event.dataTransfer.setData("text/plain", dragged);
  extra.classList.add("is-dragging");
});

const clearDrag = () => {
  dragged = null;
  document.querySelectorAll(".is-dragging, .is-over").forEach((element) => {
    element.classList.remove("is-dragging", "is-over");
  });
};

document.addEventListener("dragend", clearDrag);

const dropZone = (target) => target.closest?.("[data-slot], [data-more], [data-pool]");

document.addEventListener("dragover", (event) => {
  const zone = dropZone(event.target);
  if (!dragged || !zone) return;
  event.preventDefault();
  document.querySelectorAll(".is-over").forEach((element) => element !== zone && element.classList.remove("is-over"));
  zone.classList.add("is-over");
});

document.addEventListener("drop", (event) => {
  const zone = dropZone(event.target);
  const name = dragged;
  clearDrag();
  if (!name || !zone) return;
  event.preventDefault();

  if (zone.matches("[data-pool]")) {
    removeExtra(name);
  } else {
    const id = zone.dataset.tier || zone.dataset.more;
    if (state.tier !== id) chooseTier(id, { toggle: false });
    if (state.tier !== id) return render();
    if (zone.matches("[data-slot]")) placeExtra(name, Number(zone.dataset.slot));
    else appendExtra(name);
  }

  render();
});

const check = form.querySelector("[data-turnstile]");
let widget = null;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const turnstileReady = async () => {
  for (let attempt = 0; attempt < 40 && !window.turnstile; attempt++) await wait(250);
  return window.turnstile;
};

// Tokens work once and a widget rendered while hidden may never answer, so every send gets a new widget.
const freshToken = async () => {
  const turnstile = await turnstileReady();
  if (!turnstile) return null;
  if (widget !== null) turnstile.remove(widget);

  return new Promise((resolve) => {
    const done = (token) => {
      clearTimeout(timer);
      resolve(token || null);
    };
    const timer = setTimeout(() => done(null), 60000);
    widget = turnstile.render(check, {
      sitekey: check.dataset.sitekey,
      theme: "light",
      appearance: "interaction-only",
      callback: done,
      "error-callback": () => done(null),
      "timeout-callback": () => done(null),
    });
  });
};

const post = async () => {
  const token = await freshToken();
  if (!token) return "verification";

  const body = new FormData(form);
  body.set("cf-turnstile-response", token);
  body.set("choice", choice);

  try {
    const response = await fetch(form.action, { method: "POST", body });
    const result = await response.json();
    return result.sent ? null : result.error || "delivery";
  } catch {
    return "delivery";
  }
};

const failures = {
  invalid: "Please check the company name and the email address.",
  verification: `We could not check that you are not a robot. Please try again or write to ${data.email}.`,
  delivery: `Sorry, we could not send it. Please try again or write to ${data.email}.`,
};

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!choice && !form.comments.value.trim()) {
    status.hidden = false;
    status.textContent = "Choose a package or an option above, or write us a comment.";
    return;
  }

  const button = form.querySelector("button");
  const label = button.textContent;
  button.disabled = true;
  button.textContent = "Sending…";
  status.hidden = true;

  let error = await post();
  if (error === "verification") error = await post();

  button.disabled = false;
  button.textContent = label;
  status.hidden = false;
  if (error) {
    status.textContent = failures[error];
  } else {
    sentChoice = choice;
    form.comments.value = "";
    status.textContent = "Thanks! We received your request and will get back to you soon.";
    render();
  }
});

const params = new URLSearchParams(location.search);
const listParam = (name) => (params.get(name) || "").split(",").filter(Boolean);
if (tiers[params.get("tier")]) chooseTier(params.get("tier"));
listParam("extras").filter((id) => extraNames[id] && takesExtras()).forEach(appendExtra);
listParam("addons").filter((id) => addons[id]).forEach(toggleAddon);
if (params.get("community") === "1") toggleCommunity();
if (params.get("company")) form.company.value = params.get("company");
if (params.get("email")) form.email.value = params.get("email");

render();
if (params.get("tier") || params.get("addons") || params.get("community")) {
  document.querySelector("[data-summary]").scrollIntoView();
}
