# ESP32 single-station chiller

The PlatformIO target is esp32dev. Copy SmartBin/example.h to SmartBin/sfms_device_config.h. Add Wi-Fi credentials, the server root CA PEM, the matching DEVICE_KEY (at least 24 characters) and https://YOUR-HOST/api/lab/device. The authenticated Cloud browser link is unsuitable for unattended devices. Use a server reachable by the ESP32.

- DHT22 data GPIO4, DS18B20 data GPIO16 with appropriate pull-ups to 3.3 V.
- HX711 data GPIO32 and clock GPIO33 with 3.3 V compatible logic. Use a calibrated load cell. Measure the empty count and the change per known kilogram. Enter TARE_COUNTS and COUNTS_PER_KG. The sample configuration disables uploads until calibrated.
- SSD1306 OLED I²C GPIO21/22 at 0x3C. Active buzzer via suitable driver GPIO25. Use common ground and check current ratings.

From iot run pio run, then pio run -t upload on an attached board. Sample interval is approximately 30 seconds. The warning band outside 0–5 °C is for demonstration. Invalid sensor values raise a local warning. Admin simulations are labelled separately. This is a prototype, without validated shelf-life or pathogen detection, offline buffering or guaranteed alarm delivery.
