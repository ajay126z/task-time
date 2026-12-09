# Third-party notices

These notices cover third-party material retained in TaskTime's source and distributable plugin. The build embeds this file in `main.js`, so notices remain present when only the standard plugin files are installed.

## Cloock — retained adapted code

Source: https://github.com/aykutkardas/cloock
License: https://github.com/aykutkardas/cloock/blob/main/LICENSE

Retained portions include the empty-time filling and AM/PM splitting helpers in `src/domain/plan.ts`, adapted clock rendering/geometry in `src/ui/calendar/dial.ts`, and the palette in `src/domain/colors.ts`. This attribution concerns those retained portions, not TaskTime's entire current data model or UI.

MIT License

Copyright (c) 2026 Aykut Kardas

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

## obsidian-daily-notes-interface 0.9.5 — bundled dependency

Source: https://github.com/liamcain/obsidian-daily-notes-interface
License text: `node_modules/obsidian-daily-notes-interface/LICENSE`

The Daily/Periodic Notes integration bundles code from this package into `main.js`.

MIT License

Copyright (c) 2021 Liam Cain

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

## Distribution scope

The production esbuild dependency audit identifies `obsidian-daily-notes-interface/dist/index.mjs` as the only dependency input included in the plugin bundle. Obsidian APIs are external and provided by the host. Build/test tools and `tslib` are not included in this bundle; their installed-package licenses remain with their packages. Recheck this scope when dependencies or build settings change.
