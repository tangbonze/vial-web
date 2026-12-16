/* SPDX-License-Identifier: GPL-2.0-or-later */
const KeyballDemo = (() => {
    const ROWS = 10;
    const COLS = 8;
    const LAYERS = 4;
    const ENTRIES = 8;
    const colOrder = [0, 1, 2, 4, 5, 6];
    const settingsDefaults = [[1, [0]], [2, [50, 0]], [5, [0]], [6, [232, 3]], [18, [10, 0]], [21, [0, 0, 0, 0]]];
    const physical = [
        ["Escape", "Digit1", "Digit2", "Digit3", "Digit4", "Digit5"],
        ["Tab", "KeyQ", "KeyW", "KeyE", "KeyR", "KeyT"],
        ["ControlLeft", "KeyA", "KeyS", "KeyD", "KeyF", "KeyG"],
        ["ShiftLeft", "KeyZ", "KeyX", "KeyC", "KeyV", "KeyB"],
        ["MetaLeft", "AltLeft", "Space", "BracketLeft", "BracketRight", "Home"],
        ["Backspace", "Digit0", "Digit9", "Digit8", "Digit7", "Digit6"],
        ["Backslash", "KeyP", "KeyO", "KeyI", "KeyU", "KeyY"],
        ["Quote", "Semicolon", "KeyL", "KeyK", "KeyJ", "KeyH"],
        ["ShiftRight", "Slash", "Period", "Comma", "KeyM", "KeyN"],
        ["ControlRight", "AltRight", "Enter", "ArrowLeft", "ArrowDown", "ArrowUp"],
    ];
    const base = [
        [41,30,31,32,33,34], [43,20,26,8,21,23], [224,4,22,7,9,10], [225,29,27,6,25,5], [227,226,44,0x5221,0x5222,74],
        [42,39,38,37,36,35], [49,19,18,12,24,28], [52,51,15,14,13,11], [229,56,55,54,16,17], [228,230,40,80,81,82],
    ];

    function create(definition) {
        const buffer = new Uint8Array(2 * ROWS * COLS * LAYERS);
        const keys = new DataView(buffer.buffer);
        const position = (layer, row, column) => 2 * ((layer * ROWS + row) * COLS + column);
        const matrixCodes = new Map();
        const pressed = new Set();
        const macro = new Uint8Array(1024);
        const encoders = Array.from({length: LAYERS}, () => [0xA9, 0xAA]);
        const dynamic = Array.from({length: 3}, () =>
            Array.from({length: ENTRIES}, () => new Uint8Array(10)));
        const lighting = new Map([[0x80, [128]], [0x81, [1]], [0x82, [128]], [0x83, [120, 255]]]);
        let settings = new Map(settingsDefaults);
        let layout = 1 << 24; // Right trackball in Ball availability, followed by 24 preset bits
        let unlocked = false;
        let unlocking = false;
        let matrixActive = false;

        function resetKeys() {
            buffer.fill(0);
            for (let row = 0; row < ROWS; row++) {
                colOrder.forEach((col, index) => {
                    keys.setUint16(position(0, row, col), base[row][index]);
                    for (let layer = 1; layer < LAYERS; layer++) keys.setUint16(position(layer, row, col), 1);
                });
            }
        }

        for (let row = 0; row < ROWS; row++) {
            colOrder.forEach((col, index) => matrixCodes.set(physical[row][index], row * COLS + col));
        }
        resetKeys();
        macro.set(new TextEncoder().encode("Hello from Keyball61!"));
        dynamic[0][0].set([41, 0, 43, 0, 40, 0, 0, 0, 200, 0]);
        dynamic[1][0].set([13, 0, 14, 0, 0, 0, 0, 0, 41, 0]);

        function exchange(packet) {
            const reply = packet.slice();
            const input = new DataView(packet.buffer, packet.byteOffset);
            const output = new DataView(reply.buffer);
            const field = (offset) => input.getUint16(offset);
            const bufferRead = (storage) => reply.set(storage.subarray(field(1), field(1) + packet[3]), 4);
            const bufferWrite = (storage) => {
                const start = field(1);
                if (start < storage.length) storage.set(packet.subarray(4, 4 + Math.min(packet[3], storage.length - start)), start);
            };

            switch (packet[0]) {
            case 0x01: output.setUint16(1, 9); break;
            case 0x02:
                if (packet[1] === 2) output.setUint32(2, layout);
                if (packet[1] === 3) {
                    reply.fill(0, 2);
                    if (unlocked) {
                        matrixActive = true;
                        for (const key of pressed) reply[2 + Math.floor(key / COLS)] |= 1 << (key % COLS);
                    }
                }
                break;
            case 0x03: if (packet[1] === 2) layout = input.getUint32(2); break;
            case 0x04: output.setUint16(4, keys.getUint16(position(packet[1], packet[2], packet[3]))); break;
            case 0x05: keys.setUint16(position(packet[1], packet[2], packet[3]), field(4)); break;
            case 0x06: resetKeys(); break;
            case 0x07: lighting.set(packet[1], Array.from(packet.slice(2, packet[1] === 0x83 ? 4 : 3))); break;
            case 0x08: reply.set(lighting.get(packet[1]) || [0], 2); break;
            case 0x09: break;
            case 0x0B: break; // Bootloader requests never act on hardware in the demo.
            case 0x0C: reply[1] = 16; break;
            case 0x0D: output.setUint16(1, macro.length); break;
            case 0x0E: bufferRead(macro); break;
            case 0x0F: if (unlocked) bufferWrite(macro); break;
            case 0x10: if (unlocked) macro.fill(0); break;
            case 0x11: reply[1] = LAYERS; break;
            case 0x12: bufferRead(buffer); break;
            case 0x13: bufferWrite(buffer); break;
            case 0xFE:
                switch (packet[1]) {
                case 0:
                    reply.fill(0);
                    output.setUint32(0, 6, true);
                    reply.set([0x5E, 0xE2, 0x41, 0x83, 0xD0, 0xDE, 0x61, 0x27], 4);
                    break;
                case 1: output.setUint32(0, definition.length, true); break;
                case 2: {
                    const start = input.getUint32(2, true) * 32;
                    reply.fill(0);
                    reply.set(definition.subarray(start, start + 32));
                    break;
                }
                case 3:
                    output.setUint16(0, encoders[packet[2]][0]);
                    output.setUint16(2, encoders[packet[2]][1]);
                    break;
                case 4: encoders[packet[2]][packet[4]] = field(5); break;
                case 5:
                    reply.fill(0xff);
                    reply.set([+unlocked, +unlocking, 0, 0, 0, 1]); break;
                case 6: unlocking = true; break;
                case 7:
                    unlocked = true;
                    unlocking = false;
                    reply.set([1, 0, 0]); break;
                case 8: unlocked = unlocking = matrixActive = false; break;
                case 9: {
                    const minimum = input.getUint16(2, true);
                    reply.fill(0xff);
                    [...settings.keys()].filter(id => id > minimum).forEach((id, index) =>
                        output.setUint16(index * 2, id, true));
                    break;
                }
                case 10: {
                    const value = settings.get(input.getUint16(2, true));
                    reply[0] = value ? 0 : 1;
                    if (value) reply.set(value, 1);
                    break;
                }
                case 11: {
                    const id = input.getUint16(2, true);
                    const value = settings.get(id);
                    reply[0] = value ? 0 : 1;
                    if (value) settings.set(id, Array.from(packet.slice(4, 4 + value.length)));
                    break;
                }
                case 12: settings = new Map(settingsDefaults); break;
                case 13: {
                    const op = packet[2];
                    reply.fill(0);
                    if (op === 0) {
                        reply.set([ENTRIES, ENTRIES, ENTRIES, 0]);
                        break;
                    }
                    const entry = dynamic[Math.floor((op - 1) / 2)]?.[packet[3]];
                    reply[0] = entry ? 0 : 1;
                    if (entry && op % 2) reply.set(entry, 1);
                    else if (entry) entry.set(packet.subarray(4, 14));
                    break;
                }
                default: reply[0] = 0xff;
                }
                break;
            default: reply[0] = 0xff;
            }

            return reply;
        }

        function matrixKey(code, down) {
            const key = matrixCodes.get(code);
            if (key === undefined || (down && !matrixActive)) return;
            if (down) pressed.add(key);
            else pressed.delete(key);
        }

        return {
            kind: "demo", name: "Keyball61 Demo", exchange, matrixKey,
            releaseKeys: () => pressed.clear(),
        };
    }

    return {create};
})();
if (typeof module === "object") module.exports = KeyballDemo;
