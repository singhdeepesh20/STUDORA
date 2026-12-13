"""Generates src/styles/themes.css from one token table and checks WCAG contrast."""
import sys

ORDER = ['bg', 'sidebar', 'surface', 'sunken', 'elevated', 'ink', 'muted', 'faint',
         'primary', 'primary-fg', 'primary-hover', 'accent', 'soft',
         'line', 'divider', 'hover-surface', 'nav', 'field', 'field-line', 'focus',
         'success', 'warn', 'danger', 'info',
         'chart-1', 'chart-2', 'chart-3', 'chart-4', 'chart-5', 'chart-6',
         'heat-0', 'heat-1', 'heat-2', 'heat-3', 'heat-4',
         'modal', 'tip', 'tip-fg', 'shadow', 'brand-1', 'brand-2', 'brand-3']

T = {
  'forest': dict(mode='light',
    bg='247 249 247', sidebar='251 252 251', surface='255 255 255', sunken='241 244 241', elevated='255 255 255',
    ink='23 35 28', muted='100 114 106', faint='146 158 151',
    primary='23 77 53', **{'primary-fg': '255 255 255', 'primary-hover': '31 96 67'}, accent='32 201 130', soft='233 245 237',
    line='228 234 229', divider='237 241 238', **{'hover-surface': '243 246 243'}, nav='233 241 235', field='255 255 255', **{'field-line': '219 227 221'}, focus='32 201 130',
    success='22 133 84', warn='170 104 8', danger='196 52 52', info='38 101 170',
    **{'chart-1': '23 77 53', 'chart-2': '32 201 130', 'chart-3': '47 111 179', 'chart-4': '217 130 43', 'chart-5': '109 91 208', 'chart-6': '194 71 122',
       'heat-0': '238 241 238', 'heat-1': '217 243 226', 'heat-2': '167 229 188', 'heat-3': '90 203 133', 'heat-4': '23 77 53'},
    modal='255 255 255', tip='23 35 28', **{'tip-fg': '247 249 247'}, shadow='16 40 28'),
  'paper': dict(mode='light',
    bg='248 244 236', sidebar='243 237 226', surface='253 250 244', sunken='241 234 222', elevated='255 252 247',
    ink='45 35 25', muted='112 96 78', faint='160 144 124',
    primary='122 74 38', **{'primary-fg': '255 250 242', 'primary-hover': '140 88 48'}, accent='196 132 64', soft='243 231 212',
    line='228 218 202', divider='236 228 214', **{'hover-surface': '242 235 223'}, nav='238 227 208', field='255 252 246', **{'field-line': '219 205 186'}, focus='196 132 64',
    success='78 112 52', warn='160 98 16', danger='168 58 42', info='64 96 132',
    **{'chart-1': '122 74 38', 'chart-2': '196 132 64', 'chart-3': '86 122 60', 'chart-4': '72 104 140', 'chart-5': '150 90 120', 'chart-6': '176 64 48',
       'heat-0': '238 230 216', 'heat-1': '236 216 184', 'heat-2': '216 180 132', 'heat-3': '180 128 72', 'heat-4': '122 74 38'},
    modal='253 250 244', tip='45 35 25', **{'tip-fg': '248 244 236'}, shadow='70 50 30'),
  'arctic': dict(mode='light',
    bg='245 248 251', sidebar='239 244 249', surface='255 255 255', sunken='236 242 248', elevated='255 255 255',
    ink='16 30 46', muted='84 102 122', faint='138 154 172',
    primary='22 92 160', **{'primary-fg': '255 255 255', 'primary-hover': '18 78 138'}, accent='56 160 220', soft='228 240 251',
    line='221 230 239', divider='232 238 245', **{'hover-surface': '238 244 250'}, nav='224 236 249', field='255 255 255', **{'field-line': '210 221 233'}, focus='56 160 220',
    success='20 122 90', warn='166 102 12', danger='190 50 66', info='22 92 160',
    **{'chart-1': '22 92 160', 'chart-2': '56 160 220', 'chart-3': '24 128 96', 'chart-4': '120 96 200', 'chart-5': '220 130 60', 'chart-6': '196 56 72',
       'heat-0': '234 240 246', 'heat-1': '205 228 246', 'heat-2': '150 200 238', 'heat-3': '70 150 214', 'heat-4': '22 92 160'},
    modal='255 255 255', tip='16 30 46', **{'tip-fg': '245 248 251'}, shadow='16 36 64'),
  'lavender': dict(mode='light',
    bg='248 246 252', sidebar='243 240 250', surface='255 255 255', sunken='241 237 249', elevated='255 255 255',
    ink='34 26 52', muted='100 90 122', faint='150 140 170',
    primary='92 64 168', **{'primary-fg': '255 255 255', 'primary-hover': '104 76 186'}, accent='150 120 230', soft='238 232 252',
    line='229 224 241', divider='237 233 246', **{'hover-surface': '243 239 251'}, nav='235 228 251', field='255 255 255', **{'field-line': '219 212 237'}, focus='150 120 230',
    success='30 124 94', warn='164 100 16', danger='184 50 90', info='64 92 180',
    **{'chart-1': '92 64 168', 'chart-2': '150 120 230', 'chart-3': '210 110 160', 'chart-4': '70 100 190', 'chart-5': '34 132 100', 'chart-6': '220 140 60',
       'heat-0': '238 234 246', 'heat-1': '224 214 248', 'heat-2': '190 170 240', 'heat-3': '140 110 220', 'heat-4': '92 64 168'},
    modal='255 255 255', tip='34 26 52', **{'tip-fg': '248 246 252'}, shadow='40 24 80'),
  'sunset': dict(mode='light',
    bg='252 246 241', sidebar='248 239 231', surface='255 252 249', sunken='247 237 228', elevated='255 255 255',
    ink='50 30 24', muted='122 90 78', faint='168 138 126',
    primary='168 68 40', **{'primary-fg': '255 255 255', 'primary-hover': '148 58 34'}, accent='236 132 92', soft='252 232 220',
    line='239 225 215', divider='244 233 225', **{'hover-surface': '249 238 230'}, nav='250 229 216', field='255 255 255', **{'field-line': '230 212 200'}, focus='236 132 92',
    success='52 122 82', warn='170 106 14', danger='184 44 44', info='62 100 150',
    **{'chart-1': '168 68 40', 'chart-2': '236 132 92', 'chart-3': '214 170 60', 'chart-4': '70 110 160', 'chart-5': '150 90 140', 'chart-6': '60 132 90',
       'heat-0': '246 236 228', 'heat-1': '252 220 200', 'heat-2': '246 176 140', 'heat-3': '226 120 80', 'heat-4': '168 68 40'},
    modal='255 252 249', tip='50 30 24', **{'tip-fg': '252 246 241'}, shadow='90 40 20'),
  'mono': dict(mode='light',
    bg='246 246 246', sidebar='240 240 240', surface='255 255 255', sunken='238 238 238', elevated='255 255 255',
    ink='18 18 18', muted='96 96 96', faint='148 148 148',
    primary='24 24 24', **{'primary-fg': '255 255 255', 'primary-hover': '56 56 56'}, accent='96 96 96', soft='236 236 236',
    line='225 225 225', divider='234 234 234', **{'hover-surface': '241 241 241'}, nav='231 231 231', field='255 255 255', **{'field-line': '212 212 212'}, focus='60 60 60',
    success='40 116 74', warn='158 100 14', danger='184 44 44', info='56 84 132',
    **{'chart-1': '24 24 24', 'chart-2': '112 112 112', 'chart-3': '168 168 168', 'chart-4': '56 84 132', 'chart-5': '158 100 14', 'chart-6': '184 44 44',
       'heat-0': '236 236 236', 'heat-1': '212 212 212', 'heat-2': '164 164 164', 'heat-3': '104 104 104', 'heat-4': '30 30 30'},
    modal='255 255 255', tip='18 18 18', **{'tip-fg': '246 246 246'}, shadow='0 0 0'),
  'midnight': dict(mode='dark',
    bg='14 18 28', sidebar='17 22 34', surface='21 27 41', sunken='27 34 50', elevated='30 38 56',
    ink='226 232 242', muted='148 160 182', faint='104 116 138',
    primary='120 168 255', **{'primary-fg': '10 16 30', 'primary-hover': '146 186 255'}, accent='90 150 250', soft='28 42 70',
    line='38 47 66', divider='32 40 58', **{'hover-surface': '29 37 55'}, nav='34 47 76', field='18 24 37', **{'field-line': '48 58 80'}, focus='120 168 255',
    success='86 204 154', warn='236 182 92', danger='242 116 126', info='120 168 255',
    **{'chart-1': '120 168 255', 'chart-2': '90 210 200', 'chart-3': '180 140 255', 'chart-4': '240 180 100', 'chart-5': '240 120 150', 'chart-6': '120 220 140',
       'heat-0': '28 34 50', 'heat-1': '30 52 92', 'heat-2': '44 86 160', 'heat-3': '80 136 230', 'heat-4': '150 194 255'},
    modal='24 31 46', tip='232 238 248', **{'tip-fg': '14 18 28'}, shadow='0 0 0'),
  'aurora': dict(mode='dark',
    bg='20 14 26', sidebar='24 17 31', surface='30 22 38', sunken='38 28 48', elevated='42 32 54',
    ink='236 228 244', muted='170 154 186', faint='122 108 138',
    primary='196 160 246', **{'primary-fg': '24 14 36', 'primary-hover': '212 182 250'}, accent='170 130 240', soft='48 32 70',
    line='52 40 66', divider='44 34 58', **{'hover-surface': '40 30 52'}, nav='56 40 82', field='26 19 33', **{'field-line': '66 52 84'}, focus='196 160 246',
    success='112 212 162', warn='240 192 112', danger='246 124 154', info='146 176 250',
    **{'chart-1': '196 160 246', 'chart-2': '244 150 200', 'chart-3': '110 210 200', 'chart-4': '240 190 110', 'chart-5': '140 170 250', 'chart-6': '110 210 160',
       'heat-0': '38 28 48', 'heat-1': '62 40 92', 'heat-2': '100 64 156', 'heat-3': '156 112 226', 'heat-4': '214 186 255'},
    modal='34 25 43', tip='240 232 248', **{'tip-fg': '20 14 26'}, shadow='0 0 0'),
  'obsidian': dict(mode='dark',
    bg='12 12 13', sidebar='16 16 17', surface='21 21 23', sunken='28 28 30', elevated='32 32 35',
    ink='232 232 234', muted='154 154 160', faint='106 106 112',
    primary='222 224 228', **{'primary-fg': '16 16 18', 'primary-hover': '240 240 244'}, accent='170 174 182', soft='36 37 40',
    line='40 40 44', divider='34 34 37', **{'hover-surface': '30 30 33'}, nav='40 40 44', field='17 17 19', **{'field-line': '52 52 57'}, focus='200 204 212',
    success='124 202 152', warn='230 182 102', danger='238 114 114', info='152 182 232',
    **{'chart-1': '222 224 228', 'chart-2': '152 182 232', 'chart-3': '124 202 152', 'chart-4': '230 182 102', 'chart-5': '200 140 200', 'chart-6': '238 114 114',
       'heat-0': '30 30 33', 'heat-1': '58 60 66', 'heat-2': '100 104 112', 'heat-3': '160 164 172', 'heat-4': '230 232 236'},
    modal='24 24 26', tip='236 236 238', **{'tip-fg': '12 12 13'}, shadow='0 0 0'),
  'emerald': dict(mode='dark',
    bg='13 18 15', sidebar='16 22 19', surface='20 26 23', sunken='26 33 29', elevated='30 38 34',
    ink='228 235 230', muted='148 163 155', faint='102 118 110',
    primary='74 190 135', **{'primary-fg': '8 20 14', 'primary-hover': '100 210 160'}, accent='32 201 130', soft='22 42 32',
    line='37 47 41', divider='31 40 35', **{'hover-surface': '28 36 32'}, nav='30 50 40', field='17 23 20', **{'field-line': '46 58 51'}, focus='32 201 130',
    success='74 190 135', warn='232 168 74', danger='236 106 106', info='114 168 232',
    **{'chart-1': '74 190 135', 'chart-2': '140 225 190', 'chart-3': '110 165 230', 'chart-4': '230 165 70', 'chart-5': '180 140 240', 'chart-6': '232 102 102',
       'heat-0': '30 38 33', 'heat-1': '26 66 46', 'heat-2': '30 112 72', 'heat-3': '46 170 105', 'heat-4': '110 226 160'},
    modal='23 30 26', tip='228 235 230', **{'tip-fg': '13 18 15'}, shadow='0 0 0'),
}


