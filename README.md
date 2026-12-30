# Crop-Aware Hotspots

[Live demo](https://orbisbyte.github.io/crop-aware-hotspots/collection.html) · [Visual editor](https://orbisbyte.github.io/crop-aware-hotspots/editor.html)

A free vanilla JavaScript plugin by **[OrbisByte](https://orbisbyte.co.uk/) and [Shehary.com](https://shehary.com/)**. Anchor a numbered pin to an object in a photograph. When a mobile crop hides that object, visitors can select its name to pan the photograph back to its pin.

## Try the reading room

Open **collection.html** in a browser and narrow the window. Select **Dome lamp** in the piece index, then **Ceramic vase**. The crop moves between opposite ends of the same photograph. Select the highlighted pin to read its description.

| Dome lamp selected | Ceramic vase selected |
| --- | --- |
| <img src="docs/lamp-390px.png" width="235" alt="Pin 01 on the dome lamp below the sticky header"> | <img src="docs/vase-390px.png" width="235" alt="Pin 04 on the vase after the second selection"> |

## Choose your starting point

| Goal | Files |
| --- | --- |
| Add hotspots to an existing website | Copy `crop-hotspots.js` and `crop-hotspots.css` and follow the HTML example below. |
| Create a scene visually | Open `editor.html`, upload an image, place pins, and choose **Get embed code**. |
| Edit the five-pin reading room | In the editor choose **Open Project** and select `examples/reading-room.hotspots.json`. |
| Compare the desktop and mobile crops | Open `index.html` for the crop controls or `collection.html` for the Bootstrap integration. |

All three pages work from the extracted folder. Bootstrap is bundled with the furniture collection example. The reusable plugin has no dependencies or build step.

## Add it to an existing site

Copy crop-hotspots.js and crop-hotspots.css. Include the stylesheet, put the ch-frame class on a wrapper around your existing img or picture and add an empty container for the item list. Load the script after the markup.

```html
<link rel="stylesheet" href="crop-hotspots.css">
<div class="ch-frame" id="room">
  <picture>
    <img src="assets/reading-room.webp" alt="A furnished reading room"
         style="display:block;width:100%;height:360px;object-fit:cover;object-position:50% 50%">
  </picture>
</div>
<div id="objects"></div>
<script src="crop-hotspots.js"></script>
<script>
  const hotspots = new CropHotspots(document.querySelector('#room'), {
    list: document.querySelector('#objects'),
    items: [{ label: 'Dome lamp', description: 'Orange enamel floor lamp.', x: 0.128, y: 0.183 }]
  });
</script>
```

x and y are fractions of the uncropped source width and height, measured from its top-left corner. To mark pixel (196,187) on a 1536 × 1024 image use x = 196/1536 and y = 187/1024. A pin is visible while its anchor falls within the displayed image area. The list includes every item. Selecting a cropped-out object pans the image to reveal and focus its numbered pin. Activate the pin for details. Visible items and items absent from the current image open their details directly. The reveal respects reduced-motion settings. Supply plain text for labels and descriptions.

## Responsive images

Same-composition srcset variants can share coordinates. For a different mobile composition, pass positionForSource alongside items and list. The callback receives the item and the resolved URL of the actual selected image. Return null for objects absent from that source.

```js
positionForSource(item, url) {
  if (new URL(url).pathname.endsWith('/room-portrait.webp')) {
    return item.portrait || null;
  }
  return item;
}
```

An item can include portrait: {x: 0.2, y: 0.65}. Set the image's CSS object-fit and object-position normally. The demo uses cover, percentages, and one untransformed frame. Keep the content and pins in the same untransformed coordinate space. For animation of object-position, call refresh() as your animation advances.

## Lifecycle

The plugin updates on image load, window or container resize and relevant inline style/class changes. Call hotspots.refresh() after externally changing layout or stylesheet rules that do not resize the frame. Listen on the frame for hotspots:change to get event.detail.visible, total and crop (normalised x, y, right and bottom). Attach the listener before construction to receive the first available measurement. Call hotspots.destroy() before removing or remounting the instance.

The widget uses ResizeObserver and the native dialog element in modern browsers. Its CSS uses the ch- prefix. Full demo files are separate from the two reusable plugin files.

## Licence

The JavaScript and CSS use the MIT licence. The included room photograph is an AI-generated demonstration asset.

## Visual editor

Open editor.html from the extracted folder or from the live demo. Upload a JPG, PNG, WebP or AVIF, then click or tap the full image to add pins. Select a pin to edit its label and description, reposition it, or delete it. A focused marker also supports arrow keys (hold Shift for a larger move). The image is read in your browser. Save Project downloads a .hotspots.json file with the original image, alt text, ordered pins and both crop positions. Open Project restores that file in a fresh editor tab, including offline. Get embed code exports the visitor widget.

Desktop and Mobile show the visitor experience. The focal-position slider controls whichever axis is cropped for the uploaded image. Each frame keeps its own position. Choose Get embed code, enter alt text, and copy the snippet into an HTML block that permits inline JavaScript. The snippet contains the original image as a data URL, the vanilla JS runtime, and CSS. Its layout switches from 16:9 to 3:4 at a viewport width of 600 CSS pixels. For large images or sites with strict Content Security Policy, host the image and the two runtime files separately using the integration example above. The editor itself is optional on visitor-facing pages.

## Furniture collection example

Open collection.html for a Bootstrap 5.3.3 example with a sticky header and the five-pin reading room. All dependencies are bundled for offline use. Bootstrap CSS is licensed under the MIT licence included in vendor/.
