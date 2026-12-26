"""Makes web/js/icons.js from the lucide-static package: python3 scripts/icons.py <folder with the svg files>"""
import re, sys, pathlib
NAMES = """basket=shopping-basket plate=utensils cup=coffee house=house plug=plug-zap car=car bus=bus fuel=fuel plane=plane wifi=wifi phone=smartphone laptop=laptop
heart=heart-pulse pill=pill dumbbell=dumbbell baby=baby users=users shirt=shirt scissors=scissors cap=graduation-cap book=book-open pen=pen-line game=gamepad-2 film=clapperboard music=music
gift=gift moon=moon-star bank=landmark receipt=receipt percent=percent shield=shield repeat=repeat coins=hand-coins cash=banknote piggy=piggy-bank case=briefcase store=store tag=tag key=key-round
wrench=wrench hammer=hammer paw=paw-print tree=trees star=star other=shapes
chart=chart-column scale=scale stetho=stethoscope code=code data=database palette=palette factory=factory building=building-2 truck=truck sprout=sprout zap=zap microscope=microscope news=newspaper
megaphone=megaphone camera=camera trophy=trophy globe=globe chef=chef-hat server=server compass=compass handshake=handshake up=arrow-up down=arrow-down grip=grip-vertical pencil=pencil""".split()
src = pathlib.Path(sys.argv[1])
out = []
for n in NAMES:
    a, b = n.split('=')
    svg = (src / (b + '.svg')).read_text()
    body = re.sub(r'\s+', ' ', re.search(r'<svg[^>]*>(.*)</svg>', svg, re.S)[1]).strip().replace(' />', '/>').replace('> <', '><')
    assert "'" not in body
    out.append(f"  {a}: '{body}',")
pathlib.Path('web/js/icons.js').write_text("/* Line icons of the categories, professions and topics. From Lucide (ISC License); made by scripts/icons.py. */\nconst GLYPH = {\n" + '\n'.join(out) + "\n};\nconst glyph = (n) => '<svg class=\"i\" viewBox=\"0 0 24 24\" aria-hidden=\"true\">' + (GLYPH[n] || GLYPH.other) + '</svg>';\n")
print(len(out))
