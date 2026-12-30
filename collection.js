(() => {
  const items = [
  {
    "x": 0.128,
    "y": 0.183,
    "label": "Dome lamp",
    "description": "Burnt-orange enamel gives the floor lamp its glossy finish. Its broad dome directs light down toward the reading chair."
  },
  {
    "x": 0.41,
    "y": 0.55,
    "label": "Lounge chair",
    "description": "Olive corduroy cushions sit inside a curved oak frame. The pin follows the ribbed backrest as the crop moves."
  },
  {
    "x": 0.722,
    "y": 0.664,
    "label": "Pedestal table",
    "description": "A turned walnut pedestal supports the round tabletop beside the chair."
  },
  {
    "x": 0.905,
    "y": 0.519,
    "label": "Ceramic vase",
    "description": "A chalk-coloured ceramic vase with a sculpted waist sits on the ledge at the far right of the room."
  },
  {
    "x": 0.5970143525980505,
    "y": 0.5624856090260189,
    "label": "Curved oak armrest",
    "description": "Curved oak arm on the reading chair."
  }
];
  new CropHotspots(document.querySelector('.room-photo'), {items, list:document.getElementById('pieces')});
})();
