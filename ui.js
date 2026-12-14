(() => {
  "use strict";

  const game = globalThis.Vestochka;
  const byId = id => document.getElementById(id);
  const elements = {
    era: byId("era"),
    title: byId("scene-title"),
    scene: byId("scene"),
    image: byId("scene-image"),
    hotspots: byId("hotspots"),
    workDetail: byId("work-detail"),
    chapter: byId("chapter"),
    role: byId("role"),
    panelLabel: byId("panel-label"),
    panelTitle: byId("panel-title"),
    panelCopy: byId("panel-copy"),
    panelImage: byId("panel-image"),
    actions: byId("panel-actions"),
    close: byId("close"),
    reset: byId("reset"),
  };

  const art = {
    letter: ["house", "Старый дом с горящим фонарём и почтовым ящиком у дорожки"],
    present: ["room-present", "Пыльная столовая с треснувшей рамкой на столе"],
    past: ["room-revised", "Столовая Павла при свете из окна"],
    together: ["room-revised", "Обжитая столовая, целая рамка и две чашки"],
    family: ["room-revised", "Починенная рамка и две чашки на столе"],
    work: ["room-present", "Столовая Павла с графиком смен под чашкой"],
    alone: ["room-present", "Пыльная комната с треснувшей рамкой"],
  };

  const positions = {
    letter: { letter: [50, 79] },
    present: { mailbox: [22, 38], photo: [64, 42], bed: [79, 17] },
    past: { mailbox: [21, 14], sister: [21, 63], photo: [58, 36], work: [71, 79], bed: [79, 14] },
    changed: { mailbox: [21, 28], photo: [64, 35], table: [73, 78] },
    ending: { letter: [50, 79] },
  };

  const phaseItems = [...byId("timeline").children];
  let state = game.start();
  let currentScene;

  function makeButton(text, cssClass) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = cssClass;
    button.textContent = text;
    return button;
  }

  function artFor(model) {
    if (model.scene === "changed") return model.outcome;
    if (model.scene === "ending") return model.outcome === "together" ? "together" : "letter";
    return model.scene;
  }

  function drawScene(model) {
    const key = artFor(model);
    const [imageName, alt] = art[key];
    elements.scene.dataset.art = key;
    elements.scene.dataset.scene = model.scene;
    elements.image.src = `assets/${imageName}.jpeg`;
    elements.image.alt = alt;
    elements.workDetail.hidden = model.scene !== "changed" || !["work", "together"].includes(model.outcome);
    elements.era.textContent = `${model.year} · ${model.era}`;
    elements.title.textContent = model.title;
    elements.chapter.textContent = model.chapter;
    elements.role.textContent = `Вы играете за ${model.role === "Павел" ? "Павла" : "Михаила"}`;

    const phase = model.scene === "ending" ? "changed" : model.scene;
    for (const item of phaseItems) {
      if (item.dataset.phase === phase) {
        item.setAttribute("aria-current", "step");
      } else {
        item.removeAttribute("aria-current");
      }
    }

    elements.hotspots.replaceChildren(...model.hotspots.map(({ id, label }) => {
      const button = makeButton(label, "hotspot");
      const [x, y] = positions[model.scene][id];
      button.dataset.hotspot = id;
      button.style.setProperty("--x", `${x}%`);
      button.style.setProperty("--y", `${y}%`);
      button.setAttribute("aria-controls", "panel");
      return button;
    }));
  }

  function drawPanel(model) {
    const panel = model.panel;
    const letter = state.selected === "letter";
    const lead = panel ? panel.paragraphs : [model.lead];
    elements.panelTitle.textContent = panel ? panel.title : "Осмотритесь";
    elements.panelLabel.textContent = letter ? "Письмо" : panel ? "Находка" : "Комната";
    elements.close.hidden = !panel || letter;
    elements.reset.hidden = model.scene === "letter" || model.scene === "ending";
    elements.panelImage.hidden = state.selected !== "mailbox";
    elements.panelCopy.replaceChildren(...lead.map(text => {
      const paragraph = document.createElement("p");
      paragraph.textContent = text;
      return paragraph;
    }));
    if (!panel) {
      const instruction = document.createElement("p");
      instruction.className = "instruction";
      instruction.textContent = "Нажмите на одну из отметок на сцене.";
      elements.panelCopy.append(instruction);
    }

    const actions = panel?.actions ?? [];
    elements.actions.toggleAttribute("data-choice", actions.length > 1);
    elements.actions.replaceChildren(...actions.map(action => {
      const button = makeButton(action.label, action.primary ? "action primary" : "action");
      button.dataset.action = action.id;
      return button;
    }));

    for (const button of elements.hotspots.children) {
      button.setAttribute("aria-pressed", String(button.dataset.hotspot === state.selected));
    }
  }

  function render() {
    const model = game.view(state);
    if (model.scene !== currentScene) {
      drawScene(model);
      currentScene = model.scene;
    }
    drawPanel(model);
  }

  function choose(action) {
    const next = game.act(state, action);
    if (next === state) return;
    const moved = next.scene !== state.scene;
    state = next;
    render();
    if (moved && state.scene !== "ending") {
      elements.title.focus();
    } else {
      elements.panelTitle.focus();
    }
  }

  function closePanel() {
    if (elements.close.hidden) return;
    const trigger = [...elements.hotspots.children].find(button => button.dataset.hotspot === state.selected);
    state = game.inspect(state, null);
    render();
    trigger?.focus();
  }

  elements.hotspots.addEventListener("click", event => {
    const hotspot = event.target.closest("[data-hotspot]");
    if (!hotspot) return;
    state = game.inspect(state, hotspot.dataset.hotspot);
    render();
    elements.panelTitle.focus();
  });
  elements.actions.addEventListener("click", event => {
    const action = event.target.closest("[data-action]");
    if (action) choose(action.dataset.action);
  });
  elements.reset.addEventListener("click", () => choose("restart"));
  elements.close.addEventListener("click", closePanel);
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") closePanel();
  });

  render();
})();
