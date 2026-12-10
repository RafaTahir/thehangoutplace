"""Build the slalom and stacking miniatures with Blender's mesh and glTF tools.

blender --background --factory-startup --python scripts/build-alpine-and-stack.py
"""
import math
import random
import struct
import tempfile
import zlib
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector, noise


OUT = Path(__file__).resolve().parents[1] / "public" / "models"
OUT.mkdir(parents=True, exist_ok=True)
TAU = math.tau
bpy.ops.wm.read_factory_settings(use_empty=True)


def mat(name, color, rough=.55, metal=0, glow=0):
    def channel(start):
        srgb = int(color[start:start + 2], 16) / 255
        return srgb / 12.92 if srgb <= .04045 else ((srgb + .055) / 1.055) ** 2.4
    rgb = tuple(channel(i) for i in (0, 2, 4)) + (1,)
    m = bpy.data.materials.new(name)
    m.diffuse_color = rgb
    m.use_nodes = True
    p = m.node_tree.nodes.get("Principled BSDF")
    p.inputs["Base Color"].default_value = rgb
    p.inputs["Metallic"].default_value = metal
    p.inputs["Roughness"].default_value = rough
    p.inputs["Emission Color"].default_value = rgb
    p.inputs["Emission Strength"].default_value = glow
    return m


