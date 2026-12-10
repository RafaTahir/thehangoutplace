extends Node3D

const TITLES := ["NIGHT DRIVE", "ORBIT BREAK", "STACK ATTACK", "ROOFTOP PINBALL", "ALPINE SLALOM", "PULSE GATES"]
const ACCENTS := ["#ff8357", "#6af7d7", "#bf9aff", "#ff929a", "#8de2ff", "#ffd18b"]
const CABINET_X := [-4.90, -2.94, -0.98, 0.98, 2.94, 4.90]
const CABINET_Z := -1.45
const EYE_HEIGHT := 1.55

var camera := Camera3D.new()
var materials := {}
var selected := -1
var heading := 0.0
var drag := false
var drag_distance := 0.0
var focus_index := -1
var web
var room_ready := false
var sharing := false
var pose_timer := 0.0
var roommates := {}

func _ready() -> void:
    var world := WorldEnvironment.new()
    var environment := Environment.new()
    environment.background_mode = Environment.BG_COLOR
    environment.background_color = Color("#211b27")
    environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
    environment.ambient_light_color = Color("#ffddbe")
    environment.ambient_light_energy = 0.86
    world.environment = environment
    add_child(world)
    var fill := DirectionalLight3D.new()
    fill.rotation_degrees = Vector3(-52, -22, 0)
    fill.light_color = Color("#ffe9d4")
    fill.light_energy = 0.78
    add_child(fill)
    make_room()
    for i in TITLES.size():
        make_cabinet(i)
    add_child(camera)
    camera.fov = 65
    camera.position = Vector3(0.0, EYE_HEIGHT, 5.55)
    camera.current = true
    if OS.has_feature("web"):
        web = JavaScriptBridge.get_interface("window")
        web.hangoutReady()
    room_ready = true
    update_selection()

func mat(hex: String, glow := false) -> StandardMaterial3D:
    var key := hex + str(glow)
    if not materials.has(key):
        var m := StandardMaterial3D.new()
        m.albedo_color = Color(hex)
        m.roughness = 0.74
        if glow:
            m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
        materials[key] = m
    return materials[key]

func box(parent: Node3D, at: Vector3, size: Vector3, color: String, glow := false) -> MeshInstance3D:
    var obj := MeshInstance3D.new()
    var mesh := BoxMesh.new()
    mesh.size = size
    obj.mesh = mesh
    obj.material_override = mat(color, glow)
    obj.position = at
    parent.add_child(obj)
    return obj

func drum(parent: Node3D, at: Vector3, radius: float, height: float, color: String) -> void:
    var obj := MeshInstance3D.new()
    var mesh := CylinderMesh.new()
    mesh.top_radius = radius
    mesh.bottom_radius = radius
    mesh.height = height
    mesh.radial_segments = 12
    obj.mesh = mesh
    obj.material_override = mat(color)
    obj.position = at
    parent.add_child(obj)

func label(parent: Node3D, at: Vector3, words: String, size: float, color: String) -> Label3D:
    var node := Label3D.new()
    node.text = words
    node.font_size = 64
    node.pixel_size = size
    node.outline_size = 0
    node.modulate = Color(color)
    node.position = at
    node.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
    parent.add_child(node)
    return node

