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


def mark(cx, cy, width, variant):
    palette = dict(ink=PINE, gold=GOLD, cream=PAPER, green='#217459')
    d = ART['mark']
    if variant == 'mono':
        holes = ' '.join(ART['cuts'])
        body = f'<path fill="#FFFFFF" fill-rule="evenodd" d="{d} {holes}"/>'
    else:
        stroke = f'stroke="{PAPER}" stroke-width="6" stroke-linejoin="round"' if variant == 'reverse' else ''
        body = f'<path {stroke} fill="{PINE}" d="{d}"/><path fill="{PINE}" d="{d}"/>'
        body += ''.join(f'<path fill="{palette[role]}" d="{path}"/>' for role,path in ART['details'])
    return f'<g transform="translate({cx} {cy}) scale({width / 160}) translate(-80 -80)">{body}</g>'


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
        label = 'FitDillo'
        gap = -.035 * size
        x = text_x if text_x else (w-font.text_length(label,fontsize=size)-gap*(len(label)-1))/2
        for letter in label:
            page.insert_text((x,baseline),letter,fontfile=FONT,fontname='Manrope',fontsize=size,
                             color=tuple(int(color[i:i+2],16)/255 for i in (1,3,5)))
            x += font.text_length(letter,fontsize=size)+gap
        (ASSETS / (name+'.svg')).write_text(page.get_svg_image(text_as_path=True),encoding='utf8')
        page.get_pixmap(matrix=pdf.Matrix(2,2),alpha=not background).save(str(ASSETS / (name+'.png')))


def main():
    (ASSETS / 'mark.svg').write_text(svg(100,100,mark(50,50,96,'primary')),encoding='utf8')
    for name, width, span, color, bg in [
        ('icon',1024,77,"reverse",PINE),('adaptive-icon-foreground',1024,58,"reverse",None),
        ('adaptive-icon-monochrome',1024,58,"mono",None),('splash-icon',512,82,"reverse",None),
        ('favicon',48,85,"reverse",PINE),('mark',1024,96,"primary",None)]:
        back = f'<rect width="100" height="100" fill="{bg}"/>' if bg else ''
        render(svg(100,100,back+mark(50,50,span,color)),width,ASSETS/(name+'.png'),not bg)
    lockup('logo',350,116,(60,58,100,'primary'),124,79,62,PINE)
    lockup('logo-reverse',350,116,(60,58,100,'reverse'),124,79,62,PAPER,PINE)
    lockup('logo-stacked',260,244,(130,94,166,'primary'),None,218,48,PINE)
    (ASSETS/'mark-mono.svg').write_text(svg(160,160,mark(80,80,152,'mono').replace('#FFFFFF', '#000000')),encoding='utf8')
    hills = '<circle cx="269" cy="45" r="33" fill="'+GOLD+'"/>'
    hills += ''.join(f'<path fill="{color}" d="{path}"/>' for color,path in ART['hills'])
    (ASSETS/'terraces.svg').write_text(svg(390,200,hills),encoding='utf8')
    render(svg(390,200,hills),1170,ASSETS/'terraces.png')
    lockup('splash-preview',390,844,(195,366,132,'reverse'),None,483,42,PAPER,PINE,
           '<g transform="translate(0 644)">'+hills+'</g>')
    preview()


def preview():
    """Arrange production exports on a small brand reference sheet."""
    with pdf.open() as doc:
        page=doc.new_page(width=900,height=552)
        def rgb(code):
            return tuple(int(code[i:i+2],16)/255 for i in (1,3,5))
        def rect(x,y,w,h,color):
            page.draw_rect((x,y,x+w,y+h),color=None,fill=rgb(color))
        def caption(x,y,value,color=PINE):
            page.insert_text((x,y),value,fontname='Manrope',fontfile=FONT,fontsize=13,color=rgb(color))
        def image(file,x,y,w,h):
            page.insert_image((x,y,x+w,y+h),filename=str(ASSETS/file))
        rect(0,0,900,552,PAPER)
        rect(600,0,300,552,PINE)
        caption(40,42,'FITDILLO     /     ACQRON')
        image('logo.png',52,74,496,164)
        image('splash-preview.png',600,-48,300,649)
        rect(40,268,520,1,'#CBDBD2')
        for x,file,title in [(40,'icon.png','App icon'),(236,'mark.png','Dillo'),(432,'adaptive-icon-monochrome.png','One color')]:
            if x==432:
                rect(x,304,128,128,PINE)
            image(file,x,304,128,128)
            caption(x,454,title)
        for x,color in [(40,PINE),(220,'#217459'),(400,GOLD)]:
            rect(x,488,160,30,color)
            caption(x+12,508,color,PINE if color==GOLD else PAPER)
        page.get_pixmap().save(str(ASSETS/'fitdillo-brand.png'))


if __name__ == '__main__':
    main()
