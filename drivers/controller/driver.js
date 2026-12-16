'use strict';

const Homey = require('homey');

class ControllerDriver extends Homey.Driver {
  async onInit() {
    this.log('Controller driver initialized');
  }

  // Add device: lists the controllers Homey found by MAC address (discovery in app.json).
  async onPairListDevices() {
    const results = this.getDiscoveryStrategy().getDiscoveryResults();
    const list = results instanceof Map ? [...results.values()] : Object.values(results || {});

    return list.map((result) => ({
      name: `Nordic Season SmartLight (${result.address})`,
      data: { id: result.id },
      store: { ip: result.address },
    }));
  }
}

module.exports = ControllerDriver;