func make_room() -> void:
    var floor_mesh := box(self, Vector3(0,-0.1,1.7), Vector3(13.8,0.2,12.2), "#50404a")
    var floor_material := ShaderMaterial.new()
    var shader := Shader.new()
    shader.code = "shader_type spatial; varying vec2 world; void vertex(){world=(MODEL_MATRIX*vec4(VERTEX,1.)).xz;} void fragment(){vec2 tile=world/0.80; vec2 edge=min(fract(tile),1.-fract(tile)); float grout=smoothstep(.008,.032,min(edge.x,edge.y)); float alt=mod(floor(tile.x)+floor(tile.y),2.); ALBEDO=mix(vec3(.038,.030,.040),mix(vec3(.115,.077,.095),vec3(.140,.095,.114),alt),grout); ROUGHNESS=.78;}"
    floor_material.shader = shader
    floor_mesh.material_override = floor_material
    box(self, Vector3(0,2.3,-3.7),Vector3(13.8,4.6,0.2),"#674c47")
    box(self, Vector3(0,4.65,1.9),Vector3(13.8,0.2,12.2),"#42343f")
    box(self, Vector3(0,2.2,7.8),Vector3(13.8,4.6,0.2),"#684b48")
    for direction in [-1,1]:
        var side: float = direction * 6.8
        box(self,Vector3(side,2.3,2),Vector3(0.2,4.6,12.2),"#70524e")
        box(self,Vector3(side-direction*0.13,1.12,2),Vector3(0.05,0.16,12.2),"#f2a97d")
        box(self,Vector3(side-direction*0.14,0.94,2),Vector3(0.05,0.10,12.2),"#b66053")
        for n in 6:
            var z := -2.8+n*1.9
            box(self,Vector3(side-direction*0.12,0.43,z),Vector3(0.05,0.81,0.035),"#342731")
        box(self,Vector3(side-direction*0.49,1.86,3.6),Vector3(0.25,0.77,2.3),"#351f2c")
        box(self,Vector3(side-direction*0.65,0.65,3.6),Vector3(0.75,0.22,2.35),"#af6063")
        for z in [2.8,4.4]:
            box(self,Vector3(side-direction*0.65,0.29,z),Vector3(0.25,0.56,0.24),"#392c32")
    for x in [-6.1,-3.0,0.0,3.0,6.1]:
        box(self, Vector3(x,4.48,1.9),Vector3(0.12,0.25,12.1),"#39303a")
    for x in [-3.6,3.6]:
        box(self,Vector3(x,4.36,-0.2),Vector3(0.35,0.12,4.2),"#261f28")
        box(self,Vector3(x,4.285,-0.2),Vector3(0.18,0.035,4.08),"#ffe6bd",true)
    for n in 30:
        box(self,Vector3(-6.5+n*0.45,2.22,-3.56),Vector3(0.027,4.4,0.055),"#513a36")
    box(self,Vector3(0,3.39,-3.48),Vector3(9.0,0.98,0.17),"#382934")
    box(self,Vector3(0,3.90,-3.32),Vector3(9.1,0.055,0.07),"#ffbb90",true)
    box(self,Vector3(0,2.89,-3.32),Vector3(9.1,0.055,0.07),"#ff967a",true)
    label(self,Vector3(0,3.40,-3.34),"THE HANG OUT PLACE",0.0105,"#ffdcbd")
    for x in [-6.25,6.25]:
        box(self,Vector3(x,1.26,-2.25),Vector3(0.8,2.52,0.7),"#493241")
        box(self,Vector3(x,1.99,-1.87),Vector3(0.65,0.48,0.10),"#e4ad73")
        label(self,Vector3(x,2.0,-1.81),"CHANGE",0.00235,"#352a30")
        box(self,Vector3(x,1.19,-1.875),Vector3(0.36,0.53,0.1),"#2c2530")
        box(self,Vector3(x,1.22,-1.80),Vector3(0.20,0.04,0.04),"#ffe2af",true)
    # Wall-to-wall platform and a pair of thin aisle markings anchor the machines.
    box(self,Vector3(0,0.055,-1.57),Vector3(11.8,0.11,2.1),"#332735")
    for x in [-6.0,6.0]:
        box(self,Vector3(x,0.012,1.7),Vector3(0.052,0.012,8.2),"#d08d76")