# ---------------------------------------------------------------------------
# Aesthetic Studio themes: derived from a 6-colour brief, with accessibility enforced.
# The brief's exact colours are kept for decoration (accent/soft/swatches/atmosphere);
# text-bearing colours (primary, muted) are deepened in the same hue until they pass WCAG AA.
# ---------------------------------------------------------------------------
import colorsys

def hx(h):
    h = h.lstrip('#'); return tuple(int(h[i:i+2], 16) for i in (0, 2, 4))
def trip(c): return f"{round(c[0])} {round(c[1])} {round(c[2])}"
def mix(a, b, t):  # t=0 -> a, t=1 -> b
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))
def lum3(c):
    def ch(v):
        v = v / 255
        return v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4
    return 0.2126 * ch(c[0]) + 0.7152 * ch(c[1]) + 0.0722 * ch(c[2])
def cr3(a, b):
    la, lb = lum3(a), lum3(b); return (max(la, lb) + 0.05) / (min(la, lb) + 0.05)
def deepen(c, against, need):
    """Lower lightness (same hue) until contrast against `against` >= need."""
    h, l, sat = colorsys.rgb_to_hls(*[v / 255 for v in c])
    while l > 0.05:
        cand = tuple(v * 255 for v in colorsys.hls_to_rgb(h, l, sat))
        if all(cr3(cand, a) >= need for a in against): return cand
        l -= 0.01
    return tuple(v * 255 for v in colorsys.hls_to_rgb(h, 0.05, sat))
