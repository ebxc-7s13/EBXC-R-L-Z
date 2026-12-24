# Two dogs with the wolf's bones, so they walk, run and tumble like the other animals. Written to assets/dogs.*
import base64,json
src=open('build/fauna.py').read();exec(src[:src.index('def wolf():')])
from PIL import Image
def coat(fq,am,light):
    # the coat itself is colored in the shader; here only light and shade, and a paler underside
    def paint(v,N,C,hard):
        n=noise(v,fq)[:,None];C=np.where(hard[:,None],C,C*(1+am*n));b=np.clip((-N[:,1]-.1)*1.5,0,1)[:,None]*(v[:,1:2]>.18);return np.where(hard[:,None],C,C*(1-b*light)+hexc('f4efe6')*b*light)
    return paint
def dog():
    a=A(.0088);c='d8cfc0';l='e6dfd2';k='14100e';r='b4232a'
    rig(a,(0,.70,-.30),(0,.71,.06),(0,.80,.31),(0,.97,.49),(0,.77,-.47),(.085,.64,.25),(.085,.42,.20),(.085,.20,.225),(.08,.68,-.35),(.09,.45,-.25),(.09,.245,-.43))
    a.ell('chest',(0,.665,.15),(.115,.180,.23),c,.09);a.ell('pelvis',(0,.70,-.10),(.100,.128,.27),c,.09);a.ell('pelvis',(0,.715,-.33),(.098,.132,.16),c,.08);a.ell('neck',(0,.77,.32),(.10,.13,.11),c,.07)
    a.cap('neck',(0,.78,.27),(0,.945,.455),.108,.078,c,.07);a.ell('head',(0,.985,.52),(.083,.078,.098),c,.05);a.ell('head',(.04,.965,.55),(.045,.05,.06),c,.04,mir=True);a.cap('head',(0,.957,.60),(0,.935,.755),.052,.042,c,.03);a.ell('head',(0,.918,.715),(.040,.026,.075),l,.02)
    a.ell('head',(0,.958,.793),(.031,.025,.022),k,.004,hard=True);a.ell('head',(.050,1.002,.602),(.0175,.0185,.016),'1c0f06',.003,hard=True,mir=True);a.ell('head',(0,.905,.762),(.026,.006,.022),'5a2a28',.004,hard=True)
    a.ell('head',(.083,.975,.500),(.017,.075,.050),c,.02,rot=.12,roll=.16,mir=True)
    a.ell('neck',(0,.868,.372),(.103,.025,.098),r,.003,rot=-.86,hard=True);a.ell('neck',(0,.805,.452),(.014,.017,.006),'e2b23a',.003,hard=True)
    a.cap('tail',(0,.775,-.45),(0,.80,-.60),.034,.028,c,.04);a.cap('tail',(0,.80,-.60),(0,.93,-.76),.030,.024,c,.03);a.cap('tail',(0,.93,-.76),(0,1.05,-.82),.024,.010,l,.03)
    a.ell('L_fu',(.082,.60,.24),(.046,.14,.080),c,.06,mir=True);a.cap('L_fu',(.083,.54,.24),(.085,.42,.20),.044,.034,c,.04,mir=True);a.cap('L_fl',(.085,.42,.20),(.085,.20,.225),.032,.025,c,.02,mir=True);a.cap('L_ff',(.085,.20,.225),(.085,.06,.245),.025,.026,l,.02,mir=True);a.ell('L_ff',(.085,.030,.278),(.036,.029,.054),l,.02,mir=True)
    a.ell('L_hu',(.076,.62,-.34),(.056,.155,.115),c,.08,mir=True);a.cap('L_hu',(.08,.56,-.32),(.09,.45,-.25),.066,.042,c,.05,mir=True);a.cap('L_hl',(.09,.45,-.25),(.09,.245,-.43),.040,.026,c,.03,mir=True);a.cap('L_hf',(.09,.245,-.43),(.09,.06,-.395),.026,.025,l,.02,mir=True);a.ell('L_hf',(.09,.030,-.365),(.036,.029,.054),l,.02,mir=True)
    return a,a.build((-.22,-.03,-.90),(.22,1.14,.88),6400,coat(20,.22,.35))
