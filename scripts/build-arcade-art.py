"""Rebuild the original Night Drive cabinet photograph in Blender 5.

blender --background --factory-startup --python scripts/build-arcade-art.py
"""

import math
import os
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Vector


ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / "public" / "art"
ART.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = int(os.getenv("ARCADE_SAMPLES", "12"))
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 4
scene.cycles.diffuse_bounces = 2
scene.cycles.glossy_bounces = 2
scene.render.resolution_x = 1440
scene.render.resolution_y = 620
scene.render.resolution_percentage = int(os.getenv("ARCADE_SIZE", "100"))
scene.render.image_settings.file_format = "WEBP"
scene.render.image_settings.quality = 90
scene.view_settings.view_transform = "AgX"
scene.world = bpy.data.worlds.new("Dark studio")
scene.world.use_nodes = True
scene.world.node_tree.nodes["Background"].inputs[0].default_value = (.085, .054, .060, 1)
scene.world.node_tree.nodes["Background"].inputs[1].default_value = .30


def material(name, rgb, rough=.4, metal=0, emit=0):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*rgb, 1)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*rgb, 1)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    bsdf.inputs["Emission Color"].default_value = (*rgb, 1)
    bsdf.inputs["Emission Strength"].default_value = emit
    return mat


red = material("Vermilion baked enamel", (.68, .047, .013), .32, .32)
orange = material("Burnt orange powder coat", (.91, .14, .028), .34, .26)
dark_red = material("Red oxide metal", (.17, .013, .008), .35, .42)
black = material("Graphite moulding", (.019, .018, .022), .32, .34)
rubber = material("Rubber tyre", (.016, .014, .014), .48, .05)
void = material("Recess shadow", (.004, .004, .006), .4, .12)
metal = material("Brushed aluminium", (.42, .39, .35), .26, .82)
gold = material("Aged brass", (.68, .35, .11), .33, .65)
cream = material("Warm ivory lettering", (.91, .68, .39), .34, .08, .20)
amber = material("Amber marquee acrylic", (1.0, .30, .034), .27, .15, 1.15)
bulb = material("Amber pilot lamp", (1, .30, .045), .2, .05, 4)
mint = material("Pale green button", (.14, .73, .36), .26, .08, 1.4)
floor = material("Dark linoleum", (.024, .019, .022), .33, .34)


def attach(obj, mat):
    obj.data.materials.append(mat)
    return obj


def bevel(obj, amount, segments=3):
    if amount <= 0:
        return
    mod = obj.modifiers.new("Rounded manufactured edges", "BEVEL")
    mod.width = amount
    mod.segments = segments
    mod.limit_method = "ANGLE"
    mod = obj.modifiers.new("Weighted panel normals", "WEIGHTED_NORMAL")
    mod.keep_sharp = True


def box(name, position, dimensions, mat, radius=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=position)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = dimensions
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    attach(obj, mat)
    bevel(obj, radius)
    return obj


def mesh(name, verts, faces, mat):
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    return attach(obj, mat)


def profile(name, x0, x1, yz, mat, rounding=.025):
    n = len(yz)
    obj = mesh(name, [(x, y, z) for x in (x0, x1) for y, z in yz],
               [tuple(range(n - 1, -1, -1)), tuple(range(n, n * 2))] +
               [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], mat)
    bevel(obj, rounding)
    return obj


def tube(name, pts, radius, mat, closed=False):
    data = bpy.data.curves.new(name, "CURVE")
    data.dimensions = "3D"
    data.resolution_u = 1
    data.bevel_depth = radius
    data.bevel_resolution = 3
    spline = data.splines.new("POLY")
    spline.points.add(len(pts) - 1)
    for pt, coords in zip(spline.points, pts):
        pt.co = (*coords, 1)
    spline.use_cyclic_u = closed
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    return attach(obj, mat)


def cyl(name, a, b, radius, mat, n=24, rounding=.002):
    a, b = Vector(a), Vector(b)
    bpy.ops.mesh.primitive_cylinder_add(vertices=n, radius=radius, depth=(a - b).length,
                                        location=(a + b) / 2)
    obj = bpy.context.object
    obj.name = name
    obj.rotation_euler = (b - a).to_track_quat("Z", "Y").to_euler()
    attach(obj, mat)
    bevel(obj, rounding, 2)
    return obj


def ball(name, pos, radius, mat):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=radius, location=pos)
    obj = bpy.context.object
    obj.name = name
    for poly in obj.data.polygons:
        poly.use_smooth = True
    return attach(obj, mat)


fonts = {}
for key, filename in [("impact", "impact.ttf"), ("bold", "ariblk.ttf"), ("mono", "consolab.ttf")]:
    path = Path(os.getenv("WINDIR", "")) / "Fonts" / filename
    if path.exists():
        fonts[key] = bpy.data.fonts.load(str(path))


