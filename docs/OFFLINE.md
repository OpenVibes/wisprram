# Offline dictation

When your server can't be reached, the app transcribes on your own computer. You hold the same key, speak, and the text appears. When the server answers again, the app goes back to it by itself.

This works in the app from version 0.3.0 on macOS, Windows and Linux. The server needs no update.

## What you get offline

| | With your server | Offline |
|---|---|---|
| Speech to text with punctuation | yes | yes |
| Languages | about 100 | 75: four come with the app, the others are downloads of 30 to 40 MB |
| "um", "uh" and spoken commands such as "new line" | yes | English only |
| AI cleanup, writing styles | yes | no ("very casual" still drops the last full stop) |
| Dictionary and snippets | yes | no |
| Command mode (edit the selection by voice) | yes | no |
| History | on the server | the last 200 on this computer, shown together with the server's list |
| Local archive | yes | yes |

Expect a few more wrong words than with the server's large model, above all in names and in noisy rooms.

## Settings, Offline

<img src="images/offline.png" alt="Settings, Offline: the switch, and English, Hindi and Tamil ready on this Mac" width="760">

- **Keep dictating without the server.** On by default. Switch it off to get an error instead, as before 0.3.0.
- **Languages on this computer.** English is ready after installing. Spanish, Italian and Portuguese come with it: add them without a download. Any other language is downloaded once, checked against a known SHA-256 and kept in the app's data folder.
- With several languages, the app hears which one you are speaking. It only picks between the languages on your list. When it isn't sure, it uses the first one, marked "Main".
- A fixed **spoken language** in Style also counts offline. If that language isn't on your computer yet, the Offline settings offer the download.

You can also use the app with no server at all: choose "Continue without a server" during setup.

## When does it switch?

- The app knows the server is away (it asks every 10 seconds): your recording goes straight to the model on your computer.
- The server looks fine but stops answering during a dictation: the app asks it for a sign of life every 3 seconds. If none comes, the same recording is transcribed on your computer. You don't have to repeat it.
- The server answers with an error: also the same recording, on your computer.
- The server is slow but alive (for example loading its model): the app waits for it, as before.

The pill says "on this Mac" or "on this computer" after such a dictation, and History marks it "Offline".

## Privacy

Offline dictation runs inside the app. No audio or text leaves your computer. The only network request is the download of a language you ask for, from [Hugging Face](https://huggingface.co/TelegramMessenger/TinyASR). It contains nothing about you beyond what every download shows (your IP address).

## How it is built

- The engine is [tinyasr](https://github.com/dkaraush/tinyasr) (Apache-2.0), a small speech recogniser in Rust, compiled to WebAssembly: `client/resources/offline/tinyasr.wasm`. One file runs on every platform, so there are no native modules to build. `scripts/build-tinyasr.sh` rebuilds it from the pinned source.
- It runs in a worker thread (`client/src/main/offline/`). The model is loaded when you press the key and the server is away, and dropped after five idle minutes. While loaded it needs about 130 MB of memory.
- The overlay window decodes the recording to 16 kHz mono, so no audio library is needed.
- `client/src/shared/offline-catalog.ts` lists every language file with its size and SHA-256, at a fixed revision.
- `npm run models` fetches the files that ship inside the installers (about 45 MB unpacked). The build scripts call it.

## Licences

tinyasr and its models: [Apache License 2.0](../client/resources/offline/LICENSE-tinyasr.txt). Speech detection: [Silero VAD](https://github.com/snakers4/silero-vad), MIT.
