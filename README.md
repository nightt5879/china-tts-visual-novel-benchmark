# China TTS Visual Novel Benchmark

[简体中文](README.zh-CN.md) · English

An open, playable blind-listening benchmark for commercial Chinese text-to-speech APIs, specialized for visual novels, narrative games, audio drama, and character-driven applications.

**[Launch the online benchmark](https://nightt5879.github.io/china-tts-visual-novel-benchmark/)**

**[New: community top-three finalists round](https://nightt5879.github.io/china-tts-visual-novel-benchmark/finalists.html)** — Xiaomi MiMo, Doubao, and StepAudio compete again across 16 new scenes and 48 new clips. Each platform receives a carefully adapted prompt through its officially documented control surface. The finalists round has its own community leaderboard, local personal ranking, stable A–C shuffle, and scene-by-scene reveal.

Unlike generic TTS demos, this project asks a production question: can a model make a character feel alive? The benchmark covers restrained confession, controlled threat, grief, urgent protection, playful rivalry, and noir narration. Every scene uses a concrete director prompt and gender-matched voices.

## What is included

- 8 commercial APIs available to developers in China
- 6 visual-novel scenes: three female and three male roles
- 48 real API-generated audio samples
- A stable, independently shuffled anonymous A–H order for every visitor and scene
- Mandatory top-three voting per scene
- A public 3/2/1 community leaderboard visible immediately, plus a personal leaderboard after completion
- Post-test scene-by-scene reveal with the selected provider, model, anonymous letter, and replayable audio
- Post-test community highlights for the most-awarded clips and representative work from leading models
- Generation latency hidden during blind listening to avoid quality-by-latency guessing
- Pricing cards, normalized cost bars, billing caveats, and official sources
- Local personal voting with JSON export
- Optional anonymous community totals: participant count, valid scene ballots, and a 3/2/1 leaderboard

## Providers tested

| Provider | Model / capability | Direction control used in this run |
|---|---|---|
| MiniMax | Speech 2.8 HD | matched voice + emotion enum |
| Volcengine / Doubao | TTS 2.0 Expressive | `context_texts` director prompt |
| Xiaomi MiMo | MiMo V2.5 TTS | natural-language instruction |
| StepFun | StepAudio 2.5 TTS | global instruction |
| Alibaba Model Studio | Qwen3-TTS Instruct Flash | instructions + prompt optimization |
| Tencent Cloud | Super-Natural TTS voice | matched role voice + base prosody |
| Baidu AI Cloud | large-model voice library | matched voice + emotion label |
| iFlytek | Super-Human TTS | matched role voice + oral/prosody settings |

This benchmark compares the practical product surface, not only model weights. Voice libraries, API ergonomics, prompt support, billing, and latency are all part of the actual developer experience.

## Run locally

The easiest path is to download the repository and open `docs/index.html`. Open `docs/finalists.html` for the top-three second round. No server is required.

To regenerate audio with your own accounts:

```bash
npm install
cp .env.example .env.local
# Fill .env.local locally. Never commit it.
npm run generate
npm run generate:finalists
npm run build:site
npm run check
```

Windows users can double-click `配置API密钥.cmd`, then `生成视觉小说盲测.cmd`.

## Community voting

The hosted version can submit each scene's top three anonymously to a shared leaderboard. The latest submission from the same browser and scene replaces its previous ballot. Community results are visible immediately; each browser receives its own stable shuffle, so the model ranking does not reveal the identity of the current audio choices. After all six scenes, the site reveals the listener's choices scene by scene and unlocks replayable community highlights.

The feature does not collect names, accounts, IP addresses, or browser fingerprints. A random UUID is stored only in browser `localStorage`. Because voting is open and requires no login, it cannot fully prevent deliberate ballot manipulation; treat the result as a community signal, not rigorous statistics.

Maintainers can connect a Supabase Free Plan project using the [five-minute Chinese setup guide](community/SETUP.zh-CN.md). After running the database SQL, Windows users can double-click `配置社区投票.cmd` to configure GitHub Pages.

## Benchmark method

Each scene defines:

1. role, age range, and gender;
2. identical spoken text;
3. a director prompt describing subtext, breath, pauses, emotional arc, and forbidden failure modes;
4. the closest available gender-matched stock voice for each provider.

Natural-language direction is passed only where the tested API supports it. Other providers receive the closest available emotion tag or prosody settings. The website discloses this distinction instead of pretending that all APIs expose identical controls.

Anonymous letters are shuffled with browser cryptographic randomness, stored locally, and kept stable across reloads. Different visitors therefore normally see different letters for the same provider. A listener awards first, second, and third place; the final ranking uses 3, 2, and 1 point respectively. Votes and shuffle orders remain in browser `localStorage` and can be exported as JSON.

## Pricing notes

Pricing changes frequently and uses incompatible billing units. The site stores a dated snapshot and links to official sources. Character prices are normalized where reasonable; request-based or promotional pricing is explicitly labeled as an estimate. Do not use the chart as a procurement quote.

Xiaomi currently lists MiMo V2.5 TTS as free for a limited time and has not published a permanent TTS rate. The site labels `CNY 1.5–3.5 / 10k characters` as a non-official forecast and uses only the CNY 2.5 midpoint in the bar chart. The range is informed by public mainland-China prices for Qwen3-TTS, MiniMax Speech, and Tencent large-model voices; it is not a Xiaomi commitment.

## Repository structure

```text
benchmark/   scene scripts, prompts, provider and price metadata
community/   community-vote SQL and setup guide
runner/      API adapters and batch generation orchestration
scripts/     local credential setup, site builder, public safety check
docs/        static GitHub Pages site and generated audio
web/         community leaderboard front-end source
```

## Responsible use

- Do not clone or imitate a real person's voice without permission.
- Follow each provider's terms, disclosure requirements, and applicable law.
- Never commit credentials or private samples.
- AI-generated audio may contain errors and should be reviewed before production use.

## Contributing

Corrections and new providers are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) and run `npm run check` before opening a pull request.

## License

Code and benchmark metadata are available under the [MIT License](LICENSE). Generated audio remains subject to the relevant providers' terms and should be treated as benchmark material, not as a standalone voice asset library.