func make_cabinet(index: int) -> void:
    var cabinet := Node3D.new()
    cabinet.position = Vector3(CABINET_X[index],0.11,CABINET_Z)
    add_child(cabinet)
    var accent: String = ACCENTS[index]
    var shell: String = ["#874435","#27665b","#654b7d","#93485f","#456e85","#99683d"][index]
    box(cabinet,Vector3(0,0.61,0),Vector3(1.60,1.22,0.94),shell)
    box(cabinet,Vector3(0,0.11,0.02),Vector3(1.65,0.19,0.99),"#231e28")
    box(cabinet,Vector3(0,0.64,0.48),Vector3(1.36,0.77,0.06),"#312733")
    box(cabinet,Vector3(0,0.62,0.53),Vector3(0.35,0.49,0.06),"#161921")
    box(cabinet,Vector3(-0.06,0.72,0.566),Vector3(0.11,0.105,0.018),accent,true)
    box(cabinet,Vector3(0.09,0.72,0.566),Vector3(0.044,0.115,0.018),"#b8a49e")
    for slit in 4:
        box(cabinet,Vector3(0,0.45+slit*0.042,0.57),Vector3(0.21,0.016,0.012),"#554454")
    box(cabinet,Vector3(0,1.67,-0.035),Vector3(1.57,1.04,0.78),"#29222e")
    for side in [-1,1]:
        box(cabinet,Vector3(side*0.807,1.69,-0.01),Vector3(0.09,1.22,0.93),shell)
        box(cabinet,Vector3(side*0.807,1.69,0.469),Vector3(0.042,1.25,0.035),accent,true)
    box(cabinet,Vector3(0,2.22,0.026),Vector3(1.78,0.41,1.00),shell)
    box(cabinet,Vector3(0,2.23,0.540),Vector3(1.67,0.31,0.048),"#211c29")
    box(cabinet,Vector3(0,2.426,0.552),Vector3(1.76,0.033,0.03),accent,true)
    label(cabinet,Vector3(0,2.235,0.572),TITLES[index],0.00345 * minf(1.0, 11.0 / TITLES[index].length()),accent)
    var screen := box(cabinet,Vector3(0,1.69,0.36),Vector3(1.30,0.73,0.085),"#151522")
    screen.rotation_degrees.x = -7
    var art := MeshInstance3D.new()
    var quad := QuadMesh.new()
    quad.size = Vector2(1.23,0.66)
    art.mesh = quad
    art.position.z = 0.045
    screen.add_child(art)
    var screen_mat := StandardMaterial3D.new()
    screen_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
    screen_mat.albedo_texture = screen_texture(index)
    art.material_override = screen_mat
    box(cabinet,Vector3(0,1.249,0.28),Vector3(1.78,0.20,0.80),shell)
    var deck := box(cabinet,Vector3(0,1.368,0.39),Vector3(1.62,0.055,0.58),"#302c37")
    deck.rotation_degrees.x = 5
    box(cabinet,Vector3(0,1.23,0.694),Vector3(1.69,0.030,0.035),accent,true)
    if index == 3:
        # A tabletop machine with a glass-covered playfield, bumpers and flippers.
        var field := box(cabinet,Vector3(0,1.33,0.65),Vector3(1.56,0.115,0.92),"#3a253a")
        field.rotation_degrees.x = 7
        for side in [-1,1]:
            box(field,Vector3(side*0.754,0.09,0),Vector3(0.052,0.10,0.95),accent,true)
            var flipper := box(field,Vector3(side*0.27,0.089,0.27),Vector3(0.35,0.049,0.09),"#ffe0b7",true)
            flipper.rotation_degrees.y = -side*21
            drum(field,Vector3(side*0.32,0.10,-0.14),0.116,0.075,accent)
        drum(field,Vector3(0,0.11,-0.31),0.09,0.070,"#fbd484")
        return
    if index == 4:
        # Two ski grips share a silver handlebar.
        box(cabinet,Vector3(0,1.53,0.48),Vector3(0.89,0.06,0.07),"#b3aeb6")
        for side in [-1,1]:
            box(cabinet,Vector3(side*0.52,1.54,0.50),Vector3(0.24,0.095,0.13),accent)
            box(cabinet,Vector3(side*0.26,1.46,0.49),Vector3(0.075,0.18,0.07),"#51485a")
        return
    if index == 5:
        for pad in 4:
            var key := box(cabinet,Vector3(-0.48+pad*0.32,1.426,0.48),Vector3(0.24,0.09,0.24),"#40303f")
            box(key,Vector3(0,0.052,0),Vector3(0.19,0.02,0.19),["#8ee9ef","#facb92","#fb9ea7","#c3adeb"][pad],true)
        return
    drum(cabinet,Vector3(-0.35,1.42,0.49),0.08,0.077,"#1a1b22")
    drum(cabinet,Vector3(-0.35,1.49,0.49),0.028,0.13,"#b2a5a1")
    var ball := MeshInstance3D.new()
    var sphere := SphereMesh.new()
    sphere.radius = 0.085
    sphere.height = 0.17
    sphere.radial_segments = 12
    sphere.rings = 6
    ball.mesh = sphere
    ball.material_override = mat(accent)
    ball.position = Vector3(-0.35,1.57,0.49)
    cabinet.add_child(ball)
    for button in 3:
        drum(cabinet,Vector3(0.16+0.14*button,1.425,0.48-0.045*button),0.078,0.057,accent)

