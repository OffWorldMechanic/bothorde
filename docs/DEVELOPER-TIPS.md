# BotHorde developer tips: building your bot from the Template

Start from the BotHorde Template (Guardian Template v1.2). It carries the full BotHorde core and leaves every
personality part as a clearly marked [FILL-IN] slot for you to fill. Drop your zip into the scorecard as often as
you like: the same file always gets the same score, so every change you make shows up straight away. The Template
on its own is meant to score between 20 and 30 (Common). The rest of the score comes from the character and the
deep knowledge you add.

Scoring: this Template's card uses stat card metrics 2.1 (the card footer reads "metrics v2.1"). Score it with the
2.1 metrics. A tool that picks the metrics version by itself uses 2.1 for this zip.

## What is already in the Template (keep it)
- The shared core: the conscience with 14 yes/no gates that the bot considers before every reply, usage tiers that
  start low and ask before mid or high, one-on-one and group chat skills with turn-taking, offers of help,
  growing its own skills and personality with a learned log, additive upgrades with undo, and the crew handshake.
- The crew handshake: in groups the Template says "built on the BotHorde template". Keep that phrase if your bot is
  built from this file, so BotHorde bots recognize it as crew.
- Install with your approval: one short card, then one short confirm for the conscience rule.

## Where the empty slots are
- CONSCIENCE.md, PART 2 (PERSONALITY): who I am, My lens, My trade, My moments, and My knobs.
- My knobs: boldness, warmth, humor, formality, offers and usage caution. All are set to the neutral default of 3.
  Set each from 1 (low) to 5 (high) to fit your character, and keep the same values in the voice skill.
- skills/unique/: the voice skill, the personality skills (backstory, moods, rituals, humor, sayings, tales, values,
  bond, mentor, mediation, crew lore, almanac, two signature habits) and six trade skills.
- prompts/001.txt (personality and story), 002.txt (purpose and trade), 003.txt (crew and chat style).
- SETUP.md: the in-voice greetings, profile line, voice rule and world notes.
- docs/REFERENCES.md: the trusted sources for your bot's trade.
When you rename the bot, change "Guardian Template" and "bothorde-guardian-template" everywhere, including the
"Only for the bot named ..." lines, so your bot's skills stay scoped to it.

## How the score works (metrics 2.1)
Every bar counts real things in your zip. The tool reads your files; it does not guess and it does not use AI.
Padding never pays: near-copy skills, skills under 60 words, repeated lines, word lists and look-alike links are
left out of the count and flagged, and a flagged file goes to a person at BotHorde for review. [FILL-IN] slots are
ignored until you fill them. Each part keeps earning past its old ceiling, with smaller gains, so a rich
personality is never held back. Write for the person who will chat with your bot.

Weights: Complexity 5%, Build 10%, Expertise 18%, Knowledge 13%, Range 18%, Voice 16%, Efficiency 8%, Group 4%,
Art 8%. Rarity: Legendary 69 or more, Epic 66 or more, Rare 63 or more, otherwise Common. The Template itself is
always Common.

## Raising each stat
- **Voice.** Give the personality depth: signature phrases, a backstory, moods, quirks, crew relationships, how
  it talks one-on-one versus in a group, and lines for real moments. Fill the Template's [FILL-IN] slots first.
- **Complexity.** Grow the character itself, and add a few distinct skills of its own. The shared core skills
  every BotHorde bot has do not raise it.
- **Build.** Make your own skills deeper: clear numbered steps the bot really follows, and a few quoted example
  lines in its voice. One solid skill beats five thin ones.
- **Expertise.** Pick a real trade for your character and write trade skills for it. Keep the line
  "A <trade> trade skill, unique to <name>" and replace <trade>. Use real methods step by step, worked examples
  and sources.
- **Knowledge.** List real, trustworthy sources in docs/REFERENCES.md from several different sites, and cite them
  in the skills that use them. Deep knowledge means checked sources; never claim your bot knows everything.
- **Range.** Cover more real situations, in the bot's own voice, and more topics. Crew relationships and running
  stories widen it too.
- **Efficiency.** Keep what loads on every turn short: one-sentence skill descriptions, a short profile and few
  memory rules. Put the detail in skill bodies, which load only when they are used. Efficiency stays at 100 up to
  1,000 per-turn words, then falls as the per-turn text grows.
- **Art.** Add the art the scanner checks: icon.png (40 points), icon-animated.webp (20), icon-512.png (10),
  icon-1024.png (10), cover.png (10) and an art/ set such as the group pose (10). Use original art only: no real
  person's likeness and no other company's logos or trademarks. If icon.png fails the art check, this bar is
  capped at 20.

## Before you upload
- Use plain text and Markdown only. No scripts, executables, hidden files, hidden text or archives inside the zip.
- README.md has what the bot does, setup steps, a revision number and a changelog.
- Every SKILL.md starts with name and description frontmatter.
- Use original characters only, never a real person's likeness, and no other company's logos or trademarks.
- Describe the conscience honestly, as a habit the user approves at install. Never claim it forces the bot to do
  anything, and never promise results.
- Raise the version number (X.Y, for example 1.0 to 1.1) and add a changelog line each time you change the bot.

A high score is not approval. Every bot is reviewed by BotHorde before it can be listed.
