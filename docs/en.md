# HomGar / RainPoint

RainPoint and HomGar irrigation timers: valves, soil and rain sensors, battery.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **HomGar / RainPoint** and click **Install**.
3. Wait for the container to start.

## Configuration

Open the **Configuration** tab and fill in the account of the HomGar or RainPoint Smart+ app (application, email, password, country calling code without the plus sign), the default watering duration and the refresh interval. Use **Test the connection** to check the account. The vendor has no local API: everything goes through its cloud, and signing in here signs the mobile app out (one session per account).

## Devices

The valves (one device per valve port: on/off switch, last watering volume, battery) and the probes (soil moisture or humidity, temperature, rain in mm, battery) are found automatically in the Discovery tab. Switching a valve on opens it for the configured duration.

## Scenes and dashboards

**Triggers**: watering started, watering stopped, low battery (filter by device). **Actions**: start watering (duration in minutes), stop watering, refresh the devices. **Widget** _Irrigation_: state of the valves, number of low batteries and a refresh button.

## Limits

- Cloud only: no internet, no control.
- Devices using the newer binary status format (Bluetooth-only models and some recent ones) are not decoded yet and are not listed.
- The decoder follows the Home Assistant integration; it has not been checked against every model.
