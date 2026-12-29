# Third-party notices

The locally owned Button primitive follows the **shadcn-svelte** button pattern.
Source: https://github.com/huntabyte/shadcn-svelte (MIT).

MIT License — Copyright (c) 2023 huntabyte.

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

Other installed packages retain their own license files in `node_modules`.
Papa Parse 5.7.2 (MIT) is used for CSV parsing; official documentation:
https://www.papaparse.com/docs. Its license is included with the installed package.
`gan-web-bluetooth` 3.0.2 (MIT, Copyright (c) Andy Fedotov,
https://github.com/afedotov/gan-web-bluetooth) and its runtime dependencies
`aes-js` 3.1.2 (MIT) and `rxjs` 7.8.2 (Apache-2.0) are lazy-loaded for optional
Web Bluetooth GAN smart-cube connectivity.
No remote fonts, runtime CDNs, or third-party image assets are loaded.

## Cat Cursor Pet engine

Based on [Cat Desktop Pet by thanhphu3495-hub](https://github.com/thanhphu3495-hub/cat-Desktop-pet).
Adapted for Cubision. Upstream source revision:
[`6c99783f101ed3f4215676854a6ba6937040a27b`](https://github.com/thanhphu3495-hub/cat-Desktop-pet/tree/6c99783f101ed3f4215676854a6ba6937040a27b).

The four engine modules (`pose.js`, `rig.js`, `clips.js`, and `controller.js`
from upstream's `www/engine/`) were ported to ESM in the local CatCursor project.
Cubision copies that port unchanged into `src/features/cat-pet/vendor/`. Cubision
adapts the playground's canvas and laser adapters for a viewport overlay, uses
TypeScript declarations, adds localized settings, and connects visibility and
reduced motion to app preferences and Timer/Battle activity. The engine still
loads only when enabled on a device with a fine pointer.

The upstream repository distributes its software under the
[MIT License](https://github.com/thanhphu3495-hub/cat-Desktop-pet/blob/main/LICENSE)
with **Copyright (c) 2026 thanhphu3495-hub**. The unchanged license and copyright
notice ship at [`/licenses/cat-cursor-pet-MIT.txt`](public/licenses/cat-cursor-pet-MIT.txt)
and [`/third-party/cat-desktop-pet-LICENSE.txt`](public/third-party/cat-desktop-pet-LICENSE.txt)
(the path referenced by the vendor headers). The build retains legal comments
and precaches both files. The full text is also readable offline from
Settings → About → Third-party Licenses once the PWA is ready. This notice is
not a license for Cubision as a whole or a claim that Cubision owns the engine.

**Rights not verified.** CatCursor's license audit (28/12/2026) found data and
parameter clusters in all four modules that match the public Playground bundle linked
from Bitan's [catcursor.space](https://www.catcursor.space/), which reserves rights to
its code, artwork and animation. The repository's MIT notice does not prove a right to
license those parts. Keeping the notice here does not confirm commercial use rights and
does not imply any affiliation with or endorsement by Bitan. Clarify rights before a
public or commercial release.
Appearance integration: Cubision now exposes the 12 COATS already present in the unchanged rig.js from the revision above. Colors, patterns and morphs remain upstream implementation; no additional artwork, external assets or dependencies were imported. Local CatCursor was read-only reference and its rig.js matches Cubision byte-for-byte. The upstream MIT scope and unresolved provenance warning above remain unchanged; touch devices are now supported as well.
