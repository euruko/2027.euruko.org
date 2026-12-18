const pool = document.querySelector("[data-picker-options]");
const slotLists = [...document.querySelectorAll("[data-picker-slots]")];

if (pool && slotLists.length) {
  const slots = slotLists.flatMap((list) => [...list.children]);
  let dragged = null;
  let selected = null;

  pool.parentElement.querySelector(".picker__hint").hidden = false;

  const makeItem = (option) => {
    option.draggable = true;
    option.tabIndex = 0;
    option.setAttribute("role", "button");
    option.addEventListener("dragstart", (event) => {
      dragged = option;
      event.dataTransfer.effectAllowed = option.closest("[data-picker-options]") ? "copy" : "move";
      event.dataTransfer.setData("text/plain", option.textContent);
      option.classList.add("is-dragging");
    });
    option.addEventListener("dragend", () => {
      dragged = null;
      option.classList.remove("is-dragging");
      document.querySelectorAll(".is-over").forEach((zone) => zone.classList.remove("is-over"));
    });
    return option;
  };

  const select = (option) => {
    selected?.classList.remove("is-selected");
    selected = selected === option ? null : option;
    selected?.classList.add("is-selected");
  };

  const place = (slot, option) => {
    const list = slot.parentElement;
    const fromSlot = option.closest(".picker__slot");
    const current = slot.firstElementChild;
    if (current === option) return;

    if (fromSlot) {
      if (fromSlot.parentElement !== list) return;
      if (current) fromSlot.append(current);
      slot.append(option);
      return;
    }

    const twin = [...list.querySelectorAll(".picker__option")].find((item) => item.textContent === option.textContent);
    if (twin) {
      const twinSlot = twin.parentElement;
      if (current) twinSlot.append(current);
      slot.append(twin);
      return;
    }

    const copy = option.cloneNode(true);
    copy.classList.remove("is-dragging", "is-selected");
    current?.remove();
    slot.append(makeItem(copy));
  };

  pool.querySelectorAll(".picker__option").forEach(makeItem);

  document.addEventListener("click", (event) => {
    const option = event.target.closest(".picker__option");
    const slot = event.target.closest(".picker__slot");

    if (option && slot) option.remove();
    else if (option) select(option);
    else if (slot && selected) {
      place(slot, selected);
      select(selected);
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    const target = event.target.closest(".picker__option, .picker__slot");
    if (!target) return;
    event.preventDefault();
    target.click();
  });

  slots.forEach((slot) => (slot.tabIndex = 0));

  [...slots, pool].forEach((zone) => {
    zone.addEventListener("dragover", (event) => {
      if (!dragged) return;
      event.preventDefault();
      zone.classList.add("is-over");
    });
    zone.addEventListener("dragleave", () => zone.classList.remove("is-over"));
    zone.addEventListener("drop", (event) => {
      event.preventDefault();
      zone.classList.remove("is-over");
      if (!dragged) return;

      if (zone === pool) {
        if (dragged.closest(".picker__slot")) dragged.remove();
      } else {
        place(zone, dragged);
      }
    });
  });
}
