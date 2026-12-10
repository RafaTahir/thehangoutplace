"""Build the Pulse Gates interceptor and accelerator bay with Blender 5.

Run blender --background --python scripts/build-pulse-flight.py.
"""
import math
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

OUT = Path(__file__).resolve().parents[1] / "public" / "models"
OUT.mkdir(parents=True, exist_ok=True)
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete()


def material(name, rgb, metal, rough, light=0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*rgb, 1)
    shader.inputs["Metallic"].default_value = metal
    shader.inputs["Roughness"].default_value = rough
    if light:
        shader.inputs["Emission Color"].default_value = (*rgb, 1)
        shader.inputs["Emission Strength"].default_value = light
    return mat


hull = material("Ceramic pearl", (.59, .67, .73), .58, .25)
alloy = material("Brushed titanium", (.22, .28, .36), .83, .29)
carbon = material("Carbon ceramic", (.033, .047, .067), .67, .36)
copper = material("Anodized copper", (.75, .27, .096), .72, .27)
paint = material("Signal vermilion", (.89, .12, .036), .48, .23)
glass = material("Iridescent canopy", (.024, .16, .22), .81, .12)
ice = material("Ion core", (.09, .8, 1), .24, .18, 4.8)
amber = material("Amber lens", (1, .31, .048), .15, .19, 3.3)


def mesh(name, vertices, faces, mat, bevel=0, smooth=False):
    data = bpy.data.meshes.new(name)
    data.from_pydata(vertices, [], faces)
    bm = bmesh.new()
    bm.from_mesh(data)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(data)
    bm.free()
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    data.materials.append(mat)
    if smooth:
        for face in data.polygons:
            face.use_smooth = True
    if bevel:
        edges = obj.modifiers.new("Machined edges", "BEVEL")
        edges.width = bevel
        edges.segments = 3
        edges.limit_method = "ANGLE"
        normal = obj.modifiers.new("Face normals", "WEIGHTED_NORMAL")
        normal.keep_sharp = True
    return obj


