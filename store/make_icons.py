"""Genera los iconos a partir de store/logo-original.jpg (ejecutar desde la carpeta del proyecto)."""
from PIL import Image, ImageDraw, ImageFilter, ImageFont

logo = Image.open('store/logo-original.jpg').convert('RGB')
# Recorte sin el marco redondeado ni el texto (Android y Play aplican su propia máscara).
art = logo.crop((218, 170, 813, 765))
bg = art.getpixel((8, 8))

def resize(img, n):
    return img.resize((n, n), Image.LANCZOS)

resize(art, 1024).save('assets/icon.png')
resize(art, 512).save('store/play-icon-512.png')
resize(art, 48).save('assets/favicon.png')

# Icono adaptativo: el dibujo va reducido al centro, con bordes difuminados sobre el fondo.
size = 680
fg = resize(art, size).convert('RGBA')
mask = Image.new('L', (size, size), 0)
ImageDraw.Draw(mask).rounded_rectangle((35, 35, size - 35, size - 35), radius=120, fill=255)
fg.putalpha(mask.filter(ImageFilter.GaussianBlur(22)))
layer = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0))
layer.alpha_composite(fg, ((1024 - size) // 2,) * 2)
layer.save('assets/android-icon-foreground.png')
Image.new('RGB', (1024, 1024), bg).save('assets/android-icon-background.png')

# Monocromo (iconos temáticos): dos velas.
mono = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0))
d = ImageDraw.Draw(mono)
for x, top, bottom in ((402, 360, 700), (622, 300, 640)):
    d.rounded_rectangle((x - 18, top - 70, x + 18, bottom + 70), radius=18, fill='white')
    d.rounded_rectangle((x - 75, top, x + 75, bottom), radius=24, fill='white')
mono.save('assets/android-icon-monochrome.png')

# Gráfico destacado de Google Play (1024x500).
banner = Image.new('RGB', (1024, 500), bg)
side = Image.new('L', (500, 500), 0)
ImageDraw.Draw(side).rectangle((60, 0, 500, 500), fill=255)
banner.paste(resize(art, 500), (524, 0), side.filter(ImageFilter.GaussianBlur(30)))
d = ImageDraw.Draw(banner)
d.text((56, 170), 'PaperTrading', font=ImageFont.truetype('segoeuib.ttf', 68), fill='white')
d.text((60, 270), 'Simulador cripto con dinero ficticio', font=ImageFont.truetype('segoeui.ttf', 28), fill=(154, 164, 178))
banner.save('store/feature-graphic-1024x500.png')

print('#%02x%02x%02x' % bg)
