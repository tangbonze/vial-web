# vial-web

## Building

```
git clone https://github.com/vial-kb/vial-web.git
cd vial-web
git clone https://github.com/vial-kb/vial-gui.git
git clone https://github.com/vial-kb/via-keymap-precompiled.git
./fetch-emsdk.sh
./fetch-deps.sh
./build-deps.sh
cd src
./build.sh
```

## Vial+ Web

The hosted build at [tangbonze.github.io/vial-web](https://tangbonze.github.io/vial-web/)
supports USB via WebHID and zmk-vial's custom Bluetooth service via Web Bluetooth.
Enable `CONFIG_FT_VIAL_BLE=y` on the keyboard's main controller for Bluetooth configuration.
Use Chrome or Edge where the corresponding browser API is available. If the keyboard is absent
from the browser's Bluetooth chooser, put it in advertising mode and try again. The Vial+
desktop app is available for computers without Web Bluetooth.

The Pages workflow stages the checksum-pinned upstream WebAssembly runtime and hosts all
assets on the same origin. The Vial+ connection and theme changes live in this repository.
The pinned runtime corresponds to [Vial GUI e42622c](https://github.com/vial-kb/vial-gui/tree/e42622c352b69eff523a467718db487ab9c9cbf2)
and [Vial Web 3749f8d](https://github.com/vial-kb/vial-web/tree/3749f8dabc6d186f9b17cb75eed64e6bf0e23e16).
The source-build instructions above are also available for rebuilding the editor.