func screen_texture(index: int) -> Texture2D:
    var drawings: Array[String] = [
        '<circle cx="153" cy="34" r="22" fill="#ffa778"/><path fill="#422956" d="M0 60L31 37 52 54 79 27 128 64 173 42 220 62V78H0Z"/><path fill="#653b68" d="M0 68L53 45 99 70 125 56 157 66 199 49 220 60V83H0Z"/><path fill="#171a30" d="M21 120L103 70h12l85 50Z"/><path fill="none" stroke="#fe8f68" stroke-width="3" d="M12 120L101 70m104 50-89-50"/><path fill="none" stroke="#f5c4a1" stroke-width="3" d="M107 78l-3 5m-4 6-8 11m-7 10-9 10"/>',
        '<circle cx="146" cy="43" r="30" fill="#195653"/><circle cx="152" cy="38" r="22" fill="#2e7971"/><ellipse cx="142" cy="48" rx="52" ry="7" transform="rotate(-20 142 48)" fill="none" stroke="#72f9d1" stroke-width="3"/><path fill="#cef5dc" d="M54 82l7-19 7 19-7-3Z"/><g fill="#b7e6d8"><circle cx="39" cy="27" r="2"/><circle cx="89" cy="43" r="1"/><circle cx="190" cy="81" r="2"/><circle cx="111" cy="89" r="2"/><circle cx="78" cy="17" r="2"/><circle cx="18" cy="69" r="1"/></g>',
        '<circle cx="165" cy="32" r="23" fill="#60466e"/><g fill="#a880d7"><path d="M62 82l50-14 41 11-51 15Z"/><path d="M70 66l47-14 38 10-49 15Z"/><path d="M82 50l41-13 34 9-43 13Z"/><path d="M111 30l30-10 22 7-31 9Z"/></g><g fill="#674c91"><path d="M62 83l40 12v11L62 95Z"/><path d="M70 67l36 11v10L70 76Z"/><path d="M82 51l32 10v9L82 61Z"/></g><g fill="#dfc6fb"><path d="M102 95l51-15v10l-51 16Z"/><path d="M106 78l49-14v9l-49 16Z"/><path d="M114 61l43-13v8l-43 14Z"/></g>',
        '<path d="M0 94h20V74h17v12h15V54h19v28h16v-9h15v25h18V50h20v19h24v-9h16v34h40v26H0z" fill="#6d3652"/><path d="M39 111L64 18h91l26 93" fill="none" stroke="#fa9fad" stroke-width="4"/><g fill="#ffd398" stroke="#e879a2" stroke-width="4"><circle cx="86" cy="48" r="10"/><circle cx="134" cy="49" r="10"/><circle cx="110" cy="71" r="7"/></g><path d="m64 93 34 13m49-13-32 13" stroke="#ffddb4" stroke-width="7"/><circle cx="133" cy="79" r="6" fill="#fff2db"/>',
        '<path d="M0 79 55 18l20 24L118 7l60 61 20-21 22 26v47H0z" fill="#5685a3"/><path d="m29 48 26-30 21 26-15-8-7 5-7-9-9 15m53-15 27-25 32 33-22-12-9 7-8-12z" fill="#def9ff"/><path d="M0 101l120-48-18 25 118-15v57H0z" fill="#cfedf0"/><path d="m33 114 75-41-51 47" fill="#a6ccd9"/><g stroke="#e55f63" stroke-width="3"><path d="m73 82-2-23m-1 2 15-1 1 7-15 1m70 47-3-31m0 1 21 1v8h-20"/></g>',
        '<g fill="none" stroke-linejoin="round"><path d="m5 9 210 2 2 96-209 4z" stroke="#664c59" stroke-width="4"/><path d="m31 23 158 1 1 71-159 2z" stroke="#a96a70" stroke-width="4"/><path d="m55 35 110 2 1 48-112-1z" stroke="#f9bd83" stroke-width="4"/><path d="m83 47 54 1 1 24-56 1z" stroke="#fdebba" stroke-width="3"/><path d="M0 0l90 51m130-51-89 51M0 120l90-52m130 52-89-52" stroke="#5b4b63" stroke-width="2"/></g><path d="m104 65 7-13 8 13-8-4z" fill="#9cf0e1"/>'

    ]
    var svg := '<svg xmlns="http://www.w3.org/2000/svg" width="220" height="120"><rect width="220" height="120" fill="%s"/>%s</svg>' % [["#5f3454","#142831","#322c48","#40283e","#83c8e3","#2d283e"][index],drawings[index]]
    var image := Image.new()
    image.load_svg_from_string(svg,2)
    return ImageTexture.create_from_image(image)

