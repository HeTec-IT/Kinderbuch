"""Papierwelt: SVG zeichnen und als WebP backen (Papierstruktur + Schatten)."""
import asyncio,math,random,sys,os
from playwright.async_api import async_playwright
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','img','')
INK='#1F2A56'
DEFS='''<defs>
<filter id="p" x="-15%" y="-15%" width="130%" height="135%" color-interpolation-filters="sRGB">
 <feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="4" seed="7" result="n"/>
 <feDiffuseLighting in="n" surfaceScale=".8" diffuseConstant="1.02" lighting-color="#fff" result="l"><feDistantLight azimuth="235" elevation="58"/></feDiffuseLighting>
 <feComposite in="l" in2="SourceGraphic" operator="in" result="lt"/>
 <feBlend in="SourceGraphic" in2="lt" mode="multiply" result="t"/>
 <feComponentTransfer in="t" result="t2"><feFuncR type="linear" slope="1.17"/><feFuncG type="linear" slope="1.17"/><feFuncB type="linear" slope="1.17"/></feComponentTransfer>
 <feGaussianBlur in="SourceAlpha" stdDeviation="S2" result="b"/><feOffset in="b" dx="0" dy="S1" result="o"/>
 <feFlood flood-color="#16204a" flood-opacity=".34"/><feComposite in2="o" operator="in" result="sh"/>
 <feMerge><feMergeNode in="sh"/><feMergeNode in="t2"/></feMerge></filter>
</defs>'''
def defs(s=4): return DEFS.replace('S1',str(s)).replace('S2',str(s*.9))
def g(inner,extra=''): return f'<g filter="url(#p)" {extra}>{inner}</g>'
def P(d,f,extra=''): return g(f'<path d="{d}" fill="{f}" {extra}/>')
def C(x,y,r,f,ry=None): return g(f'<ellipse cx="{x}" cy="{y}" rx="{r}" ry="{ry or r}" fill="{f}"/>')
def R(x,y,w,h,f,rx=0,extra=''): return g(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{f}" {extra}/>')
def auge(x,y,r=9): return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{INK}"/><circle cx="{x+r*.32}" cy="{y-r*.35}" r="{r*.34}" fill="#fff"/>'
def zu(x,y,w=13): return f'<path d="M{x-w} {y} q{w} {w} {2*w} 0" fill="none" stroke="{INK}" stroke-width="5" stroke-linecap="round"/>'
def mund(x,y,w=14,s=5): return f'<path d="M{x-w} {y} q{w} {w*1.1} {2*w} 0" fill="none" stroke="{INK}" stroke-width="{s}" stroke-linecap="round"/>'
def backe(x,y,r=9): return f'<circle cx="{x}" cy="{y}" r="{r}" fill="#F58FA8" opacity=".8"/>'
B={}   # name -> (breite, hoehe, skalierung, svg-inhalt, schatten)
rnd=random.Random(5)
def blob(cx,cy,rx,ry,n=9,j=.12,seed=1):
    r=random.Random(seed); pts=[]
    for i in range(n):
        a=2*math.pi*i/n; k=1+r.uniform(-j,j); pts.append((cx+rx*k*math.cos(a),cy+ry*k*math.sin(a)))
    d=f'M{(pts[0][0]+pts[-1][0])/2:.1f} {(pts[0][1]+pts[-1][1])/2:.1f}'
    for i in range(n):
        q=pts[i]; m=((pts[i][0]+pts[(i+1)%n][0])/2,(pts[i][1]+pts[(i+1)%n][1])/2); d+=f' Q{q[0]:.1f} {q[1]:.1f} {m[0]:.1f} {m[1]:.1f}'
    return d+'Z'
def wolkig(cx,cy,rx,ry,n=10,b=.26):
    """Wolken-/Laubform aus Bogen"""
    d='';pts=[(cx+rx*math.cos(2*math.pi*i/n-math.pi/2),cy+ry*math.sin(2*math.pi*i/n-math.pi/2)) for i in range(n)]
    d=f'M{pts[0][0]:.1f} {pts[0][1]:.1f}'
    for i in range(1,n+1):
        x,y=pts[i%n]; x0,y0=pts[i-1]; r=math.hypot(x-x0,y-y0)*(.5+b); d+=f' A{r:.1f} {r:.1f} 0 0 1 {x:.1f} {y:.1f}'
    return d+'Z'
def stern(cx,cy,r,f,k=.5,rot=-90):
    p=' '.join(f'{cx+(r if i%2==0 else r*k)*math.cos(math.radians(rot+36*i)):.1f},{cy+(r if i%2==0 else r*k)*math.sin(math.radians(rot+36*i)):.1f}' for i in range(10))
    return g(f'<polygon points="{p}" fill="{f}" stroke="{f}" stroke-width="{r*.12}" stroke-linejoin="round"/>')
# ---------- Orte mit Fenster (Loch wird per Maske ausgestanzt) ----------
def ort(name,w,h,cx,cy,r,inhalt,rahmen='#FFFDF7',danach=''):
    ring=g(f'<path fill-rule="evenodd" d="M{cx-r-20} {cy}a{r+20} {r+20} 0 1 0 {2*r+40} 0a{r+20} {r+20} 0 1 0 {-2*r-40} 0Z M{cx-r} {cy}a{r} {r} 0 1 0 {2*r} 0a{r} {r} 0 1 0 {-2*r} 0Z" fill="{rahmen}"/>')
    B['ort-'+name]=(w,h,1.35,f'<mask id="m"><rect width="{w}" height="{h}" fill="#fff"/><circle cx="{cx}" cy="{cy}" r="{r}" fill="#000"/></mask><g mask="url(#m)">{inhalt}</g>{ring}{danach}',6)
# Ballon
st=''.join(f'<path d="M300 20 C{300+x} 60 {300+x} 440 300 520" fill="none" stroke="{c}" stroke-width="{w}"/>' for x,c,w in((-250,'#FFC72C',62),(250,'#FFC72C',62)))
ballon='<path d="M300 18 C470 18 560 140 560 262 C560 380 440 470 372 556 L228 556 C160 470 40 380 40 262 C40 140 130 18 300 18Z"'
fah=''.join(f'<path d="M{70+i*66} {472-abs(i-3.5)*-6} l58 0 l-29 50z" fill="{["#FFC72C","#FFFDF7","#4FB0D8"][i%3]}"/>' for i in range(8))
ort('ballon',600,780,300,262,172,
 g(f'<path d="M238 552 L252 660 M362 552 L348 660" stroke="#8A5A3B" stroke-width="8"/>')+
 g(ballon+' fill="#E9493B"/>')+
 g(f'<clipPath id="bc">{ballon}/></clipPath><g clip-path="url(#bc)"><path d="M300 0 C60 90 60 420 262 570 L150 570 L-20 300Z" fill="#FFC72C"/><path d="M300 0 C540 90 540 420 338 570 L450 570 L620 300Z" fill="#FFC72C"/><path d="M150 -10 C-20 150 30 400 180 560 L60 560 L-60 200Z" fill="#E9493B"/><path d="M450 -10 C620 150 570 400 420 560 L540 560 L660 200Z" fill="#E9493B"/></g>')+
 R(226,540,148,26,'#FFFDF7',12)+R(232,652,136,104,'#B9783F',22)+''.join(f'<path d="M240 {676+i*22} h120" stroke="#8A5A3B" stroke-width="6" stroke-linecap="round" opacity=".7"/>' for i in range(3))+R(222,644,156,24,'#8A5A3B',12))
# Haus
ort('haus',600,780,300,392,168,
 R(418,70,62,150,'#B5433A',6)+R(408,60,82,26,'#FFFDF7',8)+
 P('M78 300 H522 V764 H78Z','#FFD45E')+P('M300 62 L590 318 Q598 340 572 342 L28 342 Q2 340 10 318Z','#E9493B')+
 '<clipPath id="dc"><path d="M300 76 L566 314 H34Z"/></clipPath><g clip-path="url(#dc)">'+''.join(f'<path d="M{-10+k*68-(r%2)*34} {306-r*50} a34 30 0 0 0 68 0" fill="none" stroke="#B5332A" stroke-width="7" opacity=".5"/>' for r in range(1,6) for k in range(0,10))+'</g>'+
 P('M250 764 V668 Q250 618 300 618 Q350 618 350 668 V764Z','#2F7FB8')+C(334,700,8,'#FFC72C')+
 R(104,640,92,78,'#FFFDF7',10)+R(112,648,76,62,'#8FD3EE',6)+'<path d="M150 648 v62 M112 679 h76" stroke="#FFFDF7" stroke-width="8"/>'+
 R(404,640,92,78,'#FFFDF7',10)+R(412,648,76,62,'#8FD3EE',6)+'<path d="M450 648 v62 M412 679 h76" stroke="#FFFDF7" stroke-width="8"/>'+
 ''.join(C(x,724,14,c) for x,c in((112,'#F58FA8'),(136,'#FFFDF7'),(162,'#F58FA8'),(188,'#E9493B'),(412,'#FFFDF7'),(438,'#F58FA8'),(464,'#E9493B'),(488,'#FFFDF7'))))
# Pilz
ort('pilz',600,780,300,470,160,
 P('M150 420 Q120 640 96 740 Q300 790 504 740 Q480 640 450 420Z','#FFF3DC')+
 P('M300 28 C520 28 596 250 590 340 Q588 378 540 372 Q300 330 60 372 Q12 378 10 340 C4 250 80 28 300 28Z','#E0352E')+
 C(300,112,46,'#FFFDF7',38)+C(152,186,40,'#FFFDF7',44)+C(450,186,40,'#FFFDF7',44)+C(80,304,26,'#FFFDF7',30)+C(522,304,26,'#FFFDF7',30)+C(300,250,34,'#FFFDF7',28)+
 P('M262 764 V706 Q262 668 300 668 Q338 668 338 706 V764Z','#8A5A3B')+C(326,724,6,'#FFC72C')+
 P('M60 770 q14 -58 26 0 q10 -74 26 0 q14 -48 22 0Z','#3E9B5A')+P('M466 770 q14 -58 26 0 q10 -74 26 0 q14 -48 22 0Z','#3E9B5A'))
# Rakete
ort('rakete',600,780,300,338,158,
 P('M244 640 Q220 720 262 772 Q276 742 300 778 Q326 742 340 772 Q380 720 356 640Z','#FF9A2E')+P('M268 640 Q258 700 300 742 Q342 700 332 640Z','#FFDF5E')+
 P('M112 440 Q20 520 42 668 Q110 600 190 606Z','#E9493B')+P('M488 440 Q580 520 558 668 Q490 600 410 606Z','#E9493B')+
 P('M300 8 C440 90 512 230 500 396 Q488 540 424 640 H176 Q112 540 100 396 C88 230 160 90 300 8Z','#F4F8FB')+
 P('M300 8 C360 44 410 92 442 150 Q300 196 158 150 C190 92 240 44 300 8Z','#E9493B')+
 R(168,612,264,44,'#2F7FB8',18)+P('M282 520 h36 v120 h-36z','#E9493B')+
 ''.join(C(x,y,8,'#9FB4C8') for x,y in((168,200),(432,200),(140,470),(460,470),(212,560),(388,560))))
# Baum
ort('baum',600,780,300,290,164,
 P('M246 470 Q254 660 196 772 H404 Q346 660 354 470Z','#9A6237')+'<path d="M282 560 q-10 90 -26 170 M322 590 q8 80 24 150" stroke="#7A4A28" stroke-width="9" fill="none" stroke-linecap="round"/>'+
 P(wolkig(300,290,232,218,11,.2),'#2F8F5B')+P(wolkig(300,280,196,184,10,.16),'#57B558')+
 ''.join(C(x,y,17,'#E9493B')+f'<path d="M{x} {y-15} q4 -12 12 -12" stroke="#7A4A28" stroke-width="5" fill="none"/>' for x,y in((92,214),(508,222),(132,420),(470,424),(300,524)))+
 C(446,586,34,'#3E93D0',28)+P('M476 582 l26 8 l-24 12z','#FFC72C')+P('M424 580 q-36 -6 -52 18 q34 12 56 0z','#2F7FB8')+auge(458,578,6)+'<path d="M350 612 h120" stroke="#9A6237" stroke-width="14" stroke-linecap="round"/>')
# ---------- Tiere 320x320 ----------
def tier(n,s): B['tier-'+n]=(320,320,1.3,s,4)
tier('fuchs',P('M214 292 Q322 284 306 176 Q300 136 268 150 Q262 220 196 250Z','#F0762B')+P('M306 176 Q300 136 268 150 Q262 168 262 184 Q284 168 306 184Z','#FFFDF7')+
 P('M92 298 Q84 176 160 168 Q236 176 228 298 Q160 316 92 298Z','#F0762B')+P('M124 302 Q120 214 160 206 Q200 214 196 302Z','#FFFDF7')+
 P('M66 42 L112 84 H208 L254 42 Q270 118 236 156 Q200 196 160 206 Q120 196 84 156 Q50 118 66 42Z','#F0762B')+P('M80 62 L104 86 L82 110Z','#5A2E20')+P('M240 62 L216 86 L238 110Z','#5A2E20')+
 P('M84 146 Q130 140 160 176 Q190 140 236 146 Q206 190 160 206 Q114 190 84 146Z','#FFFDF7')+auge(122,126,11)+auge(198,126,11)+C(160,186,13,INK,10)+backe(98,158,10)+backe(222,158,10))
tier('hase',P('M108 130 Q70 20 104 14 Q140 20 146 128Z','#E8DCCB')+P('M212 130 Q250 20 216 14 Q180 20 174 128Z','#E8DCCB')+P('M116 116 Q96 42 107 36 Q126 44 132 116Z','#F58FA8')+P('M204 116 Q224 42 213 36 Q194 44 188 116Z','#F58FA8')+
 C(244,258,26,'#FFFDF7')+P('M84 300 Q70 196 160 190 Q250 196 236 300 Q160 314 84 300Z','#E8DCCB')+C(160,262,44,'#FFFDF7',42)+C(160,152,80,'#E8DCCB',66)+auge(128,142,11)+auge(192,142,11)+P('M148 162 h24 l-12 14z','#F06A8A')+
 f'<path d="M160 176 v10 m-16 2 q16 12 32 0" stroke="{INK}" stroke-width="5" fill="none" stroke-linecap="round"/>'+R(150,192,20,18,'#FFFDF7',4)+backe(104,172,12)+backe(216,172,12)+C(116,300,28,'#FFFDF7',14)+C(204,300,28,'#FFFDF7',14))
zack='M30 262 '+' '.join(f'L{160+ (138 if i%2==0 else 108)*math.cos(math.radians(180+i*8.6)):.0f} {232+(150 if i%2==0 else 116)*math.sin(math.radians(180+i*8.6)):.0f}' for i in range(22))+' L292 262 Q160 300 30 262Z'
tier('igel',P(zack,'#6B4530')+P('M70 266 Q60 150 160 140 Q260 150 250 266Z','#845639')+P('M58 272 Q30 262 22 240 Q50 232 66 206 Q100 168 150 196 Q186 236 168 280 Q110 300 58 272Z','#F2CFA0')+C(24,240,13,INK)+auge(82,224,10)+mund(70,258,12)+backe(108,250,12)+C(108,290,22,'#C98F5A',12)+C(224,284,22,'#C98F5A',12)+C(196,98,20,'#E9493B')+f'<path d="M196 82 q4 -14 14 -16" stroke="#3E7A3A" stroke-width="6" fill="none"/>')
tier('eule',P('M58 66 L106 96 H214 L262 66 Q280 130 268 200 Q262 296 160 302 Q58 296 52 200 Q40 130 58 66Z','#8A5FC4')+P('M102 210 Q160 160 218 210 Q222 290 160 294 Q98 290 102 210Z','#F3DDF7')+
 ''.join(f'<path d="M{124+i*24-(r%2)*12} {222+r*20} q12 12 24 0" stroke="#8A5FC4" stroke-width="5" fill="none"/>' for r in range(3) for i in range(3+(r%2)))+
 C(112,140,44,'#FFFDF7')+C(208,140,44,'#FFFDF7')+C(116,142,22,INK)+C(204,142,22,INK)+'<circle cx="124" cy="134" r="8" fill="#fff"/><circle cx="212" cy="134" r="8" fill="#fff"/>'+P('M146 160 h28 l-14 30z','#FFC72C')+
 P('M54 180 Q24 230 66 280 Q92 250 84 196Z','#6C45A6')+P('M266 180 Q296 230 254 280 Q228 250 236 196Z','#6C45A6')+P('M118 298 q10 -14 20 0 q10 -14 20 0z M164 298 q10 -14 20 0 q10 -14 20 0z','#FFC72C'))
tier('schaf',R(96,240,24,66,'#3A3550',10)+R(140,246,24,62,'#3A3550',10)+R(206,246,24,62,'#3A3550',10)+R(244,240,24,66,'#3A3550',10)+P(wolkig(184,176,108,84,11,.16),'#FFFDF7')+P('M44 120 Q52 92 96 96 Q140 92 146 122 Q146 196 96 206 Q46 196 44 120Z','#4A4466')+P('M46 128 Q14 126 12 148 Q34 160 54 146Z','#4A4466')+P('M144 128 Q176 126 178 148 Q156 160 136 146Z','#4A4466')+
 P(wolkig(96,92,46,26,7,.2),'#FFFDF7')+''.join(f'<circle cx="{x}" cy="142" r="11" fill="#fff"/><circle cx="{x+1}" cy="143" r="6.5" fill="{INK}"/>' for x in(76,116))+f'<path d="M82 178 q14 12 28 0" stroke="#F58FA8" stroke-width="5" fill="none" stroke-linecap="round"/>')
tier('kuh',P('M84 300 Q72 196 160 190 Q248 196 236 300 Q160 316 84 300Z','#FFFDF7')+P('M176 196 Q244 202 236 290 Q196 276 190 240 Q196 214 176 196Z','#3A3550')+P('M70 96 Q20 74 14 112 Q36 142 78 128Z','#3A3550')+P('M250 96 Q300 74 306 112 Q284 142 242 128Z','#FFFDF7')+P('M96 62 Q78 24 98 14 Q116 30 120 58Z','#F2CFA0')+P('M224 62 Q242 24 222 14 Q204 30 200 58Z','#F2CFA0')+
 P('M76 78 Q160 30 244 78 Q258 160 222 204 Q160 236 98 204 Q62 160 76 78Z','#FFFDF7')+P('M76 78 Q104 56 140 54 Q156 110 122 142 Q96 152 76 136 Q70 104 76 78Z','#3A3550')+C(160,186,72,'#F7A6B8',42)+C(136,182,8,'#C9607C',10)+C(184,182,8,'#C9607C',10)+mund(160,204,16)+f'<circle cx="122" cy="116" r="16" fill="#fff"/>'+auge(122,118,10)+auge(198,118,10)+C(160,296,18,'#FFC72C')+R(140,262,40,14,'#E9493B',7))
tier('frosch',P('M60 290 Q10 280 30 232 Q60 210 96 250Z','#3E9B4A')+P('M260 290 Q310 280 290 232 Q260 210 224 250Z','#3E9B4A')+P('M64 196 Q70 120 160 116 Q250 120 256 196 Q262 292 160 300 Q58 292 64 196Z','#62BF4E')+C(104,106,40,'#62BF4E')+C(216,106,40,'#62BF4E')+C(104,104,27,'#FFFDF7')+C(216,104,27,'#FFFDF7')+auge(108,106,14)+auge(212,106,14)+P('M100 236 Q160 210 220 236 Q216 290 160 294 Q104 290 100 236Z','#C9E88A')+
 f'<path d="M92 176 Q160 226 228 176" stroke="{INK}" stroke-width="7" fill="none" stroke-linecap="round"/>'+backe(88,166,13)+backe(232,166,13)+C(92,296,34,'#3E9B4A',12)+C(228,296,34,'#3E9B4A',12))
tier('ente',P('M40 210 Q20 170 54 156 Q110 196 170 176 Q250 160 284 196 Q296 300 168 302 Q58 300 40 210Z','#FFC72C')+C(222,112,68,'#FFC72C',66)+P('M276 104 Q314 104 312 124 Q300 142 268 136Z','#F0762B')+auge(236,98,11)+backe(218,134,12)+P('M90 216 Q150 190 206 220 Q190 274 130 268 Q96 256 90 216Z','#F2A91E')+P('M200 52 q-4 -28 14 -38 q2 20 18 20 q-8 12 -10 20z','#FFC72C')+P('M130 300 q14 -20 26 0z M180 300 q14 -20 26 0z','#F0762B'))
tier('schwein',R(88,256,30,50,'#E8829B',12)+R(200,256,30,50,'#E8829B',12)+f'<path d="M262 200 q34 -14 22 12 q-16 22 -24 2 q4 -18 30 -6" stroke="#E8829B" stroke-width="9" fill="none" stroke-linecap="round"/>'+P('M54 196 Q60 116 160 110 Q262 116 266 196 Q262 290 160 292 Q58 290 54 196Z','#F7A6B8')+P('M74 138 Q58 62 84 62 Q122 76 136 116Z','#E8829B')+P('M246 138 Q262 62 236 62 Q198 76 184 116Z','#E8829B')+C(160,206,46,'#E8829B',34)+C(144,206,8,'#A84A66',12)+C(176,206,8,'#A84A66',12)+auge(112,172,11)+auge(208,172,11)+mund(160,254,16)+backe(90,206,13)+backe(230,206,13))
tier('elefant',R(92,250,44,56,'#6F93C4',14)+R(192,250,44,56,'#6F93C4',14)+P('M70 226 Q76 160 164 158 Q254 162 256 228 Q252 288 164 290 Q74 286 70 226Z','#86AADA')+P('M100 64 Q6 34 8 122 Q16 198 96 180Z','#6F93C4')+P('M220 64 Q314 34 312 122 Q304 198 224 180Z','#6F93C4')+P('M90 86 Q34 72 36 126 Q44 168 90 158Z','#F7B6C4')+P('M230 86 Q286 72 284 126 Q276 168 230 158Z','#F7B6C4')+
 P('M78 112 Q86 36 160 34 Q234 36 242 112 Q240 192 160 198 Q80 192 78 112Z','#93B6E4')+P('M132 140 Q160 126 188 140 Q184 196 190 222 Q200 246 222 236 Q240 234 238 254 Q226 282 186 272 Q146 256 138 200Z','#7FA4D6')+auge(118,112,12)+auge(202,112,12)+backe(102,146,13)+backe(218,146,13)+'<path d="M146 168 q16 8 34 0 M146 194 q17 8 36 0 M152 220 q18 8 38 -2" stroke="#5F86BC" stroke-width="5" fill="none" stroke-linecap="round"/>')
tier('katze',f'<g filter="url(#p)"><path d="M232 282 Q300 276 290 206 Q286 176 300 160" stroke="#8C96A8" stroke-width="28" fill="none" stroke-linecap="round"/></g>'+P('M92 300 Q80 196 160 190 Q240 196 228 300 Q160 314 92 300Z','#8C96A8')+C(160,264,40,'#FFFDF7',42)+P('M74 36 L122 74 H198 L246 36 Q264 110 240 158 Q206 200 160 200 Q114 200 80 158 Q56 110 74 36Z','#8C96A8')+P('M86 58 L110 78 L88 102Z','#F58FA8')+P('M234 58 L210 78 L232 102Z','#F58FA8')+'<path d="M160 72 v26 M140 76 l4 20 M180 76 l-4 20" stroke="#616B7E" stroke-width="8" stroke-linecap="round"/>'+
 C(160,160,40,'#FFFDF7',30)+auge(118,128,12)+auge(202,128,12)+P('M149 146 h22 l-11 12z','#F06A8A')+f'<path d="M160 158 v8 m-16 2 q8 10 16 0 q8 10 16 0 M96 156 l-34 -6 M96 166 l-34 6 M224 156 l34 -6 M224 166 l34 6" stroke="{INK}" stroke-width="4.5" fill="none" stroke-linecap="round"/>'+C(128,298,24,'#FFFDF7',12)+C(192,298,24,'#FFFDF7',12))
tier('dino',P('M226 300 Q316 300 312 226 Q280 262 224 236Z','#3E9B6E')+''.join(P(f'M{x} {y} l{a} {b} l{c} {d}z','#FFC72C') for x,y,a,b,c,d in((150,54,34,-34,14,44),(192,76,40,-14,-10,46),(208,124,42,2,-18,42),(220,178,40,10,-24,36)))+
 P('M100 302 Q84 210 124 176 Q60 176 46 128 Q40 62 110 46 Q190 36 212 100 Q226 150 234 210 Q246 270 232 302Z','#57B58A')+P('M120 302 Q108 226 142 194 Q176 210 176 302Z','#D8F0B8')+auge(122,98,13)+f'<path d="M58 138 Q92 158 130 142" stroke="{INK}" stroke-width="6" fill="none" stroke-linecap="round"/>'+backe(136,132,12)+f'<circle cx="62" cy="106" r="4" fill="{INK}"/>'+P('M110 220 q-34 4 -36 24 q20 12 44 0z','#3E9B6E')+C(122,300,28,'#3E9B6E',13)+C(206,300,28,'#3E9B6E',13))
B['schnecke']=(200,150,1,P('M12 126 Q8 96 34 92 Q44 60 58 64 Q70 68 62 98 Q110 104 190 128 Q192 140 176 140 H28 Q14 140 12 126Z','#F2CFA0')+'<path d="M40 70 L26 34 M56 66 L60 30" stroke="#F2CFA0" stroke-width="7" stroke-linecap="round"/><circle cx="26" cy="32" r="8" fill="#F2CFA0"/><circle cx="60" cy="28" r="8" fill="#F2CFA0"/>'+auge(38,92,6)+mund(36,108,8,4)+C(122,78,54,'#E9493B')+'<path d="M122 78 m-4 2 a10 10 0 1 1 14 6 a24 24 0 1 1 8 -28 a36 36 0 1 1 -54 -14" fill="none" stroke="#FFC72C" stroke-width="8" stroke-linecap="round"/>',3)
# ---------- Ei ----------
EI='M110 12 C168 12 206 100 206 168 C206 232 164 268 110 268 C56 268 14 232 14 168 C14 100 52 12 110 12Z'
MUST='<clipPath id="ec"><path d="'+EI+'"/></clipPath><g clip-path="url(#ec)"><path d="M0 120 q18 -22 37 0 t37 0 t37 0 t37 0 t37 0 t37 0 v34 q-18 -22 -37 0 t-37 0 t-37 0 t-37 0 t-37 0 t-37 0z" fill="#E9493B"/><path d="M0 196 q18 -20 37 0 t37 0 t37 0 t37 0 t37 0 t37 0 v24 q-18 -20 -37 0 t-37 0 t-37 0 t-37 0 t-37 0 t-37 0z" fill="#2F9FC8"/>'+''.join(f'<circle cx="{x}" cy="{y}" r="9" fill="#FFC72C"/>' for x,y in((74,74),(110,62),(146,74),(50,178),(90,180),(130,180),(170,178),(70,246),(110,248),(150,246)))+'</g>'
def riss(n):
    d=['M112 40 l-16 26 l24 18 l-18 26','M102 110 l26 20 l-14 24 M96 66 l-34 12 l-10 28 M120 84 l36 6 l16 26','M114 154 l-30 18 l-26 -8 l-22 16 M114 154 l34 14 l20 -12 l26 18 M52 106 l-22 10']
    return ''.join(f'<path d="{x}" stroke="{INK}" stroke-width="5" fill="none" stroke-linejoin="round" stroke-linecap="round"/>' for x in d[:n])
for n in range(4): B[f'ei-{n}']=(220,290,1.3,g(f'<path d="{EI}" fill="#FFFDF7"/>{MUST}')+riss(n),5)
Z='14 168 L40 146 L66 172 L92 144 L118 174 L144 146 L172 172 L206 150'
B['ei-oben']=(220,290,1.3,g(f'<clipPath id="eo"><path d="M0 0H220V150 L{Z.split(" L")[-1]} '+' '.join('L'+x for x in reversed(Z.split(' L')[1:-1]))+' L14 168 L0 160Z"/></clipPath><g clip-path="url(#eo)"><path d="'+EI+'" fill="#FFFDF7"/>'+MUST+'</g>'),5)
B['ei-unten']=(220,290,1.3,g(f'<clipPath id="eu"><path d="M0 290V168 L{Z} L220 150V290Z"/></clipPath><g clip-path="url(#eu)"><path d="'+EI+'" fill="#FFFDF7"/>'+MUST+'</g>'),5)
# ---------- Memory-Haus (Hühnerhaus mit Eiern) ----------
def klein(k,x,y,s,dreh=0): return f'<g transform="translate({x},{y}) rotate({dreh}) scale({s})">{B[k][3]}</g>'
def halme_(x0,x1,y,h,f,seed,schritt=13):
    """Strohkante: lauter kurze Halme nach unten"""
    r=random.Random(seed); d=f'M{x0} {y-16} L{x1} {y-16} '; x=x1
    while x>x0: d+=f'L{x:.0f} {y+r.uniform(.45,1)*h:.0f} L{x-schritt/2:.0f} {y+r.uniform(0,.3)*h:.0f} '; x-=schritt
    return P(d+'Z',f)
huhn=(P('M352 70 Q404 20 410 74 Q410 112 366 118Z','#F3EBDD')+P('M196 74 Q196 22 244 22 Q280 24 290 62 Q330 84 380 62 Q396 138 304 146 Q206 146 196 74Z','#FFFDF7')+
 P('M222 26 q-6 -30 14 -26 q4 -18 18 -4 q18 -10 16 14 q2 10 -8 16z','#E9493B')+P('M198 62 l-28 12 l28 10z','#FFC72C')+P('M200 86 q-10 22 6 26 q14 -4 8 -24z','#E9493B')+auge(226,62,9)+backe(246,82,9)+P('M288 88 Q330 76 352 92 Q338 126 302 120 Q288 110 288 88Z','#F3EBDD'))
ort('memory',600,780,300,440,166,
 R(118,660,34,112,'#8A5A3B',6)+R(448,660,34,112,'#8A5A3B',6)+
 R(78,262,444,430,'#2FA39A',10)+''.join(f'<path d="M{x} 268 V688" stroke="#1F7F79" stroke-width="6" opacity=".55"/>' for x in range(152,500,74))+
 R(66,676,468,28,'#FFFDF7',8)+R(70,270,26,420,'#FFFDF7',8)+R(504,270,26,420,'#FFFDF7',8)+
 f'<g transform="translate(0,16)">{huhn}</g>'+
 P('M150 138 H450 L588 286 Q590 300 574 300 H26 Q10 300 12 286Z','#F2B632')+''.join(f'<path d="M{190+i*44} 146 L{92+i*83} 292" stroke="#C98A1C" stroke-width="5" opacity=".5"/>' for i in range(6))+
 halme_(18,582,300,34,'#FFD45E',3)+halme_(146,454,148,22,'#FFD45E',4)+
 P('M236 700 H364 L392 776 H208Z','#B9783F')+''.join(f'<path d="M{232-i*7} {716+i*19} H{368+i*7}" stroke="#8A5A3B" stroke-width="7" stroke-linecap="round"/>' for i in range(3))+
 klein('ei-0',66,676,.36,-8)+klein('ei-1',136,690,.31,9)+klein('ei-0',436,692,.31,-6)+klein('ei-2',492,676,.36,8))
B['memory-fenster']=(500,500,1.2,'<rect width="500" height="500" fill="#5B3A24"/>'+R(-20,-20,540,540,'#6E4A30')+''.join(f'<path d="M{x} 0 V500" stroke="#533420" stroke-width="7"/>' for x in range(70,500,90))+
 klein('ei-0',18,176,.86,-10)+klein('ei-0',300,182,.86,10)+f'<g transform="translate(110,100) scale(.88)">{B["tier-dino"][3]}</g>'+klein('ei-oben',168,18,.74,-12)+klein('ei-unten',116,112,1.22)+
 P('M-20 462 '+' '.join(f'L{x} {432+(x*37%23)} L{x+9} 462' for x in range(-12,520,18))+' V520 H-20Z','#F2B632')+P('M-20 488 '+' '.join(f'L{x} {462+(x*29%19)} L{x+8} 488' for x in range(-16,520,16))+' V520 H-20Z','#FFD45E'),5)
r=random.Random(12)
B['nest']=(320,150,1.3,P('M14 60 Q8 140 90 146 H230 Q312 140 306 60 Q300 44 270 62 Q160 104 50 62 Q20 44 14 60Z','#D99A26')+
 ''.join(g(f'<path d="M{x:.0f} {y:.0f} q{l/2:.0f} {b:.0f} {l:.0f} {c:.0f}" stroke="{f}" stroke-width="7" fill="none" stroke-linecap="round"/>') for x,y,l,b,c,f in ((r.uniform(14,210),r.uniform(74,130),r.uniform(60,110),r.uniform(4,26),r.uniform(-16,10),r.choice(['#FFD45E','#F2B632','#FFE08A'])) for _ in range(20)) if True),4)
B['tier-stern']=(320,320,1.3,stern(160,168,146,'#FFC72C',.56)+f'<g transform="translate(0,10)">{auge(126,150,14)}{auge(194,150,14)}{backe(96,180,14)}{backe(224,180,14)}<path d="M132 182 q28 32 56 0" stroke="{INK}" stroke-width="8" fill="none" stroke-linecap="round"/></g>',5)
r=random.Random(3); BR=100
B['stall']=(600,600,1,''.join(g(f'<rect x="{x-BR/2+2}" y="-30" width="{BR-4}" height="660" fill="{["#2E8F8A","#2B8782","#33968F"][(x//BR)%3]}"/>') for x in range(-BR,800,BR))+'<rect width="600" height="600" fill="none"/>'+''.join(f'<path d="M{x} -10 V610" stroke="#1C625E" stroke-width="5"/>' for x in range(50,600,BR))+''.join(f'<circle cx="{x}" cy="{y}" r="5" fill="#1C625E"/>' for x in range(100,700,BR) for y in (60,540)),0.01)
# ---------- Himmel ----------
strahl=' '.join(f'{200+(190 if i%2==0 else 142)*math.cos(math.radians(i*11.25)):.0f},{200+(190 if i%2==0 else 142)*math.sin(math.radians(i*11.25)):.0f}' for i in range(32))
B['sonne']=(400,400,1,g(f'<polygon points="{strahl}" fill="#FF9F2E"/>')+C(200,200,126,'#FFCF33')+f'<g transform="translate(0,6)">{auge(160,186,13)}{auge(240,186,13)}{backe(132,218,16)}{backe(268,218,16)}<path d="M170 222 q30 30 60 0" stroke="{INK}" stroke-width="8" fill="none" stroke-linecap="round"/></g>',6)
B['mond']=(400,400,1,P('M236 30 A172 172 0 1 0 368 262 A140 140 0 1 1 236 30Z','#FFE9A3')+zu(138,214,16)+f'<path d="M168 268 q20 14 36 -4" stroke="{INK}" stroke-width="7" fill="none" stroke-linecap="round"/>'+backe(112,250,15)+stern(300,130,30,'#FFE9A3')+stern(352,196,17,'#FFE9A3'),6)
B['wolke-1']=(520,260,1,P('M70 220 Q10 216 18 160 Q30 112 88 124 Q96 52 176 46 Q236 44 262 92 Q306 56 362 84 Q404 108 398 148 Q470 130 496 172 Q506 218 450 220Z','#FFFDF7'),5)
B['wolke-2']=(420,210,1,P('M58 176 Q10 170 20 126 Q36 90 84 102 Q100 40 168 40 Q226 44 244 92 Q296 70 330 104 Q386 96 400 138 Q404 176 352 178Z','#FFFDF7'),5)
# ---------- Landschaft (kachelbar, 2000 breit) ----------
W=2000
def kachel(s): return f'<g>{s}</g><g transform="translate({-W},0)">{s}</g><g transform="translate({W},0)">{s}</g>'
def welle(y0,amps,h,seed):
    r=random.Random(seed); ph=[r.uniform(0,6.28) for _ in amps]
    f=lambda x: y0+sum(a*math.sin(2*math.pi*(i+1)*x/W+ph[i]) for i,a in enumerate(amps))
    return f,'M'+' L'.join(f'{x} {f(x):.1f}' for x in range(-300,W+301,20))+f' L{W+300} {h+40} L-300 {h+40}Z'
def berg(x,y,w,h,c,c2): return P(f'M{x-w/2} {y} L{x} {y-h} L{x+w/2} {y}Z',c)+P(f'M{x} {y-h} L{x-w*.14} {y-h*.72} L{x-w*.05} {y-h*.78} L{x+w*.02} {y-h*.66} L{x+w*.08} {y-h*.77} L{x+w*.14} {y-h*.72}Z',c2)
B['land-berge']=(W,460,1,kachel(berg(180,470,620,330,'#8E97D6','#FFFDF7')+berg(1240,470,700,390,'#8E97D6','#FFFDF7')+berg(1780,470,560,280,'#8E97D6','#FFFDF7')+berg(620,470,640,410,'#747DC6','#FFFDF7')+berg(1520,470,480,250,'#747DC6','#FFFDF7')+berg(930,470,420,210,'#747DC6','#FFFDF7')),6)
def tanne(x,y,s,c='#1F7A5C'): return R(x-6*s,y-18*s,12*s,22*s,'#8A5A3B')+''.join(P(f'M{x-(46-i*10)*s} {y-(14+i*32)*s} L{x} {y-(76+i*34)*s} L{x+(46-i*10)*s} {y-(14+i*32)*s}Z',c) for i in range(3))
def laub(x,y,s,c='#2F8F5B'): return R(x-8*s,y-50*s,16*s,54*s,'#8A5A3B',4)+P(wolkig(x,y-92*s,50*s,54*s,8,.18),c)
def haeusl(x,y,s,w,d): return R(x-34*s,y-56*s,68*s,58*s,w)+P(f'M{x-46*s} {y-52*s} L{x} {y-100*s} L{x+46*s} {y-52*s}Z',d)+R(x-10*s,y-28*s,20*s,30*s,'#8A5A3B',3)+R(x-26*s,y-46*s,14*s,14*s,'#8FD3EE',2)+R(x+12*s,y-46*s,14*s,14*s,'#8FD3EE',2)
f,d=welle(250,[34,22,12],520,3)
B['land-huegel']=(W,520,1,kachel(''.join(tanne(x,f(x)+14,s) for x,s in((90,1),(150,1.3),(215,.9),(1030,1.1),(1100,.85),(1730,1.25),(1800,.95),(1860,1.1))))+P(d,'#3FA58C')+kachel(haeusl(430,f(430)+34,1,'#FFD45E','#E9493B')+haeusl(530,f(530)+40,.85,'#FFFDF7','#2F7FB8')+laub(620,f(620)+36,.9)+laub(345,f(345)+30,.75,'#57B558')+haeusl(1390,f(1390)+36,1,'#F7A6B8','#8A5FC4')+laub(1475,f(1475)+36,1)+laub(1310,f(1310)+30,.8,'#57B558')),5)
f2,d2=welle(96,[26,16,9],420,11)
def blume(x,y,s,c): return f'<path d="M{x} {y} v{-26*s}" stroke="#2F7A4A" stroke-width="{5*s}"/>'+g(''.join(f'<circle cx="{x+9*s*math.cos(a*1.2566):.1f}" cy="{y-30*s+9*s*math.sin(a*1.2566):.1f}" r="{7*s}" fill="{c}"/>' for a in range(5))+f'<circle cx="{x}" cy="{y-30*s}" r="{5.5*s}" fill="#FFC72C"/>')
r=random.Random(9)
bl=''.join(blume(x,f2(x)+r.uniform(60,210),r.uniform(.9,1.5),r.choice(['#FFFDF7','#F58FA8','#E9493B','#FFFDF7','#B58BE0'])) for x in range(40,W,62))
zx=list(range(1180,1421,40))
zaun=''.join(g(f'<path d="M{zx[i]} {f2(zx[i])-k:.0f} L{zx[i+1]+12} {f2(zx[i+1])-k:.0f} v11 L{zx[i]} {f2(zx[i])-k+11:.0f}Z" fill="#FFFDF7"/>') for i in range(len(zx)-1) for k in(22,-4))+''.join(R(x,f2(x)-38,13,62,'#FFFDF7',5) for x in zx)
weg=P(f'M0 {f2(0)+130} '+' '.join(f'L{x} {f2(x)+118+26*math.sin(x/160):.0f}' for x in range(0,W+1,40))+' '+' '.join(f'L{x} {f2(x)+190+26*math.sin(x/160):.0f}' for x in range(W,-1,-40))+'Z','#F2DDA4')
B['land-wiese']=(W,420,1,P(d2,'#7CC653')+P(welle(196,[20,14,8],420,23)[1],'#68B74A')+kachel(zaun+bl),5)
halme=''
r=random.Random(4)
for x in range(-20,W,34):
    h=r.uniform(46,104); halme+=f'M{x} 170 Q{x+4} {170-h*.6:.0f} {x+r.uniform(-16,16):.0f} {170-h:.0f} Q{x+20} {170-h*.5:.0f} {x+30} 170Z '
B['land-gras']=(W,170,1,kachel(P(halme,'#23744B')+''.join(C(x,y,13,'#E9493B')+f'<circle cx="{x-4}" cy="{y-4}" r="3" fill="#fff"/>' for x,y in((310,130),(338,138),(1210,132),(1690,128),(1716,138)))+blume(560,160,2.2,'#FFFDF7')+blume(980,160,2,'#F58FA8')+blume(1430,160,2.3,'#FFC72C')),4)
ICO='<rect width="512" height="512" fill="#6EC3E8"/>'+f'<g transform="translate(300,-40) scale(.62)">{g(f'<polygon points="{strahl}" fill="#FF9F2E"/>')+C(200,200,126,'#FFCF33')}</g>'+P('M-20 372 Q120 300 270 350 Q410 396 540 330 V540 H-20Z','#3FA58C')+P('M-20 430 Q160 370 300 414 Q420 446 540 404 V540 H-20Z','#7CC653')
def ico(k): return f'<g transform="translate(256,256) scale({k}) translate(-256,-256)">'
B['icon']=(512,512,1,ICO+'<g transform="translate(96,70) scale(1.02)">'+B['tier-dino'][3]+'</g><g transform="translate(104,196) scale(1.38,1.06)">'+B['ei-unten'][3]+'</g>',7)
async def main(namen):
    os.makedirs(OUT,exist_ok=True)
    async with async_playwright() as p:
        b=await p.chromium.launch()
        for n,(w,h,s,inh,sch) in B.items():
            if namen and not any(n.startswith(x) for x in namen): continue
            pg=await b.new_page(viewport={'width':w,'height':h},device_scale_factor=s)
            await pg.set_content(f'<body style="margin:0;background:transparent"><svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}" style="display:block">{defs(sch)}{inh}</svg>')
            await pg.screenshot(path=f'/tmp/{n}.png',omit_background=True); await pg.close()
            from PIL import Image
            Image.open(f'/tmp/{n}.png').save(OUT+n+'.webp',quality=82,method=6)
        await b.close()
if __name__=='__main__': asyncio.run(main(sys.argv[1:]))