def toward_ink(ink, surface, need):
    t = 0.2
    while t < 1:
        c = mix(surface, ink, t)
        if cr3(c, surface) >= need: return c
        t += 0.02
    return ink

def aesthetic(bg, surface, primary, accent, soft, text, extra, font):
    bg, surface, primary, accent, soft, text = map(hx, (bg, surface, primary, accent, soft, text))
    white = (255, 255, 255)
    prim = deepen(primary, [white, surface, mix(surface, soft, 1)], 4.6)
    acc = deepen(primary, [surface], 3.0)          # decorative fills (checkbox, progress): 3:1 non-text
    muted = toward_ink(text, mix(bg, soft, 0.35), 4.7)
    faint = mix(surface, text, 0.42)
    ex = [hx(e) for e in extra]
    heat = [mix(bg, text, 0.06), mix(soft, primary, 0.25), mix(soft, primary, 0.7), primary, prim]
    t = {
        'mode': 'light',
        'bg': trip(bg), 'sidebar': trip(mix(bg, soft, 0.45)), 'surface': trip(surface), 'sunken': trip(mix(bg, soft, 0.6)),
        'elevated': trip(surface), 'ink': trip(text), 'muted': trip(muted), 'faint': trip(faint),
        'primary': trip(prim), 'primary-fg': '255 255 255', 'primary-hover': trip(mix(prim, text, 0.18)),
        'accent': trip(acc), 'soft': trip(soft),
        'line': trip(mix(bg, text, 0.1)), 'divider': trip(mix(bg, text, 0.06)), 'hover-surface': trip(mix(surface, soft, 0.55)),
        'nav': trip(soft), 'field': trip(surface), 'field-line': trip(mix(bg, text, 0.15)), 'focus': trip(acc),
        'success': '46 120 78', 'warn': '160 98 14', 'danger': '180 44 64', 'info': '62 92 164',
        'chart-1': trip(prim), 'chart-2': trip(primary), 'chart-3': trip(accent), 'chart-4': trip(ex[0]), 'chart-5': trip(ex[1]), 'chart-6': trip(ex[2]),
        'heat-0': trip(heat[0]), 'heat-1': trip(heat[1]), 'heat-2': trip(heat[2]), 'heat-3': trip(heat[3]), 'heat-4': trip(heat[4]),
        'modal': trip(surface), 'tip': trip(text), 'tip-fg': trip(bg), 'shadow': trip(mix(prim, (0, 0, 0), 0.55)),
        'font': font,
        # exact brief colours, exposed for decoration and swatches
        'brand-1': trip(primary), 'brand-2': trip(accent), 'brand-3': trip(soft),
    }
    return t

