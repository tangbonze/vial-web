/* SPDX-License-Identifier: GPL-2.0-or-later */
const VialBluetooth = (() => {
    const SERVICE = "fe11a100-43dc-4c75-9946-82a12695d783";
    const REQUEST = "fe11a101-43dc-4c75-9946-82a12695d783";
    const RESPONSE = "fe11a102-43dc-4c75-9946-82a12695d783";
    const CHUNK_SIZE = 16;
    const PACKET_SIZE = 32;

    async function open(device, disconnected) {
        const server = await device.gatt.connect();
        let pending;
        let sequence = 0;

        function receive(event) {
            const frame = event.target.value;
            if (!pending || frame.byteLength !== 18 || frame.getUint8(0) !== sequence ||
                    frame.getUint8(1) !== pending.next) return;
            const chunk = new Uint8Array(frame.buffer, frame.byteOffset + 2, CHUNK_SIZE);
            pending.data.set(chunk, pending.next++ * CHUNK_SIZE);
            if (pending.next === 2) pending.resolve(pending.data);
        }

        function onDisconnect() {
            pending?.reject(new Error("Bluetooth keyboard disconnected."));
            disconnected();
        }

        try {
            const service = await server.getPrimaryService(SERVICE);
            const tx = await service.getCharacteristic(REQUEST);
            const rx = await service.getCharacteristic(RESPONSE);
            rx.addEventListener("characteristicvaluechanged", receive);
            await rx.startNotifications();
            device.addEventListener("gattserverdisconnected", onDisconnect);

            return {
                name: device.name || "Bluetooth keyboard",
                async exchange(message) {
                    if (!server.connected) throw new Error("Bluetooth keyboard disconnected.");
                    if (pending || message.length !== PACKET_SIZE) throw new Error("Invalid Vial request.");
                    sequence = (sequence + 1) & 255;
                    let timer;
                    const result = new Promise((resolve, reject) => {
                        pending = {resolve, reject, data: new Uint8Array(PACKET_SIZE), next: 0};
                        timer = setTimeout(() => reject(new Error("Bluetooth request timed out. Reconnect and read back the settings.")), 4000);
                    });
                    const write = async () => {
                        for (let index = 0; index < 2; index++) {
                            const frame = new Uint8Array(2 + CHUNK_SIZE);
                            frame[0] = sequence;
                            frame[1] = index;
                            frame.set(message.subarray(index * CHUNK_SIZE, (index + 1) * CHUNK_SIZE), 2);
                            await tx.writeValueWithResponse(frame);
                        }
                    };
                    try {
                        const [, reply] = await Promise.all([write(), result]);
                        return reply;
                    } catch (error) {
                        this.close();
                        throw error;
                    } finally {
                        clearTimeout(timer);
                        pending = undefined;
                    }
                },
                close() {
                    device.removeEventListener("gattserverdisconnected", onDisconnect);
                    rx.removeEventListener("characteristicvaluechanged", receive);
                    pending?.reject(new Error("Bluetooth keyboard disconnected."));
                    server.disconnect();
                },
            };
        } catch (error) {
            server.disconnect();
            throw error;
        }
    }

    return { open, SERVICE };
})();
if (typeof module === "object") module.exports = VialBluetooth;