func _input(event: InputEvent) -> void:
    if not room_ready: return
    if event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT:
        drag = event.pressed
        if drag:
            drag_distance = 0
        elif drag_distance < 8:
            pick_cabinet(event.position)
    if event is InputEventMouseMotion and drag:
        drag_distance += event.relative.length()
        if drag_distance > 5:
            heading -= event.relative.x * 0.0054
            focus_index = -1
    if event is InputEventKey and event.pressed and not event.echo:
        if event.keycode == KEY_ENTER or event.keycode == KEY_E:
            if web != null: web.hangoutPlay(selected)
        elif event.keycode == KEY_ESCAPE and web != null:
            web.hangoutClose()

func pick_cabinet(point: Vector2) -> void:
    var ray := camera.project_ray_normal(point)
    if abs(ray.z) < 0.0001: return
    var t := (CABINET_Z+0.5-camera.position.z) / ray.z
    if t < 0: return
    var point3 := camera.position + ray*t
    if point3.y < 0 or point3.y > 2.75: return
    for i in TITLES.size():
        if abs(point3.x - CABINET_X[i]) < 0.93:
            focus_index = i
            return

func _process(delta: float) -> void:
    if not room_ready: return
    var dt := minf(delta,0.08)
    var x := float(Input.is_key_pressed(KEY_D) or Input.is_key_pressed(KEY_RIGHT)) - float(Input.is_key_pressed(KEY_A) or Input.is_key_pressed(KEY_LEFT))
    var z := float(Input.is_key_pressed(KEY_W) or Input.is_key_pressed(KEY_UP)) - float(Input.is_key_pressed(KEY_S) or Input.is_key_pressed(KEY_DOWN))
    if web != null:
        x += float(web.hangoutX)
        z += float(web.hangoutZ)
        var requested := int(web.hangoutFocus)
        if requested >= 0 and requested < TITLES.size():
            focus_index = requested
            web.hangoutFocus = -1
    if abs(x)+abs(z) > 0.001:
        focus_index = -1
        var direction := (camera.transform.basis.x*x-camera.transform.basis.z*z).normalized()
        camera.position.x = clampf(camera.position.x+direction.x*dt*3.3,-5.9,5.9)
        camera.position.z = clampf(camera.position.z+direction.z*dt*3.3,-0.11,6.96)
    if focus_index >= 0:
        var target := Vector3(CABINET_X[focus_index],EYE_HEIGHT,1.28)
        camera.position = camera.position.lerp(target,1-exp(-dt*5))
        heading = lerp_angle(heading,0.0,1-exp(-dt*6))
    camera.rotation = Vector3(0,heading,0)
    update_selection()
    update_roommates(dt)

