/**
 * TEST-ONLY mock of an OpenAI-compatible chat endpoint (used by e2e tests and local demos without a key).
 * It is NOT Huawei ModelArts and must never be presented as a real AI integration.
 * Usage: node tests/mocks/mock-maas.mjs  → http://127.0.0.1:4010/v1
 */
import http from "node:http";

const PORT = Number(process.env.MOCK_MAAS_PORT ?? 4010);

function quizFromLesson(system, messages) {
  const text = messages.map((m) => (typeof m.content === "string" ? m.content : JSON.stringify(m.content))).join("\n");
  const kk = /Kazakh/.test(system);
  const ru = /Russian/.test(system);
  const q = (prompt, options, correctIndex, explanation) => ({ prompt, options, correctIndex, explanation, sectionRef: 1 });
  const atom = /протон|proton/i.test(text);
  if (!atom) {
    const words = [...new Set(text.split(/[^\p{L}]+/u).filter((w) => w.length >= 5))].slice(0, 40);
    return {
      questions: [0, 1, 2, 3, 4].map((i) =>
        q(`${words[i] ?? "lesson"} — ${["?", "??", "???", "????", "?????"][i]}`, [words[i + 5] ?? "a1", words[i + 10] ?? "b1", words[i + 15] ?? "c1", words[i + 20] ?? "d1"], i % 4, `${words[i] ?? "lesson"}.`),
      ),
    };
  }
  if (kk)
    return {
      questions: [
        q("Протонның заряды қандай?", ["Оң (+1)", "Теріс (−1)", "Заряды жоқ", "+2"], 0, "Протонның заряды оң, +1."),
        q("Нейтрон қайда орналасқан?", ["Электрон қабатында", "Ядрода", "Атомнан тыс", "Молекула арасында"], 1, "Нейтрон протондармен бірге ядрода орналасқан."),
        q("Электронның заряды қандай?", ["Оң", "Бейтарап", "Теріс (−1)", "+6"], 2, "Электронның заряды теріс, −1."),
        q("Атомдық нөмір нені көрсетеді?", ["Нейтрондар санын", "Электрон қабаттарын", "Атомның массасын", "Протондар санын"], 3, "Атомдық нөмір — ядродағы протондар саны."),
        q("Көміртек атомында қанша протон бар?", ["6", "12", "4", "8"], 0, "Көміртектің атомдық нөмірі 6, демек 6 протон."),
      ],
    };
  if (ru)
    return {
      questions: [
        q("Какой заряд у протона?", ["Положительный (+1)", "Отрицательный (−1)", "Нет заряда", "+2"], 0, "Заряд протона положительный, +1."),
        q("Где находится нейтрон?", ["На электронном слое", "В ядре", "Вне атома", "Между молекулами"], 1, "Нейтрон находится в ядре вместе с протонами."),
        q("Какой заряд у электрона?", ["Положительный", "Нейтральный", "Отрицательный (−1)", "+6"], 2, "Заряд электрона отрицательный, −1."),
        q("Что показывает атомный номер?", ["Число нейтронов", "Электронные слои", "Массу атома", "Число протонов"], 3, "Атомный номер — число протонов в ядре."),
        q("Сколько протонов в атоме углерода?", ["6", "12", "4", "8"], 0, "Атомный номер углерода 6, значит 6 протонов."),
      ],
    };
  return {
    questions: [
      q("What is the charge of a proton?", ["Positive (+1)", "Negative (−1)", "No charge", "+2"], 0, "A proton has a positive charge, +1."),
      q("Where is a neutron found?", ["In an electron shell", "In the nucleus", "Outside the atom", "Between molecules"], 1, "Neutrons are in the nucleus with protons."),
      q("What is the charge of an electron?", ["Positive", "Neutral", "Negative (−1)", "+6"], 2, "An electron has a negative charge, −1."),
      q("What does the atomic number show?", ["The number of neutrons", "Electron shells", "The atom's mass", "The number of protons"], 3, "The atomic number is the number of protons in the nucleus."),
      q("How many protons does a carbon atom have?", ["6", "12", "4", "8"], 0, "Carbon's atomic number is 6, so it has 6 protons."),
    ],
  };
}