def label(name, words, pos, size, mat, side=False, font="bold", stretch=1, shear=.12):
    data = bpy.data.curves.new(name, type="FONT")
    data.body = words
    data.size = size
    data.space_character = 1.03
    data.shear = shear
    data.align_x = "CENTER"
    data.align_y = "CENTER"
    if font in fonts:
        data.font = fonts[font]
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    obj.location = pos
    obj.rotation_euler = ((math.pi / 2, 0, math.pi / 2) if side else (math.pi / 2, 0, 0))
    obj.scale.x = stretch
    return attach(obj, mat)


def image_material():
    w, h = 440, 310
    y, x = np.mgrid[0:h, 0:w]
    u, v = x / w, y / h
    rgb = np.zeros((h, w, 4), dtype=np.float32)
    rgb[:, :, 3] = 1

    def paint(mask, color):
        rgb[mask, :3] = color

    for channel, bottom, top in [(0, .98, .075), (1, .33, .055), (2, .035, .17)]:
        rgb[:, :, channel] = bottom + (top - bottom) * np.clip((v - .45) / .55, 0, 1)
    sun = ((u - .58) * w) ** 2 + ((v - .70) * h) ** 2 < 69 ** 2
    paint(sun & ((y % 11 > 2) | (v > .7)), (1, .76, .20))
    ridge = .50 + .085 * abs(np.sin(u * 9 + .65)) + .040 * np.sin(u * 31) + .020 * np.sin(u * 72)
    paint(v < ridge, (.26, .055, .115))
    paint(v < ridge - .044 + .046 * np.cos(u * 39), (.40, .093, .10))
    horizon = .465
    q = np.maximum((horizon - v) / horizon, 0)
    paint(v < horizon, (.25, .073, .078))
    for k in range(7):
        paint((v < horizon) & (abs(q - (k / 7) ** 1.9) < .008), (.72, .21, .075))
    mid = .51 + .04 * (1 - q) ** 2
    road = abs(u - mid)
    paint((v < horizon) & (road < .042 + q * .52), (.90, .33, .099))
    paint((v < horizon) & (road < .039 + q * .50), (.095, .065, .095))
    paint((v < horizon) & (abs(road - (.011 + q * .21)) < .002 + q * .006) &
          ((np.floor(9 / (.24 + q)) % 2) == 0), (.95, .74, .43))
    paint((u > .032) & (u < .235) & (v > .90) & (v < .93), (.93, .66, .32))
    for k in range(7):
        paint((u > .79 + k * .022) & (u < .805 + k * .022) & (v > .9) &
              (v < .91 + k * .008), (.73, .92, .66))
    def poly(points, color):
        inside = np.zeros(u.shape, dtype=bool)
        for a, b in zip(points, points[1:] + points[:1]):
            if a[1] == b[1]:
                continue
            inside ^= ((a[1] > v) != (b[1] > v)) & (u < (b[0] - a[0]) * (v - a[1]) / (b[1] - a[1]) + a[0])
        paint(inside, color)
    poly([(.30,.085),(.28,.17),(.34,.25),(.40,.31),(.60,.31),(.67,.24),(.72,.18),(.69,.08)], (.10,.046,.052))
    poly([(.30,.14),(.30,.19),(.37,.235),(.43,.30),(.58,.30),(.64,.235),(.71,.19),(.70,.13)], (.83,.096,.031))
    poly([(.38,.237),(.44,.285),(.57,.285),(.62,.237)], (.059,.11,.15))
    poly([(.32,.166),(.33,.19),(.45,.187),(.45,.16)], (1,.66,.19))
    poly([(.56,.16),(.56,.187),(.68,.19),(.69,.166)], (1,.66,.19))
    rgb[::3, :, :3] *= .78
    img = bpy.data.images.new("Night Drive CRT race", width=w, height=h, alpha=True)
    img.pixels.foreach_set(rgb.ravel())
    img.pack()
    mat = material("Curved phosphor display", (1,1,1), .23, .12)
    nodes = mat.node_tree.nodes
    tex = nodes.new("ShaderNodeTexImage")
    tex.image = img
    bsdf = nodes.get("Principled BSDF")
    mat.node_tree.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    mat.node_tree.links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
    bsdf.inputs["Emission Strength"].default_value = 1.05
    return mat


