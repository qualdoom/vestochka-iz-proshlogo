(() => {
  "use strict";

  const byId = id => document.getElementById(id);
  const story = globalThis.VestochkaStory;
  if (!story || !globalThis.VestochkaEngine) {
    byId("app-error").hidden = false;
    return;
  }

  const engine = globalThis.VestochkaEngine.create(story);
  const sound = globalThis.VestochkaSound;
  const saveKey = "vestochka.novel.v1";
  const soundKey = "vestochka.novel.sound";
  const scenes = {
    house: { file: "cover", title: "Дом у переправы" },
    room: { file: "room", title: "Столовая" },
    roomRevised: { file: "room-revised", title: "Столовая" },
    darkroom: { file: "darkroom", title: "Фотолаборатория" },
    pier: { file: "pier", title: "Переправа" },
    radio: { file: "radio", title: "Радиорубка" },
    mailbox: { file: "mailbox", title: "Почтовый ящик" },
    kitay: { file: "kitay", title: "Китай-город" },
    clubDoor: { file: "club-door", title: "У входа в «Клуб Клуб»" },
    club: { file: "club", title: "Клуб Клуб" },
    hse: { file: "hse", title: "ВШЭ · Покровский бульвар" },
    savyolovsky: { file: "savyolovsky", title: "Савёловский вокзал" },
    mipt: { file: "mipt", title: "МФТИ · Лабораторный корпус" },
  };
  const supportedPortraits = new Set(["mikhail", "lera", "pavel", "nina", "grigory", "vika", "raya", "hana", "aoi", "lin", "nika"]);
  const localeNumber = new Intl.NumberFormat("ru");
  const elements = {
    home: byId("home"),
    play: byId("play"),
    stage: byId("stage"),
    scene: byId("scene-layer"),
    image: byId("scene-image"),
    portrait: byId("portrait"),
    weather: byId("weather"),
    era: byId("era"),
    location: byId("location"),
    chapter: byId("chapter-title"),
    tag: byId("dialogue-tag"),
    speaker: byId("speaker"),
    paragraphs: byId("dialogue-copy"),
    telemetry: byId("telemetry"),
    telemetryTitle: byId("telemetry-title"),
    telemetryMetrics: byId("telemetry-metrics"),
    telemetryNotes: byId("telemetry-notes"),
    artifact: byId("scene-artifact"),
    artifactImage: byId("artifact-image"),
    artifactLabel: byId("artifact-label"),
    choices: byId("choice-list"),
    endingActions: byId("ending-actions"),
    continue: byId("continue-button"),
    start: byId("start-button"),
    note: byId("continue-note"),
    journal: byId("journal-button"),
    galleryCount: byId("gallery-count"),
    sound: byId("sound-button"),
    soundStatus: byId("sound-status"),
    overlay: byId("overlay"),
    overlayTitle: byId("overlay-title"),
    overlayBody: byId("overlay-body"),
    live: byId("live"),
  };

  function readStorage(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  function store(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {
      // The game remains playable when the browser blocks storage.
    }
  }

  function readSave() {
    try {
      return engine.restore(JSON.parse(readStorage(saveKey)));
    } catch {
      return null;
    }
  }

  let state = readSave();
  let model = engine.view(state ?? engine.start());
  let soundEnabled = readStorage(soundKey) === "on";
  let savedScene = "";
  let savedEra = "";
  let savedPortrait = "";
  let returnTo = null;

  function element(tag, label, cssClass) {
    const node = document.createElement(tag);
    if (label) node.textContent = label;
    if (cssClass) node.className = cssClass;
    return node;
  }

  function button(label, cssClass, onClick) {
    const control = element("button", label, cssClass);
    control.type = "button";
    control.addEventListener("click", onClick);
    return control;
  }

  function restartAnimation(node, cssClass) {
    node.classList.remove(cssClass);
    void node.offsetWidth;
    node.classList.add(cssClass);
  }

  function syncSound() {
    elements.sound.setAttribute("aria-pressed", String(soundEnabled));
    elements.soundStatus.textContent = soundEnabled ? "вкл." : "выкл.";
    sound?.setEnabled(soundEnabled);
  }

  function chapterTitle(model) {
    if (model.arc) return model.arc;
    if (String(model.era) === "2026") return "Кассета из другого лета";
    return story.chapters?.[model.chapter]?.title ?? `Глава ${localeNumber.format(model.chapter)}`;
  }

  function syncMenu() {
    elements.galleryCount.textContent = `${model.unlockedEndings.length}/${model.endings.length}`;
    elements.continue.hidden = !state;
    elements.note.hidden = !state;
    elements.start.className = state ? "secondary" : "primary";
    elements.start.firstChild.textContent = state ? "Новая история " : "Начать историю ";
    if (state) {
      elements.note.textContent = model.ending
        ? `Открыт финал «${model.ending.title}»`
        : `Сохранено · ${chapterTitle(model)}`;
    }
  }

  function save() {
    store(saveKey, JSON.stringify(state));
  }

  function atmosphere(model) {
    if (["rain", "signal", "embers", "flash", "club", "train"].includes(model.mood)) return model.mood;
    if (model.effect === "signal") return "signal";
    if (model.effect === "mail") return "parcel";
    if (model.effect === "develop") return "flash";
    if (model.effect === "train") return "train";
    if (model.scene === "clubDoor") return "rain";
    if (model.scene === "club") return "club";
    if (["pier", "house", "mailbox", "kitay"].includes(model.scene)) return "embers";
    return "";
  }

  function drawStage(model) {
    const repaired = model.nodeId === "returnTrace" && model.flags.includes("ninaListen");
    const sceneKey = repaired ? "roomRevised" : model.scene;
    const scene = scenes[sceneKey] ?? scenes.house;
    const era = String(model.era);
    const changed = sceneKey !== savedScene;
    const shifted = era !== savedEra && savedEra !== "";
    if (changed) {
      elements.image.src = `novel/art/${scene.file}.webp`;
      elements.scene.dataset.scene = sceneKey;
      elements.stage.dataset.scene = sceneKey;
    }
    if (changed || shifted) {
      elements.scene.classList.remove("memory-shift", "is-entering");
      restartAnimation(elements.scene, shifted ? "memory-shift" : "is-entering");
    }

    const portrait = model.portrait ?? model.speaker;
    const hasPortrait = supportedPortraits.has(portrait);
    elements.portrait.hidden = !hasPortrait;
    if (hasPortrait && (savedPortrait !== portrait || changed || shifted)) {
      elements.portrait.dataset.character = portrait;
      elements.portrait.src = `novel/art/${portrait}.webp`;
      restartAnimation(elements.portrait, "is-entering");
    }
    elements.portrait.dataset.expression = model.expression ?? "";
    savedPortrait = hasPortrait ? portrait : "";
    savedScene = sceneKey;
    savedEra = era;

    elements.stage.dataset.effect = model.effect ?? "";
    elements.weather.dataset.mood = atmosphere(model);
    if (["flash", "parcel", "train"].includes(elements.weather.dataset.mood)) {
      restartAnimation(elements.weather, "is-active");
    }
    elements.location.textContent = model.location ?? story.scenes?.[model.scene]?.title ?? scene.title;
    const city = model.scene === "mipt" ? "Долгопрудный" : "Москва";
    elements.era.textContent = era === "2026" ? `${city} · 2026` : `Июль ${era}-го`;
    elements.chapter.textContent = chapterTitle(model);
  }

  function choiceButton(choice, index) {
    const node = element("button", "", "choice");
    node.type = "button";
    node.dataset.choice = choice.id;
    const key = element("span", localeNumber.format(index + 1), "key");
    key.setAttribute("aria-hidden", "true");
    const label = element("span", choice.label);
    if (choice.hint) label.append(element("span", choice.hint, "hint"));
    const arrow = element("span", "→", "arrow");
    arrow.setAttribute("aria-hidden", "true");
    node.append(key, label, arrow);
    return node;
  }

  function drawEnding(ending) {
    elements.endingActions.hidden = !ending;
    elements.endingActions.replaceChildren();
    if (!ending) return;

    if (ending.link) {
      const link = element("a", ending.link.label, "primary");
      link.id = "rick-link";
      link.href = ending.link.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      elements.endingActions.append(link);
    }
    elements.endingActions.append(
      button("К списку финалов", "secondary", showGallery),
      button("Начать заново", "secondary", newGame),
    );
  }

  function drawClues(model) {
    const telemetry = model.telemetry;
    elements.telemetry.hidden = !telemetry;
    if (telemetry) {
      elements.telemetryTitle.textContent = telemetry.title;
      elements.telemetryMetrics.replaceChildren(...telemetry.metrics.map(({ label, value }) => {
        const metric = element("div");
        metric.append(element("dt", label), element("dd", value));
        return metric;
      }));
      elements.telemetryNotes.hidden = !telemetry.notes;
      elements.telemetryNotes.textContent = telemetry.notes ?? "";
    }

    elements.artifact.hidden = model.artifact !== "frog";
    if (!elements.artifact.hidden) {
      elements.artifactImage.src = "novel/art/frog.webp";
      elements.artifactImage.alt = "Лягушка в смокинге с секундомером";
      elements.artifactLabel.textContent = model.artifactLabel ?? "А ты сегодня квакал?";
    }
  }

  function drawDialogue(model, firstEnding) {
    const character = story.characters?.[model.speaker];
    const ending = model.ending;
    elements.tag.textContent = ending
      ? (ending.secret ? "Секретный финал" : "Финал")
      : (character?.role ?? "История");
    elements.speaker.textContent = ending?.title ?? character?.name ?? model.speaker ?? "Весточка из прошлого";
    elements.paragraphs.replaceChildren(...model.text.map(text => element("p", text)));
    restartAnimation(elements.paragraphs, "is-entering");
    drawClues(model);
    elements.choices.replaceChildren(...model.choices.map(choiceButton));
    drawEnding(ending);
    if (firstEnding) elements.live.textContent = `Открыт финал «${ending.title}».`;
  }

  function renderPlay({ firstEnding = false } = {}) {
    model = engine.view(state);
    elements.home.hidden = true;
    elements.play.hidden = false;
    elements.journal.hidden = false;
    elements.play.dataset.node = model.nodeId;
    if (model.ending) {
      elements.play.dataset.ending = model.ending.id;
    } else {
      delete elements.play.dataset.ending;
    }
    drawStage(model);
    drawDialogue(model, firstEnding);
    syncMenu();
    sound?.scene(model.scene, model.effect);
  }

  function showHome() {
    elements.home.hidden = false;
    elements.play.hidden = true;
    elements.journal.hidden = true;
    savedScene = "";
    savedEra = "";
    savedPortrait = "";
    syncMenu();
    sound?.scene("house");
    byId("home-title").focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  function enterStory() {
    syncSound();
    renderPlay();
    elements.location.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  function newGame() {
    state = engine.start(state?.unlockedEndings ?? []);
    save();
    if (elements.overlay.open) elements.overlay.close();
    savedScene = "";
    savedEra = "";
    savedPortrait = "";
    enterStory();
  }

  function choose(id) {
    const previousScene = model.scene;
    const next = engine.choose(state, id);
    if (next === state) return;
    const firstEnding = next.unlockedEndings.length > state.unlockedEndings.length;
    state = next;
    save();
    renderPlay({ firstEnding });
    if (model.scene !== previousScene && !firstEnding) {
      elements.location.focus({ preventScroll: true });
      elements.stage.scrollIntoView({ block: "nearest" });
    } else {
      elements.speaker.focus({ preventScroll: true });
      elements.speaker.scrollIntoView({ block: "nearest" });
    }
  }

  function overlay(title, ...content) {
    returnTo = document.activeElement;
    elements.overlayTitle.textContent = title;
    elements.overlayBody.replaceChildren(...content);
    if (!elements.overlay.open) elements.overlay.showModal();
  }

  function listItem(title, detail, mark, status) {
    const row = element("li", "", "overlay-item");
    row.dataset.status = status;
    const symbol = element("span", mark, "mark");
    symbol.setAttribute("aria-hidden", "true");
    const copy = element("div");
    copy.append(element("h3", title));
    if (detail) copy.append(element("p", detail));
    row.append(symbol, copy);
    return row;
  }

  function showGallery() {
    const list = element("ul", "", "overlay-list");
    for (const ending of model.endings) {
      const title = ending.unlocked ? ending.title : ending.secret ? "Секретный финал" : "Закрытый финал";
      const detail = ending.unlocked ? ending.description : "";
      list.append(listItem(title, detail, ending.unlocked ? "✓" : "◇", ending.unlocked ? "complete" : "locked"));
    }
    overlay(`Финалы · ${model.unlockedEndings.length} из ${model.endings.length}`, list);
  }

  function showJournal() {
    if (!state) return;
    const quests = element("ul", "", "overlay-list");
    const statuses = { available: "Доступно", active: "В работе", complete: "Выполнено", failed: "Пропущено" };
    for (const quest of model.quests) {
      if (quest.status === "available" && (quest.secret || quest.chapter > model.chapter)) continue;
      const detail = [statuses[quest.status], quest.description].filter(Boolean).join(" · ");
      quests.append(listItem(quest.title, detail, quest.status === "complete" ? "✓" : "◇", quest.status));
    }

    const seen = new Set([model.speaker]);
    for (const entry of state.history) seen.add(story.nodes[entry.nodeId].speaker);
    const characters = element("ul", "", "overlay-list");
    for (const id of seen) {
      const person = story.characters?.[id];
      if (!person) continue;
      const detail = [person.role, person.description].filter(Boolean).join(". ");
      characters.append(listItem(person.name, detail, "◇", "seen"));
    }
    overlay("Дневник", quests, element("h3", "Знакомые"), characters);
  }

  byId("menu-button").addEventListener("click", showHome);
  elements.start.addEventListener("click", () => {
    if (state && !model.ending && state.history.length) {
      const copy = element("p", "Текущее прохождение начнётся заново. Уже открытые финалы сохранятся.");
      overlay("Начать новую историю?", copy, button("Начать заново", "primary", newGame));
      return;
    }
    newGame();
  });
  elements.continue.addEventListener("click", enterStory);
  elements.journal.addEventListener("click", showJournal);
  byId("gallery-button").addEventListener("click", showGallery);
  elements.sound.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    store(soundKey, soundEnabled ? "on" : "off");
    syncSound();
    sound?.scene(elements.play.hidden ? "house" : model.scene);
  });
  byId("overlay-close").addEventListener("click", () => elements.overlay.close());
  elements.overlay.addEventListener("click", event => {
    if (event.target === elements.overlay) elements.overlay.close();
  });
  elements.overlay.addEventListener("close", () => {
    if (returnTo?.getClientRects().length) returnTo.focus();
    returnTo = null;
  });
  elements.choices.addEventListener("click", event => {
    const control = event.target.closest("[data-choice]");
    if (control) choose(control.dataset.choice);
  });
  document.addEventListener("keydown", event => {
    if (!state || elements.play.hidden || elements.overlay.open || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
    const index = Number(event.key) - 1;
    const single = model.choices.length === 1;
    const focusOnControl = document.activeElement?.matches("button, a, input, textarea");
    const next = event.key === "Enter" || event.key === " ";
    const choice = next && single && !focusOnControl ? model.choices[0] : model.choices[index];
    if (choice) {
      event.preventDefault();
      choose(choice.id);
    }
  });

  elements.sound.setAttribute("aria-pressed", String(soundEnabled));
  elements.soundStatus.textContent = soundEnabled ? "вкл." : "выкл.";
  syncMenu();
})();
