# Narrative: from brief to slides

A deck is an argument read in sequence. Before any design, turn the brief into a list of
slides, each with one claim, its evidence on screen, and what the speaker says.

## 1. Sort the brief

Go through the brief line by line and put every item in one of three columns:

| column | what goes there | where it ends up |
|---|---|---|
| **claim** | what the audience must believe or decide ("the yield stalls under target", "vote phase 1") | the slide title |
| **evidence** | figures, names, dates, comparisons, quotes that prove a claim | on screen, structured |
| **notes** | how to say it, transitions, context the speaker adds, answers to likely questions | `<aside class="notes">` |

Then group evidence under the claim it proves. A claim without evidence is a statement slide
(or a weak claim: ask the brief). Evidence without a claim is either a missing claim (write it)
or not needed (drop it only if the brief allows dropping).

Notes are for what the speaker says, not for evidence the audience needs to see. Never move a
fact to the notes to make a slide lighter.

## 2. Action titles: the titles alone tell the story

- Each title is a full sentence that asserts the slide's claim, with its key number when there
  is one: "Six chantiers, dans l'ordre où ils rapportent", "1 240 capteurs, quatre formats de
  données". Not a topic ("Capteurs", "Contexte").
- Read the titles in order, nothing else. They must make the whole argument: situation →
  problem → solution → proof → ask. If a link is missing, a slide is missing; if two titles say
  the same thing, merge the slides.
- Cover and closing are the exceptions (the deck's name; the ask).

Typical sequences:
- **decision** (committee, board): context → the problem in numbers → the options → the
  recommendation → what it changes → the ask (decisions, dates, budget).
- **project / consulting report**: the question → what we found (one slide per finding) →
  what it means → what we recommend → roadmap → next steps.
- **pitch**: the pain → the product → how it works → proof (traction, numbers) → market →
  team → the ask.

## 3. Dense slides: structure before splitting

A slide with many facts is not wrong; an unstructured one is. Choose the structure from the
shape of the facts:

| the facts are | structure |
|---|---|
| items with the same attributes (projects × cost, gain, date) | **table**, or cards with the same fields; sort by what matters |
| items judged on two criteria | **matrix** 2×2, items placed |
| parts of a system and their links | **diagram** (`diagrams.md`) |
| a sequence in time | **timeline** / roadmap |
| a few numbers that each matter | **figures** side by side, each with one line of meaning |
| a quantity over time or across categories | **chart** (`dataviz.md`) |
| reasons, steps, conditions | a numbered list, ≤ 5 items, each a sentence |

Then make the density readable:
- **hierarchy**: the claim big, the structure as the hero, details smaller (never < 24 px);
- **step reveal**: the slide builds in the order the speaker explains it; everything is on
  screen at the end (and in the export);
- **emphasis**: one accent on the item the claim is about; the rest recessive.

Split a slide when it carries **two claims**, or when its facts need more than one structure
(a table and a chart), or when even structured it would need text under 24 px. Splitting
creates two titles: check the title sequence again.

## 4. When the brief says every fact must be kept

Then every figure, name, date and qualifier of the brief appears **on screen** somewhere in the
deck, as written (same number, same unit, same wording for names). Density is solved by
structure, hierarchy and step reveal, not by moving facts to notes and not by rounding or
summarising them away. Notes may repeat a fact; they may not be its only home.

## 5. Fact-coverage check

Before step 7 (and again before publishing), compare the brief to the deck. Every number of the
brief must be found in the deck's visible HTML:

```bash
grep -oE '[0-9]+([,.][0-9]+)?' brief.md | sort -u > /tmp/brief-numbers
sed 's/<aside class="notes">.*<\/aside>//' deck/index.html | sed 's/&#8239;/ /g; s/\xe2\x80\xaf/ /g' > /tmp/deck-visible
while read -r n; do grep -qF "$n" /tmp/deck-visible || echo "missing on screen: $n"; done < /tmp/brief-numbers
```
Numbers formatted differently in the deck (1240 → 1 240 splits into 1 and 240; 78.6 → 78,6)
show up as missing or match by accident:
check each one by hand. Do the same for names (people, sites, products) and dates. Numbers
filled in by JS (count-ups) must also be in the HTML as the final text.