def extrude(name, points, bottom, top, mat, bevel=0):
    n = len(points)
    vertices = [(x,y,z) for z in [bottom,top] for x,y in points]
    faces = [tuple(range(n)),tuple(range(n,2*n))]
    faces += [(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    return mesh(name,vertices,faces,mat,bevel)


def loft(name, sections, mat, sides=24):
    vertices = []
    for y,width,height,mid in sections:
        for j in range(sides):
            a = math.tau*j/sides
            vertices.append((width*math.cos(a),y,mid+height*math.sin(a)))
    faces = [tuple(range(sides)),tuple(range(len(vertices)-sides,len(vertices)))]
    for k in range(len(sections)-1):
        for j in range(sides):
            a = k*sides+j
            b = k*sides+(j+1)%sides
            faces.append((a,b,b+sides,a+sides))
    return mesh(name,vertices,faces,mat,smooth=True)


def collar(name, x, y, z, radius, inner, length, mat, count=44):
    v = []
    for dy,r in [(0,radius),(length,radius),(length,inner),(0,inner)]:
        for n in range(count):
            a = math.tau*n/count
            v.append((x+r*math.cos(a),y+dy,z+r*math.sin(a)))
    faces = []
    for k in range(4):
        for i in range(count):
            j=(i+1)%count
            faces.append((k*count+i,k*count+j,((k+1)%4)*count+j,((k+1)%4)*count+i))
    return mesh(name,v,faces,mat,.008)


def export(name):
    # Group each finish into a single draw call, including beveled trim and rivets.
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.convert(target="MESH")
    for mat in list(bpy.data.materials):
        group=[o for o in bpy.context.scene.objects if o.type=="MESH" and o.data.materials and o.data.materials[0]==mat]
        if not group: continue
        bpy.ops.object.select_all(action="DESELECT")
        for o in group: o.select_set(True)
        bpy.context.view_layer.objects.active=group[0]
        bpy.ops.object.join()
        bpy.context.object.name=mat.name
    bpy.ops.export_scene.gltf(filepath=str(OUT/(name+".glb")),export_format="GLB",
                              export_animations=False,export_cameras=False,export_lights=False)
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete()


loft("Variable-section fuselage", [(-1.2,.36,.24,.0),(-.88,.51,.31,.04),(-.2,.49,.32,.07),
     (.52,.37,.29,.07),(1.15,.23,.17,.04),(1.86,.025,.025,.0)], hull,32)
loft("Smoked flight canopy", [(-.51,.21,.17,.25),(-.16,.34,.28,.29),(.28,.30,.30,.30),
     (.71,.22,.18,.26),(1.06,.035,.03,.20)],glass,32)
loft("Canopy spine", [(-.48,.027,.018,.42),(-.13,.031,.017,.57),(.29,.031,.018,.59),
     (.71,.021,.014,.445),(1.02,.012,.011,.24)],alloy,12)
for side in [-1,1]:
    def mirror(points): return [(x*side,y) for x,y in points]
    extrude("Swept mainplane",mirror([(.34,.75),(.69,.21),(1.77,-.85),(1.81,-1.22),(.76,-.89),(.3,-.99)]),-.085,.045,hull,.035)
    extrude("Wing inset",mirror([(.57,.26),(1.52,-.77),(1.47,-.86),(.68,-.56)]),.042,.06,paint,.013)
    extrude("Wingtip",mirror([(1.5,-.61),(1.77,-.85),(1.81,-1.22),(1.55,-1.1)]),.045,.07,carbon,.012)
    extrude("Wing light",mirror([(1.65,-.84),(1.74,-.89),(1.75,-.95),(1.63,-.88)]),.07,.087,ice,.006)
    sock=loft("Engine nacelle",[(-1.28,.24,.24,.06),(-1.06,.29,.28,.09),(-.5,.29,.26,.08),(.16,.20,.19,.06),(.53,.085,.09,.06)],alloy)
    sock.location.x=.48*side
    collar("Nozzle bell",.48*side,-1.42,.06,.256,.195,.24,carbon)
    collar("Nozzle bright rim",.48*side,-1.435,.06,.255,.223,.026,alloy)
    collar("Plasma segments",.48*side,-1.418,.06,.199,.151,.035,ice)
    collar("Burner core",.48*side,-1.405,.06,.143,.015,.024,ice,32)
    for y in [-1.17,-1.06,-.95]:
        collar("Heat shielding",.48*side,y,.07,.266,.252,.025,carbon)
    # Twin canted stabilizers with a glazed light on each trailing tip.
    pts=[(.39*side,-1.08,.14),(.48*side,-.35,.16),(.78*side,-1.01,.76),(.77*side,-1.29,.72)]
    pts+= [(x+side*.055,y,z) for x,y,z in pts]
    faces=[(0,1,2,3),(4,5,6,7)]+[(i,(i+1)%4,(i+1)%4+4,i+4) for i in range(4)]
    mesh("Tail vane",pts,faces,paint,.019)
    for i in range(4):
        y=-.77+i*.09
        extrude("Intake louvre",mirror([(.61,y),(.82,y-.08),(.82,y-.04),(.62,y+.04)]),.055,.09,carbon,.007)
export("pulse-interceptor")


def arc(name, first, last, inner, outer, front, back, mat, steps=8):
    verts=[]
    for y,r in [(front,inner),(front,outer),(back,outer),(back,inner)]:
        for j in range(steps+1):
            a=first+(last-first)*j/steps
            verts.append((r*math.cos(a),y,r*math.sin(a)))
    n=steps+1
    faces=[]
    for k in range(4):
        for j in range(steps):
            faces.append((k*n+j,k*n+j+1,((k+1)%4)*n+j+1,((k+1)%4)*n+j))
    faces.extend([(0,n,2*n,3*n),(n-1,2*n-1,3*n-1,4*n-1)])
    return mesh(name,verts,faces,mat,.014)


for i in range(12):
    a=math.tau*i/12
    arc("Outer ring casting",a+.018,a+.50,5.01,5.35,-.28,.45,carbon)
    arc("Titanium face",a+.039,a+.48,4.82,5.17,-.39,-.23,alloy)
    arc("Pearl inset",a+.064,a+.43,4.93,5.12,-.435,-.39,hull)
    arc("Inner copper conduit",a+.01,a+.51,4.74,4.80,-.16,.2,copper)
    arc("Light rail",a+.055,a+.36,4.79,4.84,-.405,-.395,ice if i%3 else amber)
    for j in range(4):
        start=a+.37+j*.029
        arc("Vent fin",start,start+.014,4.84,5.12,-.445,-.41,carbon,2)
    arc("Bay connector",a-.023,a+.014,4.87,5.48,-.56,.65,carbon,3)
    arc("Connector markings",a-.015,a+.004,5.03,5.25,-.585,-.56,amber,2)
export("pulse-accelerator")