function lessonDraft(system, messages) {
  const topic = (messages.find((m) => m.role === "user")?.content ?? "").replace(/<[^>]+>/g, "");
  const kk = /Kazakh/.test(system);
  return kk
    ? {
        title: `${topic} (тест-мок жобасы)`,
        objective: "Протон, нейтрон және электронды ажырата алу.",
        plan: ["Ядро", "Электрондар"],
        sections: [
          { heading: "Ядро", text: "Ядрода протондар (+1) мен нейтрондар (заряды жоқ) бар." },
          { heading: "Электрондар", text: "Электрондар (−1) ядроның айналасында орналасады." },
        ],
        steps: ["Атомның ортасында ядро бар.", "Протонның заряды +1.", "Нейтронның заряды жоқ.", "Электронның заряды −1."],
        example: "Көміртекте 6 протон, 6 нейтрон, 6 электрон бар.",
        glossary: [{ term: "Протон", definition: "оң зарядты бөлшек" }],
      }
    : {
        title: `${topic} (test mock draft)`,
        objective: "Tell protons, neutrons and electrons apart.",
        plan: ["Nucleus", "Electrons"],
        sections: [
          { heading: "Nucleus", text: "The nucleus holds protons (+1) and neutrons (no charge)." },
          { heading: "Electrons", text: "Electrons (−1) are around the nucleus." },
        ],
        steps: ["The nucleus is in the centre.", "A proton is +1.", "A neutron has no charge.", "An electron is −1."],
        example: "Carbon has 6 protons, 6 neutrons and 6 electrons.",
        glossary: [{ term: "Proton", definition: "a positively charged particle" }],
      };
}

function tutorAnswer(system) {
  if (/Kazakh/.test(system)) return "[Тест-мок] Протон — ядродағы оң зарядты бөлшек. Оның заряды +1. Сабақтың [2] бөлімін қараңыз. Келесі қадам: нейтронмен салыстырып көріңіз.";
  if (/Russian/.test(system)) return "[Тест-мок] Протон — частица ядра с положительным зарядом +1. Посмотрите раздел [2] урока. Следующий шаг: сравните его с нейтроном.";
  return "[Test mock] A proton is a positively charged particle (+1) in the nucleus. See section [2] of the lesson. Next step: compare it with a neutron.";
}

http
  .createServer(async (req, res) => {
    if (req.method !== "POST" || !req.url?.endsWith("/chat/completions")) {
      res.writeHead(404).end();
      return;
    }
    let body = "";
    for await (const c of req) body += c;
    const j = JSON.parse(body);
    const system = j.messages.filter((m) => m.role === "system").map((m) => m.content).join("\n");
    const isQuiz = /practice quizzes/.test(system);
    const isDraft = /lesson drafts/.test(system);
    const content = isDraft ? JSON.stringify(lessonDraft(system, j.messages)) : isQuiz ? JSON.stringify(quizFromLesson(system, j.messages)) : tutorAnswer(system);
    const id = "mock-" + Date.now();
    if (j.stream) {
      res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" });
      const parts = content.match(/.{1,12}/gsu) ?? [content];
      for (const p of parts) {
        res.write(`data: ${JSON.stringify({ id, object: "chat.completion.chunk", created: 0, model: j.model, choices: [{ index: 0, delta: { content: p }, finish_reason: null }] })}\n\n`);
        await new Promise((r) => setTimeout(r, 15));
      }
      res.write(`data: ${JSON.stringify({ id, object: "chat.completion.chunk", created: 0, model: j.model, choices: [{ index: 0, delta: {}, finish_reason: "stop" }], usage: { prompt_tokens: 10, completion_tokens: 10, total_tokens: 20 } })}\n\n`);
      res.end("data: [DONE]\n\n");
      return;
    }
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        id,
        object: "chat.completion",
        created: 0,
        model: j.model,
        choices: [{ index: 0, message: { role: "assistant", content }, finish_reason: "stop" }],
        usage: { prompt_tokens: 10, completion_tokens: 10, total_tokens: 20 },
      }),
    );
  })
  .listen(PORT, process.env.MOCK_MAAS_HOST ?? "127.0.0.1", () => console.log(`mock MaaS (TEST ONLY) on port ${PORT}`));