def crt():
    verts, uv, faces = [], [], []
    cols, rows = 23, 17
    for j in range(rows):
        for i in range(cols):
            s, t = i / (cols - 1), j / (rows - 1)
            xx, zz = s * 2 - 1, t * 2 - 1
            a = .600 * xx * (1 - .035 * abs(zz) ** 5)
            z = 1.888 + .375 * zz * (1 - .055 * abs(xx) ** 5)
            depth = -.416 + .145 * (z - 1.51) - .032 * (1 - xx ** 2) * (1 - zz ** 2)
            verts.append((a, depth, z))
            uv.append((s, t))
            p = j * cols + i
            if i and j:
                faces.append((p-cols-1, p-cols, p, p-1))
    obj = mesh("Convex glass CRT", verts, faces, image_material())
    coords = obj.data.uv_layers.new(name="Screen")
    for poly in obj.data.polygons:
        poly.use_smooth = True
        for idx in poly.loop_indices:
            coords.data[idx].uv = uv[obj.data.loops[idx].vertex_index]


def cabinet():
    width = .755
    yz = [(-.475,2.77),(.42,2.77),(.52,2.65),(.52,.12),(.44,.065),(-.405,.065),
          (-.458,.15),(-.458,.96),(-.54,1.07),(-.715,1.16),(-.715,1.33),
          (-.43,1.435),(-.30,1.51),(-.20,2.22),(-.48,2.38),(-.52,2.50)]
    profile("Continuous cabinet body", -width+.055,width-.055,yz,black)
    for side in (-1,1):
        edge = side * width
        profile("Painted shaped side panel", min(edge,edge-side*.09),max(edge,edge-side*.09),yz,orange,.022)
        tube("Rubber T-moulding", [(edge,y,z) for y,z in yz], .015, dark_red, True)
        tube("Side-panel edge highlight", [(edge+side*.004,y,z) for y,z in yz[8:]], .006, cream)
        for k in range(3):
            off = .112 * k
            points = [(edge+side*.008,-.445,.53+off),(edge+side*.008,.498,1.20+off),
                      (edge+side*.008,.498,1.26+off),(edge+side*.008,-.445,.59+off)]
            mesh("Screen-printed diagonal racing stripes", points, [(0,1,2,3)], cream if k==1 else dark_red)
    label("Side number","01",(.763,.048,1.94),.68,cream,True,"impact",1.04,.17)
    label("Side racing works","NIGHT DRIVE",(.764,.097,1.56),.13,black,True,"impact",1.01,.10)
    label("Side trim","MOTOR  DIVISION",(.764,.10,.47),.07,cream,True,"mono",1.0,0)
    for i in range(7):
        box("Side intake",(.761,.30-i*.062,2.52),(.013,.032,.175),black,.006)
    box("Roof cap",(0,-.015,2.756),(1.425,.87,.083),dark_red,.025)
    box("Backlit marquee housing",(0,-.469,2.57),(1.457,.116,.39),black,.030)
    box("Marquee printed luminous acrylic",(0,-.533,2.57),(1.335,.016,.296),amber,.012)
    label("Marquee title","NIGHT DRIVE",(0,-.544,2.585),.245,black,False,"impact",1.13,.19)
    label("Marquee strap","SUPER  GRAND  PRIX",(.06,-.545,2.465),.048,black,False,"mono",1.15,.03)
    for i in range(3):
        yy = 2.466 + .026*i
        box("Marquee race mark",(-.484,-.546,yy),(.20-i*.027,.005,.011),dark_red)
    box("Monitor surround",(0,-.20,1.895),(1.40,.16,.925),black,.060).rotation_euler.x = -.14
    bezel = box("Inner black glass bezel",(0,-.282,1.89),(1.30,.075,.84),void,.046)
    bezel.rotation_euler.x = -.145
    crt()
    profile("Control fascia",-.687,.687,[(-.725,1.31),(-.405,1.437),(-.31,1.381),
           (-.34,1.20),(-.72,1.15)],red,.020)
    for sx in (-.55,.55):
        box("Dash trim",(sx,-.716,1.223),(.20,.016,.048),dark_red,.008)
    # Steering axis and a three-spoke aluminium wheel.
    hub = Vector((-.165,-.686,1.45))
    axis = Vector((0,-.822,.570)).normalized()
    a = Vector((1,0,0))
    b = axis.cross(a).normalized()
    cyl("Steering column",hub-axis*.18,hub,.085,rubber)
    wheelpts=[hub + .263*(a*math.cos(t*math.tau/64)+b*math.sin(t*math.tau/64)) for t in range(64)]
    tube("Steering wheel rim",wheelpts,.033,rubber,True)
    for t in (math.radians(15),math.radians(165),math.radians(270)):
        direction = math.cos(t)*a+math.sin(t)*b
        cyl("Steering wheel spoke",hub,hub+direction*.245,.024,metal,16)
    cyl("Wheel centre",hub-axis*.02,hub+axis*.035,.091,black)
    cyl("Wheel centre badge",hub+axis*.037,hub+axis*.045,.045,gold)
    for i in range(4):
        t=i*.16 + 1.35
        point=hub+.264*(a*math.cos(t)+b*math.sin(t))
        ball("Centre wheel stripe",point,.034,amber)
    shifter = Vector((.40,-.624,1.39))
    cyl("Gear lever gate",shifter,shifter+Vector((0,0,.027)),.085,black)
    cyl("Chrome shifter",shifter,shifter+Vector((.016,-.036,.16)),.018,metal)
    ball("Shifter knob",shifter+Vector((.016,-.036,.16)),.052,dark_red)
    for i,m in enumerate((mint,bulb)):
        pt=Vector((.475+i*.108,-.48,1.413))
        cyl("Button bezel",pt,pt+Vector((0,0,.026)),.044,black)
        cyl("Backlit pushbutton",pt+Vector((0,0,.027)),pt+Vector((0,0,.040)),.033,m)
    box("Front lower kick plate",(0,-.46,.635),(1.334,.084,1.014),red,.045)
    # Graphic stripe across the lower door anchors the high-contrast front design.
    for k,m in enumerate([dark_red,cream,dark_red]):
        points=[(-.655,-.509,.28+k*.082),(.658,-.509,.65+k*.082),
                (.658,-.509,.69+k*.082),(-.655,-.509,.32+k*.082)]
        mesh("Front graphic band",points,[(0,1,2,3)],m)
    label("Front panel number","01",(.34,-.513,.36),.365,cream,False,"impact",1.04,.18)
    label("Front panel type","GRAND PRIX",(.33,-.514,.183),.054,cream,False,"mono",1,.07)
    box("Coin box underlay",(-.389,-.521,.79),(.398,.059,.580),void,.033)
    box("Coin door",(-.389,-.555,.79),(.347,.032,.528),black,.018)
    for sx in (-.47,-.31):
        box("Coin insert bezel",(sx,-.576,.936),(.10,.025,.115),metal,.008)
        box("Coin slot",(sx,-.591,.947),(.067,.008,.016),void,.002)
        box("Coin return light",(sx,-.593,.910),(.048,.007,.020),bulb,.002)
    box("Change slot",(-.391,-.58,.642),(.184,.031,.069),void,.008)
    for sx in (-.538,-.240):
        for sz in (.558,1.027):
            cyl("Door screw",(sx,-.568,sz),(sx,-.577,sz),.012,metal,12)
    box("Plinth",(0,.011,.105),(1.43,.963,.13),black,.025)
    for x in (-.60,.60):
        for y in (-.32,.38):
            cyl("Adjustable cabinet foot",(x,y,.01),(x,y,.088),.061,rubber)


