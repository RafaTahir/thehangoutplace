shader_type spatial;

varying vec3 world;
void vertex() { world = (MODEL_MATRIX * vec4(VERTEX,1.0)).xyz; }
float hash(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7))) * 43758.5453); }
float grain(vec2 p) {
    vec2 i=floor(p), f=fract(p);
    f=f*f*(3.0-2.0*f);
    return mix(mix(hash(i),hash(i+vec2(1.0,0.0)),f.x),mix(hash(i+vec2(0.0,1.0)),hash(i+vec2(1.0)),f.x),f.y);
}
vec3 neon(int i) {
    if(i==0)return vec3(1.00,.25,.095);
    if(i==1)return vec3(.13,.96,.72);
    if(i==2)return vec3(.58,.29,.94);
    if(i==3)return vec3(1.00,.27,.43);
    if(i==4)return vec3(.25,.65,1.00);
    return vec3(1.00,.59,.19);
}
float panel(vec2 p, vec2 half_size, float blur) {
    vec2 edge=abs(p)-half_size;
    return 1.0-smoothstep(-blur,blur,max(edge.x,edge.y));
}

void fragment() {
    vec2 pos=world.xz;
    vec2 g=pos / .86;
    vec2 tile=floor(g), unit=fract(g);
    vec2 edge=min(unit,1.0-unit)*.86;
    float seam=min(edge.x,edge.y);
    float body=smoothstep(.004,.017,seam);
    float worn=grain(pos*vec2(13.0,17.0))*.55+grain(pos*3.7)*.45;
    float flecks=smoothstep(.73,.94,grain(pos*125.0));
    float sheen=.54+.22*hash(tile+7.3)+.12*worn;
    vec3 base=mix(vec3(.054,.043,.063),vec3(.112,.090,.114),hash(tile)*.66+worn*.34);
    base+=.016*flecks;
    vec3 reflection=vec3(0.0), spill=vec3(0.0);
    vec3 ray=world-CAMERA_POSITION_WORLD;
    float k=(-.88-world.z)/min(-.001,ray.z);
    bool faces_cabinets=ray.z<-.001 && k>0.0;
    vec2 image=vec2(world.x+k*ray.x,world.y-k*ray.y);
    image.x+=(worn-.5)*.19+(hash(tile)-.5)*.058;
    image.y+=(grain(pos*vec2(5.0,18.0))-.5)*.23;
    for(int i=0;i<6;i++) {
        float cx=-4.90+float(i)*1.96;
        vec3 color=neon(i);
        float x=pos.x-cx, z=pos.y+.80;
        spill+=color*exp(-x*x*2.0-max(z,0.0)*.91)*smoothstep(-1.3,-.12,z)*.22;
        if(faces_cabinets) {
            vec2 uv=image-vec2(cx,0.0);
            float blur=.075+.10*worn+.021*abs(k);
            float screen=panel(uv-vec2(0.0,1.77),vec2(.60,.32),blur);
            float marquee=panel(uv-vec2(0.0,2.34),vec2(.72,.105),blur);
            float trim=panel(vec2(abs(uv.x)-.805,uv.y-1.77),vec2(.023,.53),blur);
            float cabinet_bar=panel(uv-vec2(0.0,1.34),vec2(.78,.025),blur);
            float picture=.44+.36*grain(vec2(uv.x*4.7+float(i),uv.y*9.0));
            reflection+=color*(.66*screen*picture+.64*marquee+.14*trim+.16*cabinet_bar);
        }
    }
    float fresnel=pow(1.0-abs(normalize(ray).y),1.2);
    vec3 warm=vec3(.43,.23,.15)*exp(-abs(abs(pos.x)-5.9)*2.0)*.15;
    ALBEDO=mix(vec3(.021,.017,.025),base+warm,body);
    EMISSION=body*(spill+reflection*sheen*(.36+.90*fresnel));
    ROUGHNESS=mix(.70,.24+.15*worn,body);
    METALLIC=.23*body;
    SPECULAR=.52;
}
