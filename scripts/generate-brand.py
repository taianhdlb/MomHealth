"""Generate original MomHealth bowl/heart identity. Requires Pillow; no source images."""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1] / 'assets' / 'brand'
ROOT.mkdir(parents=True, exist_ok=True)
GREEN = '#176B5B'

def bezier(a, b, c, d, steps=60):
    return [((1-t)**3*a[0]+3*(1-t)**2*t*b[0]+3*(1-t)*t*t*c[0]+t**3*d[0],
             (1-t)**3*a[1]+3*(1-t)**2*t*b[1]+3*(1-t)*t*t*c[1]+t**3*d[1])
            for t in (i/steps for i in range(steps+1))]

def mark(background, color, inset=0):
    image = Image.new('RGBA', (1024, 1024), background)
    draw = ImageDraw.Draw(image)
    # Open bowl supports the heart: food and care, readable at launcher size.
    heart = []
    for points in [((512, 348),(422, 220),(294, 332),(386, 427)),
                   ((386,427),(421,465),(476,505),(512,536)),
                   ((512,536),(548,505),(603,465),(638,427)),
                   ((638,427),(730,332),(602,220),(512,348))]:
        heart.extend(bezier(*points))
    draw.polygon(heart, fill=color)
    draw.arc((260, 323, 764, 797), start=0, end=180, fill=color, width=42)
    draw.rounded_rectangle((242, 545, 782, 587), radius=21, fill=color)
    draw.rounded_rectangle((416, 790, 608, 830), radius=20, fill=color)
    if inset:
        small = image.resize((1024-inset*2, 1024-inset*2), Image.Resampling.LANCZOS)
        image = Image.new('RGBA', (1024,1024), background)
        image.alpha_composite(small, (inset,inset))
    return image

icon = mark(GREEN, '#FFFFFF')
icon.convert('RGB').save(ROOT / 'icon.png')
icon.resize((64,64), Image.Resampling.LANCZOS).save(ROOT / 'favicon.png')
mark((0,0,0,0), '#FFFFFF', 100).save(ROOT / 'adaptive.png')
mark((0,0,0,0), '#FFFFFF', 100).save(ROOT / 'monochrome.png')
mark((0,0,0,0), '#FFFFFF').save(ROOT / 'splash.png')
print('Generated 5 MomHealth brand assets.')
