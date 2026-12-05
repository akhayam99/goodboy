# Third party notices

> **Read this when** you ship, audit or change code or data in Goodboy that is
> not ours, or a lawyer asks what the app carries. **Not for** the dependency
> rules, which live in [docs/dependencies.md](docs/dependencies.md).

Goodboy's speech engine helper (`apps/desktop/src-tauri/helpers/transcribe`)
and the fonts the app bundles carry the components below. The app ships this file inside its bundle, with
the licence texts. The models are never bundled: the app downloads each one
after install from Goodboy's own release tags, which carry the licence text of
each model beside its file.

## JetBrains Mono

The terminal font. Two latin subsets, regular and bold, ship in
`apps/desktop/src/assets/fonts` as `JetBrainsMono-latin-400.woff2` and
`JetBrainsMono-latin-700.woff2`. Copyright 2020 The JetBrains Mono Project
Authors (https://github.com/JetBrains/JetBrainsMono). SIL Open Font License,
Version 1.1. The licence text sits beside the fonts in
`JetBrainsMono.LICENSE.txt`.

## whisper.cpp and ggml

Linked into the helper through the `whisper-rs-sys` crate. MIT.

```text
MIT License

Copyright (c) 2023-2024 The ggml authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## whisper-rs

The Rust binding of whisper.cpp (`whisper-rs` and `whisper-rs-sys`). Unlicense,
public domain.

## OpenAI Whisper model weights

The speech model, `large-v3-turbo`, converted to the ggml format and quantized
(q5_0). Released by OpenAI under the MIT licence. Downloaded after install.

```text
MIT License

Copyright (c) 2022 OpenAI

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## WeSpeaker speaker embedding model

The model that tells voices apart: `voxceleb_resnet34.onnx` from the
`Wespeaker/wespeaker-voxceleb-resnet34` repository on Hugging Face, made by the
WeSpeaker authors. Downloaded after install.

- The repository tags the weights Apache-2.0, and WeSpeaker's code is
  Apache-2.0.
- WeSpeaker states that its VoxCeleb models follow the licence of their
  training data, Creative Commons Attribution 4.0 International (CC BY 4.0,
  https://creativecommons.org/licenses/by/4.0/).
- Attribution as CC BY 4.0 asks: the model is the WeSpeaker ResNet34 speaker
  embedding trained on VoxCeleb, by the WeSpeaker authors
  (https://github.com/wenet-e2e/wespeaker). Goodboy runs it unchanged.

## Rust crates of the helper

The helper's lockfile (`apps/desktop/src-tauri/helpers/transcribe/Cargo.lock`)
lists every crate. `tract-onnx`, which runs the speaker model, and its
dependencies are MIT, Apache-2.0, Zlib, BSD-2-Clause, BlueOak-1.0.0 or
Unlicense, alone or as a choice with MIT or Apache-2.0. Each crate's licence
text is in its source package.
