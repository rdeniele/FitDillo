"""Export original SVG logo geometry, launcher assets and launch previews with PyMuPDF."""
import json
from pathlib import Path
import pymupdf as pdf

ROOT = Path(__file__).resolve().parents[1]
ART = json.loads((ROOT / 'src/components/brand/artwork.json').read_text())
ASSETS = ROOT / 'assets'
PINE, GOLD, PAPER = '#103D32', '#FFCB56', '#F7F8F4'
FONT = str(ROOT / 'node_modules/@expo-google-fonts/manrope/800ExtraBold/Manrope_800ExtraBold.ttf')


def svg(width, height, body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}">{body}</svg>'


def mark(cx, cy, width, color):
    return f'<path transform="translate({cx} {cy}) scale({width / 100}) translate(-50 -50)" fill="{color}" d="{ART["mark"]}"/>'


def render(source, width, target, alpha=True):
    with pdf.open(stream=source.encode(), filetype='svg') as vector:
        page = vector[0]
        factor = width / page.rect.width
        page.get_pixmap(matrix=pdf.Matrix(factor, factor), alpha=alpha).save(str(target))


def lockup(name, w, h, symbol, text_x, baseline, size, color, background=None, scene=''):
    with pdf.open() as doc:
        page = doc.new_page(width=w, height=h)
        backdrop = f'<rect width="{w}" height="{h}" fill="{background}"/>' if background else ''
        source = svg(w,h,backdrop + scene + mark(*symbol))
        with pdf.open(stream=source.encode(), filetype='svg') as drawing:
            with pdf.open(stream=drawing.convert_to_pdf(),filetype='pdf') as art:
                page.show_pdf_page(page.rect,art,0)
        font = pdf.Font(fontfile=FONT)
        label = 'NourishBase'
        gap = -.035 * size
        x = text_x if text_x else (w-font.text_length(label,fontsize=size)-gap*(len(label)-1))/2
        for letter in label:
            page.insert_text((x,baseline),letter,fontfile=FONT,fontname='Manrope',fontsize=size,
                             color=tuple(int(color[i:i+2],16)/255 for i in (1,3,5)))
            x += font.text_length(letter,fontsize=size)+gap
        (ASSETS / (name+'.svg')).write_text(page.get_svg_image(text_as_path=True),encoding='utf8')
        page.get_pixmap(matrix=pdf.Matrix(2,2),alpha=not background).save(str(ASSETS / (name+'.png')))


def main():
    (ASSETS / 'mark.svg').write_text(svg(100,100,mark(50,50,100,PINE)),encoding='utf8')
    for name, width, span, color, bg in [
        ('icon',1024,61,GOLD,PINE),('adaptive-icon-foreground',1024,45,GOLD,None),
        ('adaptive-icon-monochrome',1024,45,'#FFFFFF',None),('splash-icon',512,64,GOLD,None),
        ('favicon',48,70,GOLD,PINE),('mark',1024,96,PINE,None)]:
        back = f'<rect width="100" height="100" fill="{bg}"/>' if bg else ''
        render(svg(100,100,back+mark(50,50,span,color)),width,ASSETS/(name+'.png'),not bg)
    lockup('logo',480,116,(56,58,91,'#217459'),118,78,56,PINE)
    lockup('logo-reverse',480,116,(56,58,91,GOLD),118,78,56,PAPER)
    hills = '<circle cx="269" cy="45" r="33" fill="'+GOLD+'"/>'
    hills += ''.join(f'<path fill="{color}" d="{path}"/>' for color,path in ART['hills'])
    (ASSETS/'terraces.svg').write_text(svg(390,200,hills),encoding='utf8')
    render(svg(390,200,hills),1170,ASSETS/'terraces.png')
    lockup('splash-preview',390,844,(195,372,103,GOLD),None,469,35,PAPER,PINE,
           '<g transform="translate(0 644)">'+hills+'</g>')


if __name__ == '__main__':
    main()
