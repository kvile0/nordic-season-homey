'use strict';

const Homey = require('homey');
const net = require('net');

const PORT = 8899;
// Wi-Fi can drop the first connection packet, which is retried after about 1 s,
// so the probe must wait longer than that.
const PROBE_TIMEOUT_MS = 1500;

// Send one command frame and close the connection.
function sendPayload(ip, payload) {
  return new Promise((resolve, reject) => {
    const client = new net.Socket();
    client.setTimeout(3000);

    client.connect(PORT, ip, () => {
      client.write(payload, () => {
        setTimeout(() => {
          client.end();
          resolve();
        }, 150);
      });
    });

    client.on('timeout', () => {
      client.destroy();
      reject(new Error('Connection timed out'));
    });

    client.on('error', reject);
  });
}

// True if the controller accepts a TCP connection on its port.
function probe(ip) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let done = false;
    const finish = (ok) => {
      if (done) return;
      done = true;
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(PROBE_TIMEOUT_MS);
    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false));
    socket.once('error', () => finish(false));
    socket.connect(PORT, ip);
  });
}

class NordicSeasonApp extends Homey.App {
  async onInit() {
    this.log('Nordic Season app initialized');

    const setModeAction = this.homey.flow.getActionCard('set_mode');
    setModeAction.registerRunListener(async (args) => {
      await args.device.setMode(args.mode || '03');
      return true;
    });
  }

  // Send a mode command: '03' on, '00' off, '01' combi, '02' fade, '04' flashing.
  async sendMode(ip, mode) {
    const payload = Buffer.from(`55aa010701ff01${mode}ff`, 'hex');
    await sendPayload(ip, payload);
  }

  // Send a brightness level, 0x00 (lowest) to 0xff (full).
  async sendBrightness(ip, level) {
    const payload = Buffer.from(`55aa010301ff01${level.toString(16).padStart(2, '0')}ff`, 'hex');
    await sendPayload(ip, payload);
  }

  // Send a speed level, 0x00 (slowest) to 0xff (fastest).
  async sendSpeed(ip, level) {
    const payload = Buffer.from(`55aa010401ff01${level.toString(16).padStart(2, '0')}ff`, 'hex');
    await sendPayload(ip, payload);
  }

  // Used by the lights to check that the controller is reachable.
  async probeController(ip) {
    return probe(ip);
  }
}

module.exports = NordicSeasonApp;
