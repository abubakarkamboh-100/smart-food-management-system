#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <DHT.h>
#include <OneWire.h>
#include <DallasTemperature.h>
#include <HX711.h>
#include <Adafruit_SSD1306.h>
#if __has_include("sfms_device_config.h")
#include "sfms_device_config.h"
#else
#include "example.h"
#endif
DHT air(4,DHT22);
OneWire wire(16);
DallasTemperature probe(&wire);
HX711 scale;
Adafruit_SSD1306 oled(128,64,&Wire,-1);
bool screen;
void setup(){
 Serial.begin(115200);
 pinMode(25,OUTPUT);
 air.begin();
 probe.begin();
 scale.begin(32,33);
 scale.set_scale(COUNTS_PER_KG);
 scale.set_offset(TARE_COUNTS);
 screen=oled.begin(SSD1306_SWITCHCAPVCC,0x3C);
 WiFi.begin(SSID,PASS);
 configTime(0,0,"pool.ntp.org");
}
void loop(){
 probe.requestTemperatures();
 float t=probe.getTempCByIndex(0), h=air.readHumidity();
 bool valid=scale.wait_ready_timeout(1500)&&isfinite(t)&&isfinite(h)&&t>=-50&&t<85&&h>=0&&h<=100&&COUNTS_PER_KG!=0;
 float kg=valid?scale.get_units(3):NAN;
 valid=valid&&isfinite(kg)&&kg>=0&&kg<=1000;
 bool alarm=!valid||t>5||t<0;
 digitalWrite(25,alarm);
 char msg[130];
 snprintf(msg,sizeof msg,"{\"temperature\":%.2f,\"humidity\":%.2f,\"kg\":%.3f}",t,h,kg);
 if(screen){
  oled.clearDisplay();oled.setCursor(0,0);oled.setTextColor(SSD1306_WHITE);
  oled.println(!valid?"CHECK SENSORS":alarm?"INSPECT":"MONITOR");
  if(valid)oled.printf("%.1f C\n%.1f %% RH\n%.2f kg",t,h,kg);
  oled.display();
 }
 if(valid&&WiFi.status()==WL_CONNECTED){
  WiFiClientSecure tls;tls.setCACert(ROOT_CA);
  HTTPClient req;
  if(req.begin(tls,URL)){
   req.addHeader("Content-Type","application/json");
   req.addHeader("X-Device-Key",KEY);
   Serial.println(req.POST(String(msg)));req.end();
  }
 }else if(WiFi.status()!=WL_CONNECTED)WiFi.reconnect();
 delay(30000);
}
