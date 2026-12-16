const assert = require("node:assert/strict");
const { test } = require("node:test");
const { create } = require("../src/demo.js");

function open() {
    const demo = create(Uint8Array.from([1, 2, 3, 4]));
    return {
        ...demo,
        packet(...data) { return [...demo.exchange(Uint8Array.from([...data, ...Array(32 - data.length).fill(0)]))]; },
    };
}

test("reports Vial capabilities and the layout", () => {
    const demo = open();
    assert.deepEqual(demo.packet(254, 0).slice(0, 4), [6, 0, 0, 0]);
    assert.equal(demo.packet(254, 1)[0], 4);
    assert.deepEqual(demo.packet(254, 2).slice(0, 4), [1, 2, 3, 4]);
    assert.equal(demo.packet(0x11)[1], 4);
    assert.deepEqual(demo.packet(254, 13, 0).slice(0, 4), [8, 8, 8, 0]);
});

test("round-trips edits to the keymap, encoder, presets, lighting and QMK settings", () => {
    const demo = open();
    demo.packet(0x05, 2, 3, 4, 0, 0x10);
    assert.deepEqual(demo.packet(0x04, 2, 3, 4).slice(4, 6), [0, 0x10]);
    demo.packet(254, 4, 0, 0, 1, 0, 77);
    assert.deepEqual(demo.packet(254, 3, 0, 0).slice(2, 4), [0, 77]);
    demo.packet(3, 2, 1, 2, 3, 4);
    assert.deepEqual(demo.packet(2, 2).slice(2, 6), [1, 2, 3, 4]);
    demo.packet(7, 0x83, 22, 222);
    assert.deepEqual(demo.packet(8, 0x83).slice(2, 4), [22, 222]);
    demo.packet(254, 11, 2, 0, 80, 0);
    assert.deepEqual(demo.packet(254, 10, 2, 0).slice(0, 3), [0, 80, 0]);
    assert.notEqual(open().packet(0x04, 2, 3, 4)[5], 0x10);
});

test("round-trips dynamic entries and tests a simulated switch", () => {
    const demo = open();
    for (const op of [2, 4, 6]) {
        demo.packet(254, 13, op, 0, 27, 0);
        assert.deepEqual(demo.packet(254, 13, op - 1, 0).slice(0, 3), [0, 27, 0]);
    }
    demo.packet(254, 6);
    demo.packet(254, 7);
    demo.packet(15, 0, 0, 1, 65);
    assert.equal(demo.packet(14, 0, 0, 1)[4], 65);
    demo.packet(2, 3);
    demo.matrixKey("Escape", true);
    assert.equal(demo.packet(2, 3)[2], 1);
    demo.matrixKey("Escape", false);
    assert.equal(demo.packet(2, 3)[2], 0);
});