def terrier():
    a=A(.0066);c='d8cfc0';l='ebe5d9';k='14100e';r='2f6fb0'
    rig(a,(0,.33,-.20),(0,.33,.05),(0,.385,.20),(0,.515,.305),(0,.385,-.31),(.062,.28,.15),(.064,.175,.125),(.064,.085,.140),(.060,.30,-.22),(.068,.195,-.165),(.068,.105,-.255))
    a.ell('chest',(0,.310,.10),(.088,.110,.15),c,.06);a.ell('pelvis',(0,.325,-.07),(.082,.092,.18),c,.06);a.ell('pelvis',(0,.335,-.21),(.080,.094,.11),c,.05);a.cap('neck',(0,.36,.17),(0,.49,.285),.076,.062,c,.05)
    a.ell('head',(0,.530,.325),(.066,.060,.072),c,.03);a.cap('head',(0,.512,.375),(0,.495,.468),.040,.028,c,.025);a.ell('head',(0,.482,.44),(.030,.020,.052),l,.015);a.ell('head',(.022,.478,.43),(.020,.030,.03),l,.015,mir=True);a.ell('head',(0,.508,.494),(.022,.018,.016),k,.003,hard=True);a.ell('head',(.035,.548,.382),(.0135,.0145,.0125),'140a04',.002,hard=True,mir=True)
    a.cap('head',(.038,.570,.305),(.052,.665,.292),.028,.007,c,.014,mir=True);a.ell('neck',(0,.432,.232),(.079,.018,.075),r,.002,rot=-.80,hard=True);a.ell('neck',(0,.385,.292),(.010,.012,.005),'e2b23a',.002,hard=True)
    a.cap('tail',(0,.385,-.29),(0,.46,-.37),.026,.022,c,.03);a.cap('tail',(0,.46,-.37),(0,.545,-.36),.022,.011,l,.02)
    a.ell('L_fu',(.060,.265,.145),(.034,.075,.050),c,.04,mir=True);a.cap('L_fu',(.062,.235,.140),(.064,.175,.125),.032,.027,c,.03,mir=True);a.cap('L_fl',(.064,.175,.125),(.064,.085,.140),.025,.021,l,.015,mir=True);a.cap('L_ff',(.064,.085,.140),(.064,.035,.148),.021,.021,l,.012,mir=True);a.ell('L_ff',(.064,.021,.168),(.027,.020,.036),l,.012,mir=True)
    a.ell('L_hu',(.058,.285,-.215),(.040,.085,.070),c,.05,mir=True);a.cap('L_hu',(.060,.25,-.20),(.068,.195,-.165),.042,.030,c,.03,mir=True);a.cap('L_hl',(.068,.195,-.165),(.068,.105,-.255),.028,.021,c,.02,mir=True);a.cap('L_hf',(.068,.105,-.255),(.068,.035,-.235),.021,.021,l,.012,mir=True);a.ell('L_hf',(.068,.021,-.215),(.027,.020,.036),l,.012,mir=True)
    return a,a.build((-.16,-.02,-.46),(.16,.73,.56),4800,coat(34,.26,.3))
out=bytearray();man={}
exec(src[src.index('def put(a):'):src.index('for n,(a,(v,N,C,f,ix,w,hard)) in')])
body=src[src.index('for n,(a,(v,N,C,f,ix,w,hard)) in'):src.index('import base64')];exec('for n,(a,(v,N,C,f,ix,w,hard)) in dict(dog=dog(),terrier=terrier()).items():\n'+body[body.index('\n')+1:])
open('assets/dogs.txt','w').write(base64.b64encode(bytes(out)).decode());json.dump(man,open('assets/dogs.json','w'),separators=(',',':'));print(len(out)/1e6)
