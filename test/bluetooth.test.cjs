const assert = require("node:assert/strict");
const { test } = require("node:test");
const { open, SERVICE } = require("../src/bluetooth.js");

function mockDevice(write) {
    const response = new EventTarget();
    response.startNotifications = async () => {};
    function notify(frame) {
        response.value = new DataView(Uint8Array.from(frame).buffer);
        response.dispatchEvent(new Event("characteristicvaluechanged"));
    }
    const device = new EventTarget();
    device.gatt = {
        connected: true,
        connect: async () => device.gatt,
        disconnect: () => { device.gatt.connected = false; },
        getPrimaryService: async (uuid) => {
            assert.equal(uuid, SERVICE);
            return { getCharacteristic: async (id) => id.startsWith("fe11a101")
                ? {writeValueWithResponse: (frame) => write(frame, notify)}
                : response };
        },
    };
    return device;
}

test("writes both chunks and reassembles only the matching response", async () => {
    const outbound = [];
    const device = mockDevice(async (frame, notify) => {
        outbound.push([...frame]);
        if (frame[1] === 1) {
            notify([0, 0, ...Array(16).fill(99)]);
            notify([1, 0, ...Array(16).fill(1)]);
            notify([1, 0, ...Array(16).fill(99)]);
            notify([1, 1, ...Array(16).fill(2)]);
        }
    });
    const transport = await open(device, () => {});
    const reply = await transport.exchange(Uint8Array.from({length: 32}, (_, index) => index));
    assert.deepEqual(outbound, [[1, 0, ...Array.from({length: 16}, (_, i) => i)],
        [1, 1, ...Array.from({length: 16}, (_, i) => i + 16)]]);
    assert.deepEqual([...reply], [...Array(16).fill(1), ...Array(16).fill(2)]);
});

test("a failed write closes the connection without replaying it", async () => {
    let attempts = 0;
    const device = mockDevice(async () => { attempts++; throw new Error("write failed"); });
    const transport = await open(device, () => {});
    await assert.rejects(transport.exchange(new Uint8Array(32)), /write failed/);
    assert.equal(attempts, 1);
    assert.equal(device.gatt.connected, false);
});
