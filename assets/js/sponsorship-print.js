const data = JSON.parse(document.getElementById("sponsorship-data").textContent);
const params = new URLSearchParams(location.search);
const company = params.get("company");

if (company) {
  const euro = (amount) => `€${amount.toLocaleString("en-US")}`;
  const list = (name) => (params.get(name) || "").split(",").filter(Boolean);
  const extraNames = Object.fromEntries(data.extras.map((extra) => [extra.id, extra.name]));
  const tier = data.tiers.find((item) => item.id === params.get("tier"));
  const extras = tier ? list("extras").filter((id) => extraNames[id]).slice(0, tier.extras ? undefined : 0) : [];
  const lines = [];

  if (tier) {
    lines.push([`${tier.name} package`, tier.price]);
    const free = extras.slice(0, tier.extras);
    if (free.length) lines.push([`Included extras: ${free.map((id) => extraNames[id]).join(", ")}`, null]);
    extras.slice(tier.extras).forEach((id) => lines.push([`Extra: ${extraNames[id]}`, data.extra_price]));
  }
  data.addons.filter((addon) => list("addons").includes(addon.id)).forEach((addon) => lines.push([addon.name, addon.price]));
  if (params.get("community") === "1") lines.push([data.community.name, data.community.price]);

  const total = lines.reduce((sum, [, price]) => sum + (price || 0), 0);
  const proposal = document.querySelector("[data-proposal]");
  proposal.hidden = false;
  document.querySelector("[data-cover-title]").textContent = `Sponsorship proposal for ${company}`;
  document.querySelector("[data-proposal-company]").textContent = company;

  const note = document.querySelector("[data-proposal-note]");
  note.textContent = params.get("note") || "";
  note.hidden = !params.get("note");

  document.querySelector("[data-proposal-lines]").replaceChildren(
    ...lines.map(([label, price]) => {
      const item = document.createElement("li");
      const text = document.createElement("span");
      const amount = document.createElement("span");
      text.textContent = label;
      amount.textContent = price ? euro(price) : "included";
      item.append(text, amount);
      return item;
    }),
  );
  document.querySelector("[data-proposal-total]").textContent = `Total ${euro(total)} excl. VAT`;
  document.querySelector("[data-email-summary]").textContent = [
    ...lines.map(([label, price]) => `- ${label}${price ? ` (${euro(price)})` : ""}`),
    "",
    `Total: ${euro(total)} excl. VAT`,
  ].join("\n");

  const link = document.querySelector("[data-proposal-link]");
  const query = [...params].filter(([key]) => key !== "note").map(([key, value]) => `${key}=${encodeURIComponent(value).replaceAll("%2C", ",")}`);
  link.href = `${link.href}?${query.join("&")}`;
  link.textContent = link.href;
}