cabinet()
originals=list(scene.objects)
group=bpy.data.collections.new("Original cabinet design")
for ob in originals:
    for coll in list(ob.users_collection):
        coll.objects.unlink(ob)
    group.objects.link(ob)

def instance(name,pos,scale=1,rot=0):
    obj=bpy.data.objects.new(name,None)
    bpy.context.collection.objects.link(obj)
    obj.instance_type="COLLECTION"
    obj.instance_collection=group
    obj.location=pos
    obj.rotation_euler.z=rot
    obj.scale=(scale,)*3


instance("Cabinet 01 – foreground",(0,0,.012),1,-.025)
instance("Cabinet 02 – rear",(.85,1.94,.012),.94,.065)
box("Linoleum studio floor",(0,0,-.065),(200,200,.12),floor)

def light(name,pos,target,energy,color,size,shape="DISK"):
    data=bpy.data.lights.new(name,"AREA")
    data.energy=energy
    data.color=color
    data.shape=shape
    data.size=size
    obj=bpy.data.objects.new(name,data)
    bpy.context.collection.objects.link(obj)
    obj.location=pos
    obj.rotation_euler=(Vector(target)-obj.location).to_track_quat("-Z","Y").to_euler()


light("Large warm softbox",(-3,-4,5.5),(0,0,1.3),390,(1,.72,.51),4)
light("Orange edge light",(2.5,2.8,4.4),(.4,.5,1.3),460,(1,.33,.11),3)
light("Cool studio bounce",(4,-2.5,3.8),(0,0,1.35),165,(.67,.75,1),3.5)
light("Upper amber pool",(-.4,1.3,4.8),(.4,1,0),115,(1,.53,.22),2.8)
bpy.ops.object.camera_add()
cam=bpy.context.object
scene.camera=cam
target=Vector((-1.58,-.72,1.385))
cam.location=target+Vector((4.75,-10.2,3.75))
cam.rotation_euler=(target-cam.location).to_track_quat("-Z","Y").to_euler()
cam.data.type="ORTHO"
cam.data.ortho_scale=8.38
scene.render.filepath=str(ART/"night-drive-hero.webp")
if os.getenv("ARCADE_BLEND"):
    bpy.ops.wm.save_as_mainfile(filepath=os.environ["ARCADE_BLEND"])
bpy.ops.render.render(write_still=True)