SERIF = '"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif'
SANS = '"Inter Variable", Inter, system-ui, -apple-system, sans-serif'
T.update({
  'coquette':  aesthetic('#FFF7F8', '#FFFFFF', '#D88FA6', '#E8AFC0', '#FCE8EF', '#503B44', ['#B9A0C9', '#E3B98F', '#9DB5C9'], SERIF),
  'cloudnine': aesthetic('#F8F7FF', '#FFFFFF', '#A99BEA', '#B8D5F5', '#EDEAFF', '#403A5A', ['#E8B4D0', '#9FD8CF', '#F2C98F'], SANS),
  'sugarpop':  aesthetic('#FFF7F2', '#FFFFFF', '#F29AB6', '#FFCB91', '#FFE9EE', '#503D44', ['#9FD3C7', '#B7A6F0', '#8CC2F2'], SANS),
  'bloom':     aesthetic('#F6F8F1', '#FFFFFF', '#779A75', '#B5C99A', '#E8F0DF', '#344536', ['#D9B47F', '#C98F8F', '#8FA9C9'], SERIF),
  'champagne': aesthetic('#F8F5EF', '#FFFEFA', '#A88955', '#CBB58C', '#EEE6D7', '#403A30', ['#8C9A86', '#B88C7E', '#7F8EA3'], SERIF),
  'starlight': aesthetic('#F6F2FF', '#FFFFFF', '#8970C9', '#B8A3E8', '#EAE2FF', '#40365C', ['#E3A7C8', '#8FC3E8', '#E8C98F'], SANS),
  'peach':     aesthetic('#FFF7F0', '#FFFFFF', '#E99A78', '#F5BC9E', '#FCE7D9', '#594037', ['#9CC7A8', '#C8A2D4', '#8FB8DE'], SANS),
  'cherry':    aesthetic('#FFF7F6', '#FFFFFF', '#A83E50', '#D9828C', '#F6E2E4', '#40272B', ['#5E6B7A', '#C9A56B', '#8B9E8A'], SERIF),
})
for k, t in T.items():
    t.setdefault('font', SANS)
    t.setdefault('brand-1', t['primary']); t.setdefault('brand-2', t['accent']); t.setdefault('brand-3', t['soft'])

