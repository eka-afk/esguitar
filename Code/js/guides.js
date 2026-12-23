(() => {
  "use strict";

  const S = globalThis.GuitarStudio;
  const $ = id => document.getElementById(id);
  const lessons = [
    {
      id: "neck", title: "Strings, frets & the octave", topic: "Foundations", level: "Beginner", minutes: 5,
      description: "Find your bearings before memorizing a single pattern.",
      steps: ["In standard tuning, the strings from lowest to highest are E A D G B E. String 1 is the highest E; string 6 is the lowest.",
        "Each fret raises a note by one semitone. Two frets make a whole tone; twelve frets bring you to the same note name one octave higher.",
        "The same pitch can appear in several places. Learn the note names on the two lowest strings first, then use octave shapes to connect them."],
      exercise: "Find every E on the fretboard. Say the string and fret, then listen to how the octaves relate.",
      action: { label: "Find E on the fretboard", type: "fretboard", root: 4, kind: "noteOnly" }
    },
    {
      id: "posture", title: "A relaxed starting position", topic: "Foundations", level: "Beginner", minutes: 4,
      description: "Let the guitar come to you instead of fighting to reach it.",
      steps: ["Support the guitar so neither hand has to hold it up. A comfortable strap can help even when seated.",
        "Keep shoulders relaxed and avoid sharply bending the fretting wrist. Bring the guitar neck to a comfortable angle.",
        "Use only enough pressure for a clear note. Take short breaks, and stop if playing causes pain."],
      exercise: "Play a slow chromatic warm-up. Check your shoulders and thumb after each string.",
      action: { label: "Try a relaxed warm-up", type: "practice", id: "chromatic" }
    },
    {
      id: "tuning", title: "Tune before you play", topic: "Foundations", level: "Beginner", minutes: 4,
      description: "A clear reference makes practice sound and feel better.",
      steps: ["Start with standard tuning unless your exercise asks for another tuning. Pluck one open string at a time and mute the others.",
        "Watch whether the pitch is flat or sharp. Make small adjustments and let the note settle rather than chasing every meter movement.",
        "Recheck all strings after the first pass. Changing one string's tension can slightly affect the others."],
      exercise: "Listen to a reference tone, hum it, and compare it with the matching open string.",
      action: { label: "Open the guitar tuner", type: "page", id: "tools" }
    },
    {
      id: "open-chords", title: "Make your open chords ring", topic: "Foundations", level: "Beginner", minutes: 6,
      description: "Clear notes come from placement, not maximum pressure.",
      steps: ["Place each fingertip just behind its fret, not on top of the metal. Keep neighboring strings clear.",
        "Pick each intended string separately. If a note buzzes or is muted, adjust that finger before strumming the whole chord.",
        "Keep the hand relaxed. Practice with a small amount of pressure, adding only what is needed for a clean sound."],
      exercise: "Build an open Am chord and check all five intended strings one at a time.",
      action: { label: "See Am chord shapes", type: "chord", root: 9, id: "minor" }
    },
    {
      id: "changes", title: "Make chord changes musical", topic: "Rhythm", level: "Beginner", minutes: 6,
      description: "Keep the beat moving while your fingers find the next shape.",
      steps: ["Choose two familiar chords. Count four steady beats, strumming once at the start of each bar.",
        "Use the space between strums to prepare the next chord. Look for fingers that can stay in place or move together.",
        "When the change feels clean, strum every two beats. Increase tempo only after several relaxed, accurate repetitions."],
      exercise: "Alternate Am and C at 60 BPM for five minutes, without stopping the count.",
      action: { label: "Practice chord changes", type: "practice", id: "chordChanges" }
    },
    {
      id: "strumming", title: "A dependable down-up rhythm", topic: "Rhythm", level: "Beginner", minutes: 6,
      description: "Give your picking hand a steady motion and let rhythm follow.",
      steps: ["Count 1-and-2-and-3-and-4-and. Play down strokes on the numbers and up strokes on each 'and'.",
        "Keep the motion small and relaxed. Aim for even volume before adding accents.",
        "Create a pattern by missing selected strings on chosen strokes while the hand continues its motion."],
      exercise: "Mute the strings and play even eighth notes. Then leave out the down stroke on beat 3 without losing the pulse.",
      action: { label: "Practice down-up rhythm", type: "practice", id: "rhythm" }
    },
    {
      id: "accents", title: "Accents & subdivisions", topic: "Rhythm", level: "Intermediate", minutes: 7,
      description: "The same notes feel different when the emphasis changes.",
      steps: ["A subdivision splits a beat into equal parts: two eighth notes, three triplet notes, or four sixteenth notes.",
        "Play the same pattern while emphasizing different notes. Keep the underlying tempo unchanged.",
        "For a 6/8 feel, count ONE-two-three-FOUR-five-six and emphasize those two groups in your playing."],
      exercise: "Listen to a short rhythm, then tap its spacing back. Let your first tap establish the start.",
      action: { label: "Train your rhythm", type: "training", id: "rhythm" }
    },
    {
      id: "fingerstyle", title: "Your first fingerstyle pattern", topic: "Technique", level: "Beginner", minutes: 7,
      description: "Separate the bass from the melody with a simple repeating pattern.",
      steps: ["Let the thumb handle a comfortable bass string. Rest the index, middle, and ring fingers near the G, B, and high E strings.",
        "Play thumb, index, middle, ring slowly. Keep each motion small; do not pull the strings sharply away from the guitar.",
        "Try the pattern over Am, choosing its A-string bass. Keep the notes evenly spaced and adjust volume by listening."],
      exercise: "Use a 15-minute timer: five minutes on one chord, five on a chord change, and five playing without watching your hands.",
      action: { label: "Open the practice room", type: "page", id: "practice" }
    },
    {
      id: "picking", title: "Alternate picking with less effort", topic: "Technique", level: "Intermediate", minutes: 7,
      description: "Small, even strokes beat a tense burst of speed.",
      steps: ["Alternate down and up strokes on one note. Keep the pick close to the string between strokes.",
        "Listen for equal volume and timing. Experiment gently with pick angle and grip, without locking the wrist.",
        "Move between adjacent strings at the same tempo. Increase speed only when the crossing stays relaxed and consistent."],
      exercise: "Play eighth notes on two adjacent strings. Record a comfortable starting tempo and a modest target.",
      action: { label: "Practice alternate picking", type: "practice", id: "picking" }
    },
    {
      id: "intervals", title: "Intervals make the neck click", topic: "Theory", level: "Beginner", minutes: 6,
      description: "Name the distance between notes and patterns become reusable.",
      steps: ["An interval measures the distance from one note to another. One fret is one semitone; an octave is twelve.",
        "A major third is four semitones above a root; a perfect fifth is seven. These three notes make a major triad.",
        "Look for the same interval on different strings. The G-to-B string pair is tuned differently from the neighboring pairs, so shapes can shift."],
      exercise: "Hear a root followed by another note. Sing the pair back, then identify the interval.",
      action: { label: "Train interval recognition", type: "training", id: "interval" }
    },
    {
      id: "scales", title: "A scale is a sound, not a box", topic: "Theory", level: "Beginner", minutes: 6,
      description: "Use patterns to find notes, then make those notes musical.",
      steps: ["The major-scale spacing is whole, whole, half, whole, whole, whole, half. In C, the notes are C D E F G A B.",
        "The root gives the scale its center. Start and finish there to hear the sense of arrival.",
        "Practice a few notes with different rhythms instead of always running the whole scale up and down."],
      exercise: "Open C major, turn on degree labels, and connect root, third, and fifth in several positions.",
      action: { label: "Explore C major", type: "fretboard", root: 0, kind: "scale", id: "major" }
    },
    {
      id: "improvising", title: "Start with a phrase, not a solo", topic: "Technique", level: "Intermediate", minutes: 8,
      description: "A small idea with space can say more than a long scale run.",
      steps: ["Choose a scale that fits the harmony. A minor pentatonic is a useful starting point over suitable A-minor or blues material.",
        "Use three or four notes to make a short rhythmic phrase. Repeat it, then change one detail.",
        "Leave space. Listen to the chord underneath and try ending on one of its notes instead of adding more notes."],
      exercise: "Use A minor pentatonic. Make a two-bar phrase, leave two bars of space, and answer with a variation.",
      action: { label: "Explore A minor pentatonic", type: "fretboard", root: 9, kind: "scale", id: "pentaMinor" }
    },
    {
      id: "chord-building", title: "Build a chord from its notes", topic: "Theory", level: "Intermediate", minutes: 6,
      description: "Understand a chord symbol before searching for a shape.",
      steps: ["A major triad contains scale degrees 1, 3, and 5. Lower the third by a semitone to make it minor.",
        "Add a flat seventh to a major triad to make a dominant seventh chord; add a natural seventh for a major seventh.",
        "Reordering those notes makes an inversion. Common guitar voicings may double notes or omit a fifth while retaining the defining tones."],
      exercise: "Choose C, E, and G in the chord finder. Then add B and compare the matches.",
      action: { label: "Find a C chord", type: "finder", notes: [0, 4, 7] }
    },
    {
      id: "fifths", title: "Connect keys with the circle of fifths", topic: "Theory", level: "Intermediate", minutes: 6,
      description: "See related keys and find the chords that belong to them.",
      steps: ["Moving clockwise raises the tonic by a perfect fifth. Neighboring major keys share six of their seven scale notes.",
        "Each major key has a relative minor using the same notes. For C major, it is A minor.",
        "Use diatonic chords as a starting palette, not a rule that forbids other notes. Listen to how each chord moves toward or away from home."],
      exercise: "Choose C major, hear a four-chord loop, then transpose the loop to D without changing its relationships.",
      action: { label: "Open the music workbench", type: "page", id: "tools" }
    }
  ];
  const lessonKey = "esguitar.lessons.v1";
  let practiced = S.store.read(lessonKey, [], value => Array.isArray(value) &&
    value.every(id => lessons.some(lesson => lesson.id === id)));
  let selectedLesson = null;

  function renderLessons() {
    const query = $("lessonSearch").value.trim().toLowerCase();
    const topic = $("lessonCategory").value;
    const level = $("lessonLevel").value;
    const filtered = lessons.filter(lesson => (topic === "all" || lesson.topic === topic) &&
      (level === "all" || lesson.level === level) &&
      [lesson.title, lesson.description, ...lesson.steps].join(" ").toLowerCase().includes(query));
    $("lessonCount").textContent = `${filtered.length} lesson${filtered.length === 1 ? "" : "s"} / ${practiced.length} marked practiced`;
    $("lessonGrid").replaceChildren(...filtered.map(lesson => {
      const card = S.element("article", undefined, "card");
      card.append(S.element("span", `${lesson.topic} / ${lesson.level}`, "tag"),
        S.element("h2", lesson.title), S.element("p", lesson.description));
      const button = S.element("button", practiced.includes(lesson.id) ? "Revisit lesson" : `Open lesson / ${lesson.minutes} min`);
      button.type = "button";
      button.dataset.lesson = lesson.id;
      S.listen(button, "click", () => openLesson(lesson.id));
      if (practiced.includes(lesson.id)) card.append(S.element("span", "Practiced", "tag completed"));
      card.append(button);
      return card;
    }));
    if (!filtered.length) $("lessonGrid").append(S.element("p", "No lessons match those filters. Try another topic or search term.", "empty-state"));
  }

  function updateLessonStatus() {
    const done = practiced.includes(selectedLesson.id);
    $("lessonMeta").textContent = `${selectedLesson.topic} / ${selectedLesson.level} / ${selectedLesson.minutes} MIN${done ? " / PRACTICED" : ""}`;
    $("markLesson").textContent = done ? "Practiced (undo)" : "Mark practiced";
    S.pressed($("markLesson"), done);
  }

  function openLesson(id) {
    selectedLesson = lessons.find(lesson => lesson.id === id);
    if (!selectedLesson) throw new Error("That lesson does not exist.");
    $("lessonSearch").closest(".card").hidden = true;
    $("lessonGrid").hidden = true;
    $("lessonCount").hidden = true;
    $("lessonReader").hidden = false;
    $("lessonTitle").textContent = selectedLesson.title;
    const list = S.element("ol", undefined, "reading-list");
    list.append(...selectedLesson.steps.map(step => S.element("li", step)));
    const exercise = S.element("div", undefined, "lesson-exercise");
    exercise.append(S.element("strong", "TAKE IT TO YOUR GUITAR"), S.element("p", selectedLesson.exercise));
    $("lessonBody").replaceChildren(list, exercise);
    $("lessonAction").textContent = selectedLesson.action.label;
    updateLessonStatus();
    $("lessonTitle").focus({ preventScroll: true });
    $("lessonReader").scrollIntoView({ block: "start" });
  }
  S.listen($("closeLesson"), "click", () => {
    $("lessonReader").hidden = true;
    $("lessonSearch").closest(".card").hidden = false;
    $("lessonGrid").hidden = false;
    $("lessonCount").hidden = false;
    renderLessons();
    const button = $("lessonGrid").querySelector(`[data-lesson="${selectedLesson.id}"]`);
    if (button) button.focus({ preventScroll: true });
    $("lessonGrid").scrollIntoView({ block: "start" });
  });
  S.listen($("markLesson"), "click", () => {
    const next = practiced.includes(selectedLesson.id) ? practiced.filter(id => id !== selectedLesson.id) : [...practiced, selectedLesson.id];
    if (S.store.write(lessonKey, next)) {
      practiced = next;
      updateLessonStatus();
      renderLessons();
    }
  });
  S.listen($("lessonAction"), "click", () => {
    const action = selectedLesson.action;
    if (action.type === "practice") S.practice.choose(action.id);
    else if (action.type === "fretboard") S.explore(action.root, action.kind, action.id);
    else if (action.type === "chord") S.chords.show(action.root, action.id);
    else if (action.type === "training") S.training.show(action.id);
    else if (action.type === "finder") { S.tools.findFromNotes(action.notes); S.navigate("tools"); }
    else S.navigate(action.id);
  });
  S.listen($("lessonSearch"), "input", renderLessons);
  S.listen($("lessonCategory"), "change", renderLessons);
  S.listen($("lessonLevel"), "change", renderLessons);

  const guides = [
    { title: "Why is this note buzzing?", tag: "TROUBLESHOOTING", description: "Start with technique, then investigate the instrument.", steps: ["Place the finger just behind the fret and try a lighter, more controlled picking stroke. Check one string at a time.", "Compare the same fret on neighboring strings. Persistent buzzing across several frets can involve setup, worn frets, or other instrument issues.", "Do not tighten the truss rod at random. If a gentle technique adjustment does not help, have a qualified technician inspect the guitar."] },
    { title: "My guitar keeps going out of tune", tag: "TUNING", description: "Give new strings time to settle and check the simple things first.", steps: ["Recheck your reference pitch and the intended tuning. New strings can need gentle settling, following the string maker's guidance.", "Check that the strings are correctly fitted and wound for your tuners. Recheck tuning after bends, playing, or temperature changes.", "If a string repeatedly jumps in pitch or sticks, a nut or hardware issue may need a technician rather than more force on the tuner."] },
    { title: "Which strings should I use?", tag: "STRINGS", description: "Match the instrument first; choose feel second.", steps: ["Use the string type specified for your guitar. Never put steel strings on a nylon-string classical guitar.", "For many electric guitars, 9-42 or 10-46 sets are common starting points; steel-string acoustics often use sets around 11-52 or 12-53. These are examples, not requirements.", "Changing gauge can change tension, feel, and setup needs. Follow the guitar maker's recommendations and choose a comfortable set."] },
    { title: "Clean it without damaging the finish", tag: "CARE", description: "A soft cloth and the right product are usually enough.", steps: ["Wipe strings and contact areas with a clean, dry microfiber cloth after playing.", "Use only cleaning products approved for the guitar's finish. Avoid household solvents and spraying liquid directly on the instrument.", "Fretboard care depends on the wood and finish. Do not oil a finished maple board or apply conditioner without checking the maker's guidance."] },
    { title: "Store your guitar well", tag: "CARE", description: "Stable conditions matter more than fancy accessories.", steps: ["Keep the guitar away from heaters, direct sun, damp areas, and hot parked cars.", "Avoid abrupt temperature changes. A suitable case offers more protection than leaving the guitar exposed.", "For humidity-sensitive instruments, use a hygrometer and follow the maker's recommended humidity range and humidification method."] },
    { title: "Action, relief & intonation", tag: "SETUP", description: "Three different adjustments, not one universal fix.", steps: ["Action is string height; relief is the neck's small forward curve; intonation concerns pitch accuracy along the neck.", "A guitar can need different adjustments depending on string gauge, playing style, and condition. One measurement alone does not diagnose every problem.", "Use a qualified technician for unfamiliar nut, fret, or truss-rod work. Never force an adjustment; ask for a setup suited to your tuning and strings."] },
    { title: "Playing should not hurt", tag: "COMFORT", description: "Listen to your body as carefully as you listen to the notes.", steps: ["Relax your shoulders, support the guitar, and avoid holding the wrist in a sharply bent position.", "Practice in short stretches with breaks. Reduce pressure rather than treating tension as proof of effort.", "Stop if you feel pain. A teacher can help with positioning; persistent pain deserves advice from a qualified health professional."] },
    { title: "A simple guide to picks & gear", tag: "GEAR", description: "Choose tools that help you play, not distract you from playing.", steps: ["Try a few pick thicknesses and shapes. Flexible picks can feel comfortable for strumming; firmer picks can offer more control, depending on your technique.", "For an electric setup, start with a comfortable guitar, reliable cable, and a usable clean sound. Learn the controls before adding more equipment.", "Fit, string type, and a good setup matter. Choose gear for the music and feel you enjoy rather than a specification checklist."] }
  ];
  function renderCare() {
    const query = $("careSearch").value.trim().toLowerCase();
    const filtered = guides.filter(guide => [guide.title, guide.description, ...guide.steps].join(" ").toLowerCase().includes(query));
    $("careCount").textContent = `${filtered.length} guide${filtered.length === 1 ? "" : "s"}`;
    $("careGuides").replaceChildren(...filtered.map(guide => {
      const card = S.element("div", undefined, "card");
      card.append(S.element("span", guide.tag, "tag"));
      const details = S.element("details", undefined, "care-guide");
      details.append(S.element("summary", guide.title), S.element("p", guide.description));
      const list = S.element("ol", undefined, "reading-list");
      list.append(...guide.steps.map(step => S.element("li", step)));
      details.append(list);
      card.append(details);
      return card;
    }));
    if (!filtered.length) $("careGuides").append(S.element("p", "No guides match that search. Try strings, tuning, buzzing, or setup.", "empty-state"));
  }

  const tasks = [
    { id: "tuning", name: "Check tuning", when: "Before playing" },
    { id: "wipe", name: "Wipe strings and contact points", when: "After playing / dry microfiber cloth" },
    { id: "inspect", name: "Inspect strings and cables", when: "Regularly / look for wear or damage" },
    { id: "storage", name: "Check storage conditions", when: "Before putting the guitar away" }
  ];
  const careKey = "esguitar.care.v1";
  let care = S.store.read(careKey, {}, value => value && typeof value === "object" && !Array.isArray(value) &&
    Object.entries(value).every(([id, date]) => tasks.some(task => task.id === id) && typeof date === "string" && Number.isFinite(Date.parse(date))));
  function renderChecklist() {
    $("careChecklist").replaceChildren(...tasks.map(task => {
      const row = S.element("div", undefined, "care-task");
      const description = S.element("div");
      description.append(S.element("strong", task.name), S.element("small", task.when +
        (care[task.id] ? ` / last done ${new Date(care[task.id]).toLocaleDateString()}` : " / not yet marked")));
      const done = care[task.id] && new Date(care[task.id]).toDateString() === new Date().toDateString();
      const button = S.element("button", done ? "Done today (undo)" : "Mark done");
      button.type = "button";
      S.pressed(button, Boolean(done));
      button.setAttribute("aria-label", `${done ? "Undo today's completion for" : "Mark done"}: ${task.name}`);
      S.listen(button, "click", () => {
        const next = { ...care };
        if (done) delete next[task.id];
        else next[task.id] = new Date().toISOString();
        if (S.store.write(careKey, next)) {
          care = next;
          renderChecklist();
          S.notify(`${task.name}: ${done ? "marked not done today." : "marked done."}`);
        }
      });
      row.append(description, button);
      return row;
    }));
  }
  S.listen($("careSearch"), "input", renderCare);
  window.addEventListener("studio:pagechange", event => {
    if (event.detail.page === "care") renderChecklist();
  });
  renderLessons();
  renderCare();
  renderChecklist();
})();
