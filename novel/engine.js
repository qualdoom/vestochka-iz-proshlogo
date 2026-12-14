(() => {
  "use strict";

  const VERSION = 1;

  function isId(value) {
    return typeof value === "string" && value.length > 0;
  }

  function allPresent(required, flags) {
    return required?.every(flag => flags.has(flag)) ?? true;
  }

  function matches(rule, flags) {
    return allPresent(rule.all, flags)
      && (rule.any?.some(flag => flags.has(flag)) ?? true)
      && !(rule.none?.some(flag => flags.has(flag)) ?? false);
  }

  function validateFlags(source, fields, context) {
    for (const field of fields) {
      const value = source[field];
      if (value !== undefined && (!Array.isArray(value) || !value.every(isId))) {
        throw new TypeError(`${context}: ${field} must be an array of flag IDs.`);
      }
    }
  }

  function validateStory(data) {
    if (!data?.nodes || !isId(data.start)) {
      throw new TypeError("Story must define nodes and a start node.");
    }

    const nodes = new Map(Object.entries(data.nodes));
    if (!nodes.has(data.start)) {
      throw new TypeError(`Unknown start node: ${data.start}.`);
    }

    const endings = new Map();
    for (const [id, node] of nodes) {
      if (!Array.isArray(node?.text)) {
        throw new TypeError(`Node ${id} must have text paragraphs.`);
      }
      for (const paragraph of node.text) {
        if (typeof paragraph === "string") continue;
        if (!isId(paragraph?.text)) {
          throw new TypeError(`Invalid conditional paragraph in ${id}.`);
        }
        validateFlags(paragraph, ["all", "any", "none"], id);
      }

      const choices = node.choices ?? [];
      if (!Array.isArray(choices) || (!node.ending && !choices.length)) {
        throw new TypeError(`Node ${id} must have choices or an ending.`);
      }
      const choiceIds = new Set();
      for (const choice of choices) {
        if (!isId(choice?.id) || !isId(choice.label) || choiceIds.has(choice.id) || !nodes.has(choice.to)) {
          throw new TypeError(`Invalid or duplicate choice in ${id}: ${choice?.id}.`);
        }
        choiceIds.add(choice.id);
        validateFlags(choice, ["all", "any", "none", "clear", "set"], `${id}/${choice.id}`);
      }

      if (node.ending) {
        const ending = node.ending;
        if (!isId(ending.id) || !isId(ending.title) || endings.has(ending.id)) {
          throw new TypeError(`Invalid or duplicate ending in ${id}: ${ending.id}.`);
        }
        endings.set(ending.id, ending);
      }
    }

    const quests = Object.entries(data.quests ?? {});
    for (const [id, quest] of quests) {
      if (!isId(quest?.title)) throw new TypeError(`Quest ${id} must have a title.`);
      validateFlags(quest, ["active", "complete", "failed"], `Quest ${id}`);
    }

    return { nodes, endings, quests };
  }

  function questStatus(quest, flags) {
    for (const status of ["complete", "failed", "active"]) {
      if (quest[status]?.length && allPresent(quest[status], flags)) return status;
    }
    return "available";
  }

  function makeState(nodeId, flags, unlockedEndings, history) {
    return Object.freeze({
      version: VERSION,
      nodeId,
      flags: Object.freeze([...flags].sort()),
      unlockedEndings: Object.freeze([...unlockedEndings]),
      history: Object.freeze(history),
    });
  }

  function sameFlags(saved, actual) {
    return saved.length === actual.length && saved.every((flag, index) => flag === actual[index]);
  }

  function create(data) {
    const { nodes, endings, quests } = validateStory(data);

    function unlockAt(nodeId, unlockedEndings) {
      const ending = nodes.get(nodeId).ending;
      if (ending) unlockedEndings.add(ending.id);
    }

    function start(unlockedEndings = []) {
      const unlocked = new Set(unlockedEndings.filter(id => endings.has(id)));
      unlockAt(data.start, unlocked);
      return makeState(data.start, [], unlocked, []);
    }

    function view(state) {
      const node = nodes.get(state.nodeId);
      const flags = new Set(state.flags);
      const unlocked = new Set(state.unlockedEndings);
      return {
        ...node,
        nodeId: state.nodeId,
        flags: state.flags,
        text: node.text.flatMap(paragraph => {
          if (typeof paragraph === "string") return [paragraph];
          return matches(paragraph, flags) ? [paragraph.text] : [];
        }),
        choices: (node.choices ?? []).filter(choice => matches(choice, flags)),
        quests: quests.map(([id, quest]) => ({ ...quest, id, status: questStatus(quest, flags) })),
        endings: [...endings.values()].map(ending => ({ ...ending, unlocked: unlocked.has(ending.id) })),
        unlockedEndings: state.unlockedEndings,
      };
    }

    function choose(state, choiceId) {
      const choices = nodes.get(state.nodeId).choices ?? [];
      const choice = choices.find(item => item.id === choiceId);
      const flags = new Set(state.flags);
      if (!choice || !matches(choice, flags)) return state;

      for (const flag of choice.clear ?? []) flags.delete(flag);
      for (const flag of choice.set ?? []) flags.add(flag);
      const unlocked = new Set(state.unlockedEndings);
      unlockAt(choice.to, unlocked);
      const entry = Object.freeze({ nodeId: state.nodeId, choiceId, to: choice.to });
      return makeState(choice.to, flags, unlocked, [...state.history, entry]);
    }

    function restore(saved) {
      if (saved?.version !== VERSION || !Array.isArray(saved.flags)
        || !Array.isArray(saved.unlockedEndings) || !Array.isArray(saved.history)) {
        return null;
      }

      let state = start(saved.unlockedEndings);
      for (const entry of saved.history) {
        if (entry?.nodeId !== state.nodeId) return null;
        const next = choose(state, entry.choiceId);
        if (next === state || next.nodeId !== entry.to) return null;
        state = next;
      }

      return state.nodeId === saved.nodeId && sameFlags(saved.flags, state.flags) ? state : null;
    }

    return Object.freeze({ start, view, choose, restore });
  }

  globalThis.VestochkaEngine = Object.freeze({ create });
})();