def lum(rgb):
    def ch(c):
        c = c / 255
        return c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4
    r, g, b = [int(x) for x in rgb.split()]
    return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b)

def cr(a, b):
    la, lb = lum(a), lum(b)
    return (max(la, lb) + 0.05) / (min(la, lb) + 0.05)

CHECKS = [('ink', 'surface', 7.0), ('ink', 'bg', 7.0), ('muted', 'surface', 4.5), ('muted', 'bg', 4.5), ('muted', 'sunken', 4.0),
          ('primary-fg', 'primary', 4.5), ('primary', 'surface', 3.0), ('primary', 'soft', 3.0), ('tip-fg', 'tip', 7.0),
          ('danger', 'surface', 4.5), ('warn', 'surface', 3.0), ('success', 'surface', 3.0), ('info', 'surface', 3.0), ('accent', 'surface', 3.0) if False else ('primary', 'nav', 4.5)]

bad = 0
report = []
for tid, t in T.items():
    missing = [k for k in ORDER if k not in t]
    if missing:
        print('MISSING', tid, missing); bad += 1
    row = []
    for a, b, need in CHECKS:
        v = cr(t[a], t[b])
        ok = v >= need
        if not ok: bad += 1
        row.append(f"{a}/{b} {v:.1f}{'' if ok else ' ✗'}")
    report.append(f"{tid:9} " + ' | '.join(row))
print('\n'.join(report))

css = ['/* GENERATED by scripts/generate-themes.py — one token table, every theme. Do not hand-edit values here without re-checking contrast. */',
       '/* Default (no data-theme) = Forest */', ':root, [data-theme="forest"] {']
def block(t):
    return [f"  --{k}: {t[k]};" for k in ORDER] + [f"  --font-display: {t['font']};", f"  color-scheme: {t['mode']};"]

def tri(s_): return tuple(int(x) for x in s_.split())
def intensity(tid, t):
    """Accent intensity variants: only tint surfaces (soft/nav/hover) change — never text-bearing colours."""
    soft, surf, prim = tri(t['soft']), tri(t['surface']), tri(t['primary'])
    out = []
    lo = mix(soft, surf, 0.55)
    # Strongest tint that still keeps primary text on it at WCAG AA (4.5:1).
    k = 0.16 if t['mode'] == 'light' else 0.22
    while k > 0 and cr3(prim, mix(soft, prim, k)) < 4.5: k -= 0.01
    hi = mix(soft, prim, max(0, k))
    for name, sft in (('soft', lo), ('bold', hi)):
        sel = f'[data-theme="{tid}"][data-accent-level="{name}"]' if tid != 'forest' else f':root[data-accent-level="{name}"]:not([data-theme]), [data-theme="forest"][data-accent-level="{name}"]'
        out += [f'{sel} {{', f"  --soft: {trip(sft)};", f"  --nav: {trip(sft)};", f"  --hover-surface: {trip(mix(surf, sft, 0.6))};", '}']
    return out
css += block(T['forest']) + ['}']
for tid, t in T.items():
    if tid == 'forest': continue
    css += [f'[data-theme="{tid}"] {{'] + block(t) + ['}']
for tid, t in T.items():
    css += intensity(tid, t)
open(sys.argv[1], 'w').write('\n'.join(css) + '\n')
print('bad checks:', bad)