class Mesh:
    """Accumulate one glTF mesh per miniature. Coordinates use game-space Y up."""
    def __init__(self):
        self.vertices, self.faces, self.styles, self.materials = [], [], [], []

    def shape(self, points, faces, material, smooth=False):
        start = len(self.vertices)
        self.vertices.extend((x, -z, y) for x, y, z in points)
        if material not in self.materials:
            self.materials.append(material)
        slot = self.materials.index(material)
        self.faces.extend(tuple(i + start for i in face) for face in faces)
        self.styles.extend([(slot, smooth)] * len(faces))

    def rings(self, rings, material, smooth=True):
        n = len(rings[0])
        faces = [tuple(reversed(range(n)))]
        for j in range(len(rings) - 1):
            faces.extend((j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for i in range(n))
        faces.append(tuple(range((len(rings)-1)*n,len(rings)*n)))
        self.shape([p for row in rings for p in row], faces, material, smooth)

    def ellipse(self, x, y, z, rx, ry, rz, material, n=20, rows=12):
        rings = []
        for j in range(rows + 1):
            v = -math.pi/2 + j*math.pi/rows
            c = max(.003, math.cos(v))
            rings.append([(x+rx*c*math.cos(i*TAU/n),y+ry*math.sin(v),z-rz*c*math.sin(i*TAU/n)) for i in range(n)])
        self.rings(rings, material)

    def oval(self, sections, material, n=18):
        self.rings([[(x+w*math.cos(i*TAU/n),y,z-d*math.sin(i*TAU/n)) for i in range(n)]
                    for x,y,z,w,d in sections],material)

    def tube(self, a, b, ra, rb, material, n=12):
        a,b=Vector(a),Vector(b)
        axis=(b-a).normalized()
        u=axis.cross(Vector((0,1,0)) if abs(axis.y)<.95 else Vector((1,0,0))).normalized()
        v=axis.cross(u).normalized()
        self.rings([[p+r*(u*math.cos(i*TAU/n)+v*math.sin(i*TAU/n)) for i in range(n)] for p,r in [(a,ra),(b,rb)]],material)

    def slab(self,x,y,z,w,h,d,radius,material,steps=4):
        rim=[]
        r=min(radius,w*.49,d*.49)
        for dx,dz,ang in [(1,-1,0),(-1,-1,90),(-1,1,180),(1,1,270)]:
            for j in range(steps+1):
                a=math.radians(ang+j*90/steps)
                rim.append((dx*(w/2-r)+r*math.cos(a),dz*(d/2-r)-r*math.sin(a)))
        self.rings([[(x+xx,y+yy,z+zz) for xx,zz in rim] for yy in (-h/2,h/2)],material,False)

    def export(self,name,uv=None):
        data=bpy.data.meshes.new(name)
        data.from_pydata(self.vertices, [], self.faces)
        for m in self.materials: data.materials.append(m)
        for p,(index,smooth) in zip(data.polygons,self.styles):
            p.material_index=index
            p.use_smooth=smooth
        if uv:
            layer=data.uv_layers.new(name='Surface')
            for loop in data.loops:
                layer.data[loop.index].uv=uv[loop.vertex_index]
        data.update()
        ob=bpy.data.objects.new(name,data)
        bpy.context.collection.objects.link(ob)
        ob.select_set(True)
        bpy.context.view_layer.objects.active=ob
        bpy.ops.export_scene.gltf(filepath=str(OUT/(name+'.glb')),export_format='GLB',
            use_selection=True,export_materials='EXPORT',export_animations=False,export_yup=True)
        bpy.data.objects.remove(ob,do_unlink=True)
        bpy.data.meshes.remove(data)


snow=mat("Windblown snow","f1f7f6",.89)
snowshade=mat("Glacier shelf","bfd6e0",.9)
ice=mat("Glacial blue","88aabb",.75)
stone=mat("Alpine granite","657986",.95)
darkstone=mat("Freshly exposed rock","475766",.94)
spruce=mat("Fir needles","214c4d",.86)
tips=mat("New-growth needles","41736b",.80)
trunk=mat("Bark","554536",.94)
suit=mat("Racing red ripstop","e84728",.51)
honey=mat("Orange race panels","ffb12f",.49)
pants=mat("Technical navy","173e50",.62)
trim=mat("Binding black","172631",.42,.12)
white=mat("Helmet enamel","fff3d2",.23,.14)
chrome=mat("Anodised alloy","bdcdd2",.24,.75)
visor=mat("Mirrored teal lens","2087a4",.14,.74)
emblem=mat("Race marking","ffda75",.36,.12)


def make_skier():
    m=Mesh()
    for sign in (-1,1):
        x=sign*.235
        # A real waist, camber, rounded tip and turned-up tail on each ski.
        ski=[(-1.20,.042,.165),(-1.15,.082,.14),(-1.00,.105,.065),(-.57,.089,.038),
             (-.12,.076,.055),(.26,.077,.052),(.71,.094,.035),(.92,.09,.063),(.96,.055,.089)]
        rim=[(x+w,y,z) for z,w,y in ski]+[(x-w,y,z) for z,w,y in reversed(ski)]
        n=len(rim)
        m.shape(rim+[(xx,y+.031,z) for xx,y,z in rim],[(i,(i+1)%n,i+n) for i in range(n)]+
                [(i+n,(i+1)%n,(i+1)%n+n) for i in range(n)]+[tuple(range(n,2*n)),tuple(reversed(range(n)))],trim)
        for start,end,color in [(-1.05,-.51,honey),(-.43,-.10,white),(.37,.83,suit)]:
            m.shape([(x-.05,.09,start),(x+.068,.09,start),(x+.04,.09,end),(x-.064,.09,end)],[(0,3,2,1)],color)
        m.slab(x,.125,.105,.19,.1,.51,.055,chrome)
        m.oval([(x,.15,.04,.104,.21),(x,.20,-.03,.123,.226),(x,.284,.045,.108,.143),(x,.40,.055,.09,.106)],trim)
        m.slab(x,.285,.156,.158,.046,.045,.014,honey)
        knee=(sign*.205,.59,-.25)
        hip=(sign*.145,.86,.045)
        m.tube((x,.34,.038),knee,.083,.115,pants,16)
        m.ellipse(*knee,.121,.108,.12,pants)
        m.tube(knee,hip,.125,.162,pants,16)
        m.tube((sign*.276,.53,-.19),(sign*.252,.70,-.13),.037,.034,suit)
        m.ellipse(sign*.202,.60,-.287,.105,.086,.102,trim,16,8)
    m.oval([(0,.75,.043,.185,.13),(0,.84,.044,.222,.183),(0,.94,-.004,.219,.157)],pants)
    m.oval([(0,.84,.014,.214,.162),(0,.91,-.014,.222,.170),(0,1.04,-.109,.246,.17),
            (0,1.15,-.183,.305,.152),(0,1.22,-.195,.246,.123),(0,1.26,-.197,.144,.106)],suit,24)
    m.oval([(0,.87,.001,.220,.169),(0,.906,-.010,.225,.173)],trim)
    m.shape([(-.169,.978,.081),(.171,.978,.081),(.196,1.156,-.029),(-.197,1.156,-.029)],[(0,1,2,3)],white)
    # Raised 07 on the race bib is visible from the chase camera.
    for a,b in [((-.107,1.010,.067),(-.107,1.114,.001)),((-.107,1.115,.002),(-.026,1.115,.002)),
                ((-.027,1.114,.002),(-.027,1.010,.067)),((-.027,1.010,.067),(-.107,1.010,.067)),
                ((.019,1.115,.002),(.120,1.115,.002)),((.119,1.111,.006),(.064,1.010,.065))]:
        m.tube(a,b,.011,.011,pants,7)
    for sign in (-1,1):
        shoulder=(sign*.261,1.151,-.168); elbow=(sign*.369,.950,.010); grip=(sign*.412,.895,-.303)
        m.ellipse(*shoulder,.124,.11,.12,suit)
        m.tube(shoulder,elbow,.112,.088,suit)
        m.ellipse(*elbow,.091,.087,.093,honey)
        m.tube(elbow,grip,.086,.064,honey)
        m.ellipse(*grip,.080,.078,.088,trim)
        m.tube((grip[0],grip[1]+.033,grip[2]-.02),(sign*.52,.19,.65),.015,.010,chrome,10)
        m.ellipse(sign*.513,.245,.59,.06,.014,.06,trim,10,4)
    m.tube((0,1.16,-.187),(0,1.33,-.294),.101,.088,pants)
    m.ellipse(0,1.369,-.288,.179,.192,.185,white,28,16)
    m.oval([(0,1.335,-.289,.179,.181),(0,1.377,-.288,.183,.188)],trim,26)
    m.ellipse(0,1.361,-.433,.151,.065,.065,visor,22,10)
    m.ellipse(-.120,1.392,-.39,.049,.057,.093,visor,14,8)
    m.ellipse(.120,1.392,-.39,.049,.057,.093,visor,14,8)
    m.oval([(0,1.44,-.287,.163,.169),(0,1.455,-.288,.16,.161)],honey,24)
    m.export('slalom-skier')


def make_ridge():
    m=Mesh()
    peaks=[(-57,-58,18,21,21),(-42,-71,24,16,18),(-27,-57,16,19,16),
           (-16,-76,26,16,16),(-5,-72,18,17,25),(9,-74,22,16,19),
           (27,-69,27,19,16),(43,-58,19,23,17),(61,-75,22,20,20)]
    points=[];nx,nz=135,51
    for j in range(nz):
        z=-100+j*1.46
        for i in range(nx):
            x=-84+i*1.25
            warp=noise.noise_vector(Vector((x*.065,z*.065,4.1)))
            xx=x+warp.x*4.4;zz=z+warp.y*3.8
            h=-20
            for idx,(px,pz,peak,w,d) in enumerate(peaks):
                # Diagonal arêtes give each summit its own aspect and combine
                # into broad saddles; the gullies split and taper downhill.
                dx=(xx-px)/w;dz=(zz-pz)/d
                theta=.32*(idx%5)-.30
                along=dx*math.cos(theta)+dz*math.sin(theta)
                across=-dx*math.sin(theta)+dz*math.cos(theta)
                cone=peak*(1-(abs(along)**1.38+abs(across*1.18)**1.38)**(1/1.38))
                h=max(h,cone)
            ridge=abs(noise.fractal(Vector((xx*.145,zz*.100,3.6)),.83,2.11,4))
            y=max(-6.0,-4.35+h*.84+ridge*4.8+1.08*math.sin(xx*.49-zz*.31))
            points.append((x,y,z))
    # Normals span adjacent triangles and glTF material boundaries, allowing
    # soft snowfields to break against darker strata without a pyramid silhouette.
    m.vertices.extend((x,-z,y) for x,y,z in points)
    m.materials.extend([snow,snowshade,ice,stone,darkstone])
    rng=random.Random(712)
    for j in range(nz-1):
        for i in range(nx-1):
            a=j*nx+i;b=a+1;c=a+nx;d=c+1
            triangles=[(a,c,d),(a,d,b)] if rng.random()>.5 else [(a,c,b),(b,c,d)]
            for ids in triangles:
                verts=[Vector(points[k]) for k in ids]
                norm=(verts[1]-verts[0]).cross(verts[2]-verts[0]).normalized()
                h=sum(v.y for v in verts)/3
                field=noise.noise_vector(verts[0]*.077).x
                strata=.065*math.sin(h*2.72+verts[0].x*.47)
                threshold=.53+.14*field+.10*norm.x+strata
                material=snow if norm.y>threshold else stone
                if material is snow and (norm.x>.28 or h<5): material=snowshade
                if material is stone and norm.x>.21: material=darkstone
                if h<2 and norm.y<.57: material=ice
                m.faces.append(ids)
                m.styles.append((m.materials.index(material),True))
    m.export('slalom-massif')


def make_fir(seed,name):
    rng=random.Random(seed)
    m=Mesh()
    m.tube((0,0,0),(.02,3.2,-.03),.12,.023,trunk)
    # Each branch carries a different spray of dark, drooping boughs and snow.
    for layer in range(10):
        y=.39+layer*.268
        width=1.08*(1-layer/11.2)
        count=12-(layer//3)
        rotation=rng.random()*TAU
        for k in range(count):
            a=k*TAU/count+rotation+rng.uniform(-.11,.11)
            length=width*rng.uniform(.77,1.18)
            dx,dz=math.cos(a),math.sin(a)
            def point(rise,rad,side):
                return (dx*rad-dz*side,y+rise,dz*rad+dx*side)
            ww=width*.26
            mid=length*.57
            pts=[point(.30,.02,0),point(.07,mid,-ww),point(.15,mid,0),
                 point(.06,mid,ww),point(-.04,length,-ww*.57),point(-.13,length*1.07,0),point(-.03,length,ww*.53)]
            m.shape(pts,[(0,2,1),(0,3,2),(1,2,4),(2,5,4),(2,6,5),(2,3,6)],spruce if k%3 else tips)
            if rng.random()<.84:
                cap=[point(.315,.025,0),point(.12,mid,-ww*.78),point(.166,mid,0),point(.10,mid,ww*.65),
                     point(.012,length*.93,0)]
                m.shape(cap,[(0,2,1),(0,3,2),(1,2,4),(2,3,4)],snow if k%4 else snowshade)
    m.oval([(0,2.75,0,.16,.14),(.01,3.22,-.02,.009,.009)],spruce)
    m.export(name)


def make_piste():
    # A seamless, world-scaled photo-style snow albedo. Groomer's corduroy is
    # gradually overwritten by wind, loose grains and powder away from the piste.
    width,height=1536,512
    x=np.linspace(-32,32,width,endpoint=False)[None,:]
    angle=np.linspace(0,TAU,height,endpoint=False)[:,None]
    wind=np.sin(x*1.12+np.sin(angle)*1.3+np.sin(3*angle)*.48)
    bank=np.clip((np.abs(x)-6+wind*.35)/1.8,0,1)
    drag=.5+.5*np.cos(x*TAU/.205 + .38*np.sin(angle+2*np.sin(x*.35)) + .21*wind)
    ridges=(drag**5)*4.9*(1-bank)
    crust=(np.sin(x*4.2+2.0*np.sin(angle*2)+angle*2)**8)*2.2*bank
    snowfield=2*np.sin(angle+np.cos(x*.53))+1.5*wind+.8*np.sin(x*8.9+angle*7)
    grain=np.random.default_rng(394).normal(0,1.7,(height,width))
    tones=ridges+crust+snowfield+grain
    rgb=np.stack([218-bank*17+tones,228-bank*9+tones,232-bank*3+tones],axis=-1)
    pixels=np.uint8(np.clip(rgb,0,255))
    def chunk(tag,data):
        return struct.pack('>I',len(data))+tag+data+struct.pack('>I',zlib.crc32(tag+data)&0xffffffff)
    png=b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',width,height,8,2,0,0,0))
    png+=chunk(b'IDAT',zlib.compress(b''.join(b'\0'+row.tobytes() for row in pixels),8))+chunk(b'IEND',b'')
    with tempfile.TemporaryDirectory() as tmp:
        texture_path=Path(tmp)/'Corduroy and windblown powder.png'
        texture_path.write_bytes(png)
        image=bpy.data.images.load(str(texture_path))
        image.pack()
    piste=mat('Groomed snow and wind ridges','cfdfe8',.91)
    nodes=piste.node_tree.nodes
    tex=nodes.new('ShaderNodeTexImage')
    tex.image=image
    piste.node_tree.links.new(tex.outputs['Color'],nodes.get('Principled BSDF').inputs['Base Color'])
    m=Mesh()
    points=[];faces=[];uv=[]
    columns=[-32,-24,-18,-14,-11,-9,-8,-7.4,-6.8,-6.2,-5.8,-5,-2,0,2,5,5.8,6.2,6.8,7.4,8,9,11,14,18,24,32]
    rows=25
    for j in range(rows):
        v=j/(rows-1)
        for xx in columns:
            t=v*TAU
            edge=abs(xx)-6.0+.28*math.sin(t+xx*.19)
            bank_height=math.exp(-((edge-1.65)/1.15)**2)*(.26+.13*math.sin(t+xx*.32))
            outer=max(0,min(1,(edge-1)/2))
            yy=bank_height+outer*(.28+.21*math.sin(t+xx*.75)+.12*math.cos(2*t-xx*.62))
            points.append((xx,yy,-7+14*v));uv.append(((xx+32)/64,v))
    stride=len(columns)
    for j in range(rows-1):
        for i in range(stride-1):
            a=j*stride+i
            faces.append((a,a+stride,a+stride+1,a+1))
    m.shape(points,faces,piste,True)
    m.export('slalom-piste',uv)


def make_gate(name,color):
    m=Mesh()
    cloth=mat(name+' flexible racing panel',color,.75)
    white=mat(name+' panel embroidery','fff6de',.77)
    pole=mat(name+' fibreglass',color,.39,.18)
    for x in (0,.76):
        m.tube((x,0,0),(x,.36,0),.043,.037,trim,10)
        m.tube((x,.36,0),(x,1.89,0),.034,.024,pole,12)
        m.tube((x,1.82,0),(x,1.91,0),.025,.023,white,10)
        m.ellipse(x,.053,.0,.125,.041,.125,snowshade,12,5)
    def flag(x,v,offset=0):
        t=(x-.035)/.69
        wave=math.sin(t*math.pi)
        return (x,1.16+v*.58-wave*.045,.015+wave*(.12*math.sin(t*5.4+v*.95)+.027)*(.71+.29*v)+offset)
    pts=[];faces=[]
    for j in range(5):
        for i in range(13): pts.append(flag(.035+.69*i/12,j/4))
    for j in range(4):
        for i in range(12):
            a=j*13+i;faces.append((a,a+1,a+14,a+13))
    m.shape(pts,faces,cloth,True)
    # Two stitched, sloping ice-stripes identify the face of a gate on approach.
    for start in (.205,.373):
        pts=[flag(start,.24,.007),flag(start+.073,.24,.007),flag(start+.15,.745,.007),flag(start+.077,.745,.007)]
        m.shape(pts,[(0,1,2,3)],white)
    m.export(name)


def make_lodge():
    m=Mesh()
    timber=mat('Oiled fir siding','995b45',.87)
    roof=mat('Roof edge and chimney','423e43',.8)
    glass=mat('Lit chalet windows','ffcf82',.36,.05,.48)
    m.slab(0,.16,0,3.6,.32,2.65,.085,stone)
    m.slab(0,.92,0,3.32,1.38,2.42,.045,timber)
    for k in range(11):
        x=-1.52+k*.31
        m.slab(x,.89,1.225,.024,1.26,.06,.006,trunk)
    for sx in (-1,1):
        x=sx*.92
        m.slab(x,.94,1.247,.72,.73,.073,.026,roof)
        m.slab(x,.94,1.29,.59,.59,.025,.012,glass)
        m.slab(x,.94,1.312,.036,.6,.038,.009,trunk)
        m.slab(x,.94,1.313,.60,.043,.038,.009,trunk)
    m.slab(0,.82,1.25,.48,1.07,.056,.02,roof)
    for side in (-1,1):
        pts=[(0,2.28,-1.56),(side*2.04,1.55,-1.56),(side*2.04,1.55,1.63),(0,2.28,1.63)]
        m.shape(pts+[(x,y+.125,z) for x,y,z in pts],[(0,1,2,3),(1,5,6,2)],roof)
        m.shape([(x,y+.128,z) for x,y,z in pts],[(0,1,2,3)],snow)
        m.shape([(0,2.27,1.213),(side*1.61,1.60,1.213),(0,1.60,1.213)],[(0,1,2)],timber)
    m.slab(.94,2.16,-.5,.34,.97,.40,.02,stone)
    m.slab(.94,2.66,-.5,.42,.09,.46,.024,snow)
    m.export('slalom-lodge')


def make_boulder():
    m=Mesh()
    rng=random.Random(715)
    rings=[]
    for j,(radius,y) in enumerate([(.65,-.16),(1,.12),(.83,.48),(.46,.64),(.03,.68)]):
        ring=[]
        for i in range(12):
            a=i*TAU/12
            size=radius*(.90+.18*math.sin(i*7.9)+rng.uniform(-.065,.065))
            ring.append((size*math.cos(a),y+.065*math.sin(a*3.0+j*.77),-.82*size*math.sin(a)))
        rings.append(ring)
    for j in range(len(rings)-1):
        for i in range(12):
            k=(i+1)%12
            pts=[rings[j][i],rings[j][k],rings[j+1][k],rings[j+1][i]]
            material=snow if j>=2 else (stone if (i+j)%3 else darkstone)
            m.shape(pts,[(0,1,2),(0,2,3)],material)
    m.export('slalom-boulder')


def make_skyline():
    m=Mesh()
    deep=mat('Twilight facades','343549',.37,.41)
    mid=mat('Bronze tower mullions','75647c',.42,.58)
    night=mat('Blue-black glazing','333e54',.18,.72)
    glow=mat('Occupied windows','ffc293',.38,.10,.63)
    cool=mat('Reflected violet sky','9494b6',.24,.39,.09)
    beacon=mat('Beacon lamp','ff866a',.29,.05,1)
    rng=random.Random(1945)
    buildings=[(-19,-6,2.3,2.7,6),(-16,-12,3.8,3.3,8.2),(-12,-10,2.7,3.1,4.0),
               (-10,-16,2.9,2.5,7.6),(-6,-14,1.7,2.8,5.5),(-3,-17,3.4,2.1,7.1),
               (1,-12,2.2,3.1,4.2),(4,-16,3.2,3.8,7.3),(8,-15,2.8,2.4,9.1),
               (-14,-3,2.5,3.4,4.4),(-14,2,2.2,3.4,6.1)]
    for idx,(x,z,w,d,h) in enumerate(buildings):
        levels=max(5,round(h/.55))
        # Chamfered curtain walls, interrupted by mechanical setbacks.
        m.slab(x,h*.40,z,w,h*.80,d,w*.13,night)
        m.slab(x+.12,h*.875,z,w*.83,h*.15,d*.86,w*.09,deep)
        m.slab(x+.18,h*.966,z,w*.62,h*.035,d*.69,w*.065,mid)
        for level in range(1,levels):
            y=h*.78*level/levels
            if level%3==0:
                m.slab(x,y,z,w+.045,.056,d+.045,w*.12,mid)
            for col in range(4):
                color=glow if rng.random()<.23 else cool
                if rng.random()<.57:
                    xx=x+(col-1.5)*w*.19
                    m.slab(xx,y+.138,z+d*.5+.012,w*.125,.148,.025,.004,color,1)
                if rng.random()<.42:
                    zz=z+(col-1.5)*d*.18
                    m.slab(x+w*.5+.012,y+.138,zz,.025,.148,d*.11,.004,color,1)
        if idx%3==0:
            m.tube((x+.18,h*.985,z),(x+.18,h+1.44,z),.038,.016,mid)
            m.ellipse(x+.18,h+1.44,z,.052,.063,.052,beacon,10,5)
    # A tower crane sits behind the build pad, with a jib, tie rods and a hook.
    yellow=mat('Weathered crane enamel','e2a24e',.57,.30)
    cable=mat('Crane tie rods','a69083',.47,.46)
    x,z=-6,-2.9
    for dx in (-.23,.23):
        for dz in (-.23,.23): m.tube((x+dx,0,z+dz),(x+dx,4.94,z+dz),.034,.034,yellow,7)
    for k in range(6):
        y=k*.80
        for side in (-1,1):
            m.tube((x-.23,y,z+side*.23),(x+.23,y+.8,z+side*.23),.018,.018,yellow,6)
            m.tube((x+side*.23,y,z+.23),(x+side*.23,y+.8,z-.23),.018,.018,yellow,6)
    m.slab(x,4.83,z,.85,.23,.77,.04,yellow)
    m.slab(x+.22,5.14,z+.29,.45,.44,.40,.05,night)
    for dz in (-.18,.18):
        m.tube((x-1.43,5.20,z+dz),(x+4.5,5.20,z+dz),.043,.032,yellow,8)
    m.tube((x-1.43,5.53,z),(x+4.5,5.48,z),.040,.026,yellow,8)
    for i in range(12):
        xx=x-1.43+i*.48
        for sign in (-1,1):
            m.tube((xx,5.20,z+sign*.18),(xx+.23,5.51,z),.018,.014,yellow,6)
    m.slab(x-1.24,5.16,z,.63,.56,.66,.055,deep)
    m.tube((x,5.22,z),(x+.23,6.18,z),.045,.028,yellow,8)
    for end in (-1.19,3.93): m.tube((x+.23,6.18,z),(x+end,5.52,z),.014,.014,cable,6)
    m.tube((x+3.49,5.18,z),(x+3.49,3.41,z),.011,.011,cable,6)
    m.ellipse(x+3.49,3.38,z,.066,.10,.053,yellow,10,6)
    m.export('stack-skyline')


def make_deck(name,frame_color,glass_color):
    m=Mesh()
    frame=mat(name+' ceramic mullions',frame_color,.36,.25)
    glazing=mat(name+' smoked glazing',glass_color,.17,.68)
    sill=mat(name+' aluminium spandrel','777389',.28,.73)
    edge=mat(name+' grazing light','fff2c9',.32,.12,.46)
    roof=mat(name+' rooftop membrane','717486',.73,.12)
    for y,w,h,r,material in [(-.445,.99,.11,.062,sill),(-.34,.959,.12,.067,frame),
            (-.015,.927,.58,.065,glazing),(.31,.965,.09,.065,sill),(.396,1,.098,.067,frame),
            (.459,.98,.028,.057,edge),(.478,.958,.021,.053,roof)]:
        m.slab(0,y,0,w,h,w,r,material,6)
    # A copper-framed, gridded skylight reads from the game's high camera.
    m.slab(-.105,.50,-.035,.39,.026,.56,.028,sill)
    m.slab(-.105,.516,-.035,.363,.014,.532,.018,glazing)
    for z in (-.205,-.035,.135):
        m.slab(-.105,.525,z,.365,.010,.008,.001,sill)
    m.slab(-.105,.525,-.035,.009,.010,.532,.001,sill)
    for z in (-.249,-.16):
        m.slab(.229,.507,z,.172,.036,.061,.010,sill)
    for side in (-1,1):
        for idx in range(7):
            t=-.386+idx*.129
            m.slab(t,-.004,side*.465,.012,.58,.016,.004,sill)
            m.slab(side*.465,-.004,t,.016,.58,.012,.004,sill)
        for y in (-.15,.14):
            m.slab(0,y,side*.465,.84,.024,.011,.003,sill)
            m.slab(side*.465,y,0,.011,.024,.84,.003,sill)
    m.export(name)


def make_plinth():
    m=Mesh()
    graphite=mat('Foundation slate','413a52',.49,.29)
    trim=mat('Champagne rails','bfa87d',.31,.68)
    paving=mat('Smoked violet terrazzo','82748d',.54,.18)
    lamp=mat('Linear promenade lighting','ffd3a1',.33,.05,1)
    garden=mat('Boxwood','4a635c',.84)
    for w,h,y,r,material in [(7.45,.18,-.58,.94,graphite),(7.25,.075,-.44,.92,trim),
            (7.17,.14,-.35,.91,paving),(5.32,.14,-.24,.42,graphite),(4.98,.08,-.145,.31,trim),(4.87,.08,-.095,.32,paving)]:
        m.slab(0,y,0,w,h,w,r,material,7)
    for side in (-1,1):
        for t in (-2.2,-1.35,-.5,.5,1.35,2.2):
            m.slab(t,-.254,side*3.29,.55,.028,.045,.015,lamp)
            m.slab(side*3.29,-.254,t,.045,.028,.55,.015,lamp)
        for z in (-2.80,2.80):
            x=side*2.74
            m.slab(x,-.22,z,.59,.13,.66,.11,graphite)
            m.ellipse(x,-.081,z,.212,.15,.23,garden,14,7)
    m.export('stack-plinth')


make_skier()
make_ridge()
make_piste()
make_gate('slalom-gate-red','d94739')
make_gate('slalom-gate-blue','286bc1')
make_fir(28,'slalom-fir-a')
make_fir(65,'slalom-fir-b')
make_lodge()
make_boulder()
make_plinth()
make_skyline()
for params in [('stack-floor-amber','e7ac7e','45596a'),('stack-floor-lilac','baa1db','525267'),
               ('stack-floor-jade','9fc8ae','335e61'),('stack-floor-rose','dc9698','6d586b')]:
    make_deck(*params)