func make_robot(person: Dictionary) -> Node3D:
    var bot := Node3D.new()
    var colors := ["#f48c72", "#79bea9", "#b99ade", "#f4cd81", "#93b1d1"]
    var paint: String = colors[absi(str(person.id).hash()) % colors.size()]
    add_child(bot)
    var body := Node3D.new()
    body.name = "Body"
    bot.add_child(body)
    box(body,Vector3(0,0.79,0),Vector3(0.45,0.48,0.34),paint)
    box(body,Vector3(0,1.24,0),Vector3(0.57,0.44,0.39),paint)
    box(body,Vector3(0,1.25,-0.202),Vector3(0.45,0.23,0.037),"#292a38")
    for side in [-1,1]:
        box(body,Vector3(side*0.12,1.26,-0.227),Vector3(0.081,0.055,0.018),"#c4fcef",true)
        box(body,Vector3(side*0.33,0.80,0),Vector3(0.16,0.39,0.22),paint)
        box(body,Vector3(side*0.14,0.34,0),Vector3(0.15,0.41,0.22),"#333039")
        box(body,Vector3(side*0.14,0.10,-0.045),Vector3(0.21,0.16,0.34),paint)
    box(body,Vector3(0,0.8,-0.182),Vector3(0.22,0.085,0.018),"#fff0c5",true)
    var nameplate := label(bot,Vector3(0,1.73,0),str(person.handle),0.0039,"#fff1dc")
    nameplate.name = "Handle"
    nameplate.billboard = BaseMaterial3D.BILLBOARD_ENABLED
    nameplate.outline_size = 14
    nameplate.outline_modulate = Color("#1b1624")
    bot.position = Vector3(float(person.x),0,float(person.z))
    return bot

func receive_peers(people: Array) -> void:
    var active := {}
    for person in people:
        var id := str(person.id)
        active[id] = true
        if not roommates.has(id):
            roommates[id] = {"node":make_robot(person), "goal":Vector3.ZERO, "heading":0.0}
        var entry: Dictionary = roommates[id]
        entry.goal = Vector3(float(person.x),0,float(person.z))
        entry.heading = float(person.facing)
        var node: Node3D = entry.node
        node.get_node("Handle").text = str(person.handle)
    for id in roommates.keys():
        if not active.has(id):
            roommates[id].node.queue_free()
            roommates.erase(id)

func update_roommates(dt: float) -> void:
    if web == null or not web.hangoutShared: return
    if not sharing:
        sharing = true
        camera.position.x = clampf(float(web.hangoutSpawnX),-5.9,5.9)
        camera.position.z = clampf(float(web.hangoutSpawnZ),-0.11,6.96)
        heading = atan2(camera.position.x,camera.position.z-CABINET_Z)
    pose_timer -= dt
    if pose_timer <= 0:
        pose_timer = 0.25
        web.hangoutPose(camera.position.x,camera.position.z,wrapf(heading,-PI,PI))
    var packet := str(web.hangoutPeers)
    if not packet.is_empty():
        web.hangoutPeers = ""
        var people = JSON.parse_string(packet)
        if people is Array: receive_peers(people)
    for entry in roommates.values():
        var avatar: Node3D = entry.node
        avatar.position = avatar.position.lerp(entry.goal,1-exp(-dt*5))
        avatar.get_node("Body").rotation.y = lerp_angle(avatar.get_node("Body").rotation.y,float(entry.heading),1-exp(-dt*6))
        var separation := Vector2(avatar.position.x-camera.position.x,avatar.position.z-camera.position.z).length()
        avatar.visible = separation > 0.38

func update_selection() -> void:
    var winner := 0
    var score := -INF
    for i in TITLES.size():
        var to_cabinet := Vector3(CABINET_X[i],EYE_HEIGHT,CABINET_Z) - camera.position
        var value := (-camera.transform.basis.z).dot(to_cabinet.normalized()) - 0.022*to_cabinet.length()
        if value > score:
            score = value
            winner = i
    if focus_index >= 0: winner = focus_index
    if winner != selected:
        selected = winner
        if web != null: web.hangoutSelected(winner)
