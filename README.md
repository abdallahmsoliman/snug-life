# Snug Life

[![Tests](https://github.com/abdallahmsoliman/snug-life/actions/workflows/tests.yml/badge.svg)](https://github.com/abdallahmsoliman/snug-life/actions/workflows/tests.yml)

**For people who build with electronics, and need a box that really fits.**

![An open box with an Arduino, a distance sensor and a battery](assets/home.png)

**Status:** Online. [Try it live](https://abdallahmsoliman.github.io/snug-life/)

**Built with:** JavaScript, HTML, CSS, three.js, Manifold

**My role:** This is my own project and my own idea.

Pick your Arduino, sensors and battery. Snug Life puts a box around them, checks that everything fits, and gives you the files for the 3D printer. When something is in the wrong place, it tells you what and why.

## What you can do

- Click a part, and the box grows around it
- Pull parts to another place, like in a simple 3D toy
- See at once if two parts touch or a plug cannot reach the wall
- Type the sizes of your own part, and add a photo of it
- Print a small test piece before the big box
- Get a drawing in mm, a list of screws and the print files
- Use it in English or in Arabic

## Start it

[Open it online](https://abdallahmsoliman.github.io/snug-life/), or download the project and open `code/index.html` in your browser. You need nothing else.

![The same box, and you can see through the walls](assets/inside.png)

![A drawing from above with the sizes and a table of openings](assets/drawing.png)

## In this repository

| Folder | What is inside |
|---|---|
| [code](code/) | The app |
| [tests](tests/) | The automatic tests |
| [assets](assets/) | The pictures |

## Built on

| What | Who made it | What I use it for | Licence |
|---|---|---|---|
| [three.js](https://threejs.org) | three.js authors | shows the box in 3D | MIT |
| [Manifold](https://github.com/elalish/manifold) | The Manifold Authors | adds and cuts the solids, and measures them | Apache 2.0 |

Both are in `code/lib.js`, and their licences are in `code/lib-licenses.txt`. Tinkercad gave me the idea that 3D can be this simple. No code comes from it.

The sizes of the boards come from their makers: [Arduino UNO R3](https://docs.arduino.cc/resources/datasheets/A000066-datasheet.pdf), [Arduino Nano](https://docs.arduino.cc/resources/datasheets/A000005-datasheet.pdf), [Raspberry Pi Pico](https://datasheets.raspberrypi.com/pico/pico-datasheet.pdf), [Raspberry Pi 4](https://datasheets.raspberrypi.com/rpi4/raspberry-pi-4-mechanical-drawing.pdf), [Raspberry Pi 5](https://datasheets.raspberrypi.com/rpi5/raspberry-pi-5-mechanical-drawing.pdf), [ESP32-DevKitC](https://docs.espressif.com/projects/esp-idf/en/v5.2.2/esp32/hw-reference/esp32/get-started-devkitc.html#board-dimensions), [MPU6050 board of Adafruit](https://github.com/adafruit/Adafruit-MPU6050-PCB), [VL53L0X board of Adafruit](https://github.com/adafruit/Adafruit-VL53L0X-ToF-Distance-Sensor-PCB), [OLED 0.96 board of Adafruit](https://github.com/adafruit/Adafruit-128x64-Monochrome-OLED-PCB).

The idea, the design, the box maker and the fit checks are mine.

## How I checked it

17 automatic tests pass. They look for closed solids, holes under the board holes, room for the plugs, and parts that can go in from above. More than 400 random boxes were built, and no print file was broken.

To run the tests yourself:

```
node --test
```

## What is missing

No box was printed yet, so print the small test piece first. The holes of eight boards come from the makers' drawings, but for cheap parts you must measure yours. The heights of some sockets are typical values. The Raspberry Pi 5 has no opening for its power button. It does not check wires or strength.

<details>
<summary><b>More details</b></summary>

### How it works

- `parts.js` holds the real shape of every part, in mm: the board, the holes, the sockets and what stands on it.
- `box.js` puts the walls around the parts. Boards with screw holes get posts, other parts get corners or rails.
- A part in a wall comes in from above. So its opening goes up to the lid, and a tongue on the lid closes it.
- The fit check cuts the real solids with each other. When the shared volume is not zero, something touches.
- "Tidy up" tries many places and takes the smallest box that has no mistake.

### Files

| Path | Contents |
|---|---|
| `code/index.html`, `code/style.css`, `code/app.js` | the page |
| `code/parts.js` | the parts and their sizes |
| `code/box.js` | makes the box and checks it |
| `code/lib.js`, `code/lib-licenses.txt` | three.js and Manifold |
| `code/language.js`, `code/arabic.js` | the Arabic version |
| `tests/` | tests |

</details>

<div dir="rtl">

## بالعربية

اختر الأردوينو والحساسات والبطارية. يصنع Snug Life علبة حولها، ويتأكد أن كل شيء على المقاس، ويعطيك ملفات الطابعة ثلاثية الأبعاد. وإذا كان شيء في المكان الخطأ يخبرك ما هو ولماذا.

- اضغط على قطعة فتكبر العلبة حولها
- اسحب القطع إلى مكان آخر، كأنها لعبة ثلاثية الأبعاد بسيطة
- اعرف فورًا إن تلامست قطعتان أو لم يصل قابس إلى الجدار
- اكتب مقاسات قطعتك أنت
- اطبع قطعة تجربة صغيرة قبل العلبة الكبيرة
- احصل على رسم بالمليمتر وقائمة البراغي وملفات الطباعة
- استخدمه بالإنجليزية أو بالعربية

</div>

## License

MIT, see [LICENSE](LICENSE). The two libraries keep their own licences.

Made by [Abdallah Soliman](https://abdallahmsoliman.github.io/) · [LinkedIn](https://www.linkedin.com/in/abdallah392)
