(() => {
  "use strict";

  const locations = {
    letter: "Письмо",
    photo: "Семейная фотография",
    mailbox: "Почтовый ящик",
    bed: "Спальня",
    sister: "Нина у двери",
    work: "Письмо из мастерской",
    table: "Стол",
  };

  const scenes = {
    letter: {
      era: "Настоящее",
      year: 1986,
      role: "Михаил",
      title: "Письмо от Нины",
      lead: "Конверт ждал вас под дверью. Обратный адрес вы узнали сразу.",
      locations: ["letter"],
    },
    present: {
      era: "Настоящее",
      year: 1986,
      role: "Михаил",
      title: "Дом дяди Павла",
      lead: "Замок заржавел. В доме остались вещи Павла. Вы начинаете со столовой.",
      locations: ["photo", "mailbox", "bed"],
    },
    past: {
      era: "Прошлое",
      year: 1974,
      role: "Павел",
      title: "Накануне отъезда",
      lead: "Печка ещё тёплая. Нина поправляет ремень чемодана. К утру она уедет.",
      locations: ["photo", "mailbox", "sister", "work", "bed"],
    },
    changed: {
      era: "Настоящее",
      year: 1986,
      role: "Михаил",
      title: "Дом после сна",
      lead: "Вы просыпаетесь в той же спальне. В столовой можно проверить, что оставила после себя та ночь.",
      locations: ["table", "photo", "mailbox"],
    },
    ending: {
      era: "Настоящее",
      year: 1986,
      role: "Михаил",
      title: "Последнее письмо",
      lead: "Снова знакомая прихожая. Вы поднимаете с пола у двери конверт и вскрываете его.",
      locations: ["letter"],
    },
  };

  function start() {
    return {
      scene: "letter",
      selected: "letter",
      mail: "unseen",
      visit: "pending",
      shift: "pending",
    };
  }

  function view(state) {
    const scene = scenes[state.scene];
    return {
      scene: state.scene,
      chapter: "Семейная фотография",
      era: scene.era,
      year: scene.year,
      role: scene.role,
      title: scene.title,
      lead: scene.lead,
      hotspots: scene.locations.map(id => ({ id, label: locations[id] })),
      panel: panelFor(state),
      outcome: state.scene === "changed" || state.scene === "ending" ? outcomeFor(state) : null,
    };
  }

  function inspect(state, id) {
    if (id !== null && !scenes[state.scene].locations.includes(id)) {
      return state;
    }

    return { ...state, selected: id };
  }

  const transitions = {
    "enter-house": { scene: "present", selected: null },
    "take-photo": { mail: "held" },
    "post-photo": { mail: "sent" },
    "sleep": { scene: "past", selected: null },
    "receive-photo": { mail: "received" },
    "talk": { visit: "tea" },
    "share-address": { visit: "address" },
    "let-go": { visit: "silence" },
    "keep-one-shift": { shift: "one" },
    "accept-extra-shift": { shift: "double" },
    "wake": { scene: "changed", selected: "table" },
    "read-ending": { scene: "ending", selected: "letter" },
  };

  function act(state, id) {
    if (id === "restart") {
      return start();
    }

    const panel = panelFor(state);
    if (!panel?.actions.some(action => action.id === id)) {
      return state;
    }

    return { ...state, ...transitions[id] };
  }

  function choice(id, label, primary = true) {
    return { id, label, primary };
  }

  function reading(title, paragraphs, actions = []) {
    return { title, paragraphs, actions };
  }

  const initialPhoto = reading("Треснувшая рамка", [
    "На снимке Павел и Нина сидят на крыльце. Рамка треснула, вокруг неё на столе остался прямоугольник без пыли.",
    "Из-под картона видна приписка Нины. Похоже, это адрес.",
  ], [choice("take-photo", "Вынуть фотографию из рамки")]);

  const photographTaken = reading("Адрес на обороте", [
    "«Паша, я буду на Садовой, 14. Напиши, как управишься. Нина».",
    "Вы кладёте снимок в карман куртки. Рамка остаётся на столе.",
  ]);

  const presentPanels = {
    photo(state) {
      if (state.mail === "held") return photographTaken;
      if (state.mail === "sent") {
        return reading("Пустая рамка", [
          "Снимок с адресом уже лежит в почтовом ящике. На столе осталась треснувшая рамка.",
        ]);
      }
      return initialPhoto;
    },

    mailbox(state) {
      if (state.mail === "held") {
        return reading("Щель в крышке", [
          "В старом ящике нашёлся конверт с гашением за 1974 год. Снимок как раз в него помещается.",
        ], [choice("post-photo", "Опустить снимок в ящик")]);
      }
      if (state.mail === "sent") {
        return reading("Снимок отправлен", [
          "Конверт упал на дно. Когда вы приподнимаете крышку, ящик уже пуст.",
        ]);
      }
      return reading("Почтовый ящик", [
        "Под крышкой пустой конверт со старым гашением. На штемпеле 1974 год, бумага белая и сухая.",
      ]);
    },

    bed(state) {
      const lastLook = {
        unseen: "Пока не стемнело, вы можете ещё осмотреть дом.",
        held: "Снимок останется в куртке, если сейчас лечь спать.",
        sent: "Вы вешаете куртку на спинку стула. Снаружи один раз хлопает крышка почтового ящика.",
      };
      return reading("Первая ночь", [
        "На кровати сохранилось тяжёлое лоскутное одеяло. Вы ложитесь в одежде.",
        lastLook[state.mail],
      ], [choice("sleep", "Заснуть")]);
    },
  };

  const visits = {
    address: "Нина ставит чемодан на пол. «Буду ждать письма. И чаю налей, раз уж кипит».",
    tea: "Нина выпивает полчашки стоя. «Я сама черкну, как устроюсь. Мне пора».",
    silence: "Нина берёт чемодан. Уже с крыльца говорит: «Запри за мной, Паш».",
  };

  const pastPanels = {
    photo() {
      return reading("Фотография у окна", [
        "На снимке вы и Нина сидите на крыльце. Стекло цело. На обороте Нина пока подписала только год.",
      ]);
    },

    mailbox(state) {
      if (state.mail === "sent") {
        return reading("Конверт в ящике", [
          "У конверта пожелтели сгибы. В прорези виден уголок фотографии.",
        ], [choice("receive-photo", "Достать снимок")]);
      }
      if (state.mail === "received") {
        return reading("Фотография из будущего", [
          "Из конверта вынимаете тот же снимок, что стоит у окна. На этом Нина подписала, куда ей писать.",
          "«Паша, я буду на Садовой, 14. Напиши, как управишься. Нина».",
        ]);
      }
      return reading("Пустой ящик", ["На дне почтового ящика лежит только сухой лист."]);
    },

    sister(state) {
      if (state.visit !== "pending") {
        return reading("Разговор у двери", [visits[state.visit]]);
      }

      const paragraphs = [
        "«Ты опять будешь на второй смене, пока я соберусь? Паш, автобус в семь». Нина держит руку на дверной ручке.",
      ];
      if (state.mail === "sent") {
        paragraphs.push("Из ящика на крыльце торчит уголок конверта.");
      }
      const stay = state.mail === "received"
        ? choice("share-address", "Показать адрес и попросить остаться")
        : choice("talk", "Попросить остаться на чай");
      return reading("Нина у двери", paragraphs, [stay, choice("let-go", "Дать Нине уйти", false)]);
    },

    work(state) {
      if (state.shift === "one") {
        return reading("Ответ в мастерскую", [
          "«Григорий, я свою смену отработаю. Вторую распределите по очереди». Письмо ждёт у двери, чтобы вы отнесли его утром.",
        ]);
      }
      if (state.shift === "double") {
        return reading("Вторая смена", [
          "Вы ставите отметку напротив своей фамилии. Весь месяц придётся приходить домой после десяти.",
        ]);
      }
      return reading("График на месяц", [
        "«Павел, выручишь? До конца месяца нужна вторая смена. Скажи до утра. Григорий».",
        "За вторую смену доплатят. Вечером дома останется время разве что погреть ужин.",
      ], [
        choice("keep-one-shift", "Оставить одну смену"),
        choice("accept-extra-shift", "Взять вторую смену", false),
      ]);
    },

    bed(state) {
      const unresolved = state.visit === "pending" || state.shift === "pending";
      const paragraph = unresolved
        ? "Утром Нина сядет в автобус, а в мастерской составят график. До сна ещё можно вернуться к этим делам."
        : "В доме тихо. За окном уходит последний автобус. Вы натягиваете одеяло и закрываете глаза.";
      return reading("Конец вечера", [paragraph], [choice("wake", "Заснуть и вернуться")]);
    },
  };

  function outcomeFor(state) {
    if (state.visit === "address" && state.shift === "one") return "together";
    if (state.visit === "address" || state.visit === "tea") return "family";
    if (state.shift === "one") return "work";
    return "alone";
  }

  const tables = {
    together: [
      "На столе две чашки. Под сахарницей записка: «Паша, к шести успею, если пустят автобус. Нина».",
      "Под запиской календарь. Воскресенья обведены карандашом, на полях пометка «дома».",
    ],
    family: [
      "Рамку склеили. Рядом с ней на дереве остался круг от второй чашки. Кто-то подолгу сидел у окна.",
    ],
    work: [
      "Под единственной чашкой лежит график с одной сменой. Рядом тетрадь: после работы Павел чинил соседям часы.",
    ],
    alone: [
      "Одна чашка прилипла к столу. Под ней график вторых смен, сложенный вчетверо. Рядом всё та же треснувшая рамка.",
    ],
  };

  const changedPanels = {
    table(state) {
      const outcome = outcomeFor(state);
      const paragraphs = [...tables[outcome]];
      if (outcome === "family" && state.visit === "address") {
        paragraphs.push("У окна нашлись ответы Нины. Часть писем Павел откладывал прямо на график вторых смен.");
      }
      if (outcome === "family" && state.shift === "one") {
        paragraphs.push("Под графиком с одной сменой лежит тетрадь: после работы Павел чинил соседям часы.");
      }
      return reading("Стол у окна", paragraphs, [choice("read-ending", "Открыть последнее письмо")]);
    },

    photo(state) {
      if (state.visit === "address" || state.visit === "tea") {
        return reading("Починенная рамка", [
          state.shift === "one" && state.visit === "address"
            ? "Стекло в рамке заменили. За старым снимком нашёлся ещё один: на том же крыльце сидят Павел, Нина и вы, лет на десять младше."
            : "По краю рамки видна тонкая полоска клея. Снимок снова стоит ровно.",
        ]);
      }
      return reading("Треснувшая рамка", ["По стеклу всё ещё идёт трещина."]);
    },

    mailbox(state) {
      if (state.visit === "address") {
        return reading("Письма на Садовую", [
          "В ящике лежит стопка конвертов, перевязанных шпагатом. В каждом обратный адрес Нины: Садовая, 14.",
        ]);
      }
      return reading("Почтовый ящик", ["Внутри лежит старый пустой конверт."]);
    },
  };

  const endings = {
    together: [
      "«Миша, приезжай в воскресенье. Нина обещала пирог, я поставлю чай к шести. Твой дядя Павел».",
      "В воскресенье Павел открывает вам дверь. Нина уже на кухне и достаёт для вас третью чашку.",
    ],
    family: [
      "«Миша, дядя Павел умер. На столе найдёшь его фотографию. Я за ней приеду, если не возражаешь. Нина».",
      "В этот раз, разбирая вещи, вы ставите для Нины вторую чашку.",
    ],
    work: [
      "«Миша, дядя Павел умер. Соседи передали его тетрадь с заказами. Посмотри, может, там есть знакомые фамилии. Нина».",
      "По тетради вы узнаёте, кому вернуть часы с полки у окна.",
    ],
    alone: [
      "«Миша, дядя Павел умер. Ключ под фонарём. Приезжай, когда сможешь. Нина».",
      "Вы оставляете письмо на столе и, уходя, запираете дом.",
    ],
  };

  function panelFor(state) {
    if (state.selected === null) return null;

    switch (state.scene) {
      case "letter":
        return reading("Извещение", [
          "«Миша, дядя Павел умер. Ключ под фонарём. Приезжай, когда сможешь. Нина».",
          "Вы давно не были в доме. Нина сказала, что вещи теперь ваши.",
        ], [choice("enter-house", "Поехать в дом")]);
      case "present":
        return presentPanels[state.selected](state);
      case "past":
        return pastPanels[state.selected](state);
      case "changed":
        return changedPanels[state.selected](state);
      case "ending": {
        const outcome = outcomeFor(state);
        const title = outcome === "together" ? "Приглашение" : "Извещение";
        return reading(title, endings[outcome], [choice("restart", "Начать заново")]);
      }
    }
  }

  globalThis.Vestochka = Object.freeze({ start, view, inspect, act });
})();
