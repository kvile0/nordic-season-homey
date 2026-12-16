'use strict';

const Homey = require('homey');

// Modes sent to the controller. '00' is off and is only used for on/off.
const DEFAULT_MODE = '03';

class ControllerDevice extends Homey.Device {
  async onInit() {
    this.ip = this.getSetting('ip') || this.getStoreValue('ip') || null;
    this.log(`Device init: id=${this.getData().id} ip=${this.ip}`);

    this.registerCapabilityListener('onoff', async (on) => {
      // Turning on uses the Mode picked on the device; off sends '00'.
      if (on) {
        await this.setMode(this.getCapabilityValue('nordic_mode') || DEFAULT_MODE);
      } else {
        await this.setMode('00');
      }
    });

    this.registerCapabilityListener('nordic_mode', async (mode) => {
      await this.setMode(mode);
    });

    await this.checkAvailability();
    this.checkTimer = this.homey.setInterval(() => this.checkAvailability(), 60 * 1000);
  }

  // Send a mode to the controller and keep the on/off and Mode state in step with it.
  async setMode(mode) {
    if (!this.ip) throw new Error('Controller address unknown. Set the IP address in device settings.');
    await this.homey.app.sendMode(this.ip, mode);

    // Only update the state after the command was sent, so the tile reflects what was sent.
    await this.setCapabilityValue('onoff', mode !== '00');
    if (mode !== '00') await this.setCapabilityValue('nordic_mode', mode);
  }

  // Homey tells us when the controller is found or gets a new address.
  async onDiscoveryResult(discoveryResult) {
    this.log(`Discovery result: ${discoveryResult.address}`);
    this.setIp(discoveryResult.address);
    await this.checkAvailability();
  }

  async onDiscoveryAvailable(discoveryResult) {
    this.log(`Discovery available: ${discoveryResult.address}`);
    this.setIp(discoveryResult.address);
    await this.checkAvailability();
  }

  async onDiscoveryAddressChanged(discoveryResult) {
    this.log(`Discovery address changed: ${discoveryResult.address}`);
    this.setIp(discoveryResult.address);
    await this.checkAvailability();
  }

  // A manually set IP in settings always wins over discovery.
  setIp(ip) {
    if (this.getSetting('ip')) return;
    this.ip = ip;
    this.setStoreValue('ip', ip).catch((err) => this.error('Could not store IP:', err));
  }

  // The IP setting was changed by the user.
  async onSettings({ newSettings, changedKeys }) {
    if (changedKeys.includes('ip')) {
      this.ip = newSettings.ip.trim() || this.getStoreValue('ip') || null;
      if (this.ip) await this.setStoreValue('ip', this.ip);
      await this.checkAvailability();
    }
  }

  // Available while the controller answers on its port; unavailable otherwise.
  async checkAvailability() {
    const ip = this.ip;
    if (!ip) {
      await this.setUnavailable('Controller address unknown. Set the IP address in device settings.');
      return;
    }
    const answers = await this.homey.app.probeController(ip);
    this.log(`Availability check ${ip}: ${answers ? 'answering' : 'not answering'}`);
    if (answers) {
      await this.setAvailable();
    } else {
      await this.setUnavailable(`Controller not answering at ${ip}.`);
    }
  }

  async onUninit() {
    if (this.checkTimer) this.homey.clearInterval(this.checkTimer);
  }
}

module.exports = ControllerDevice;
