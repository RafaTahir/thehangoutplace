shader_type spatial;
render_mode unshaded, cull_disabled;
uniform sampler2D screen_art : source_color, filter_linear;
uniform vec4 glass_tint : source_color = vec4(.80,.95,1.0,1.0);
uniform vec2 art_cell = vec2(0.0);

void vertex() {
    vec2 p=UV*2.0-1.0;
    VERTEX.z += .035*max(0.0,(1.0-p.x*p.x)*(1.0-p.y*p.y));
}
void fragment() {
    vec2 uv=UV, p=uv*2.0-1.0;
    vec2 curved=p*(1.0+vec2(.036*p.y*p.y,.040*p.x*p.x));
    vec2 sample_uv=clamp(curved*.5+.5,vec2(.001),vec2(.999));
    vec3 picture=texture(screen_art,(art_cell+sample_uv)/vec2(3.0,2.0)).rgb;
    float radius=length(max(abs(curved)-vec2(.88,.82),vec2(0.0)));
    float edge=1.0-smoothstep(.11,.185,radius);
    float aa=clamp(fwidth(uv.y)*150.0,0.0,1.0);
    float scan=1.0-(.055+.045*cos(uv.y*470.0))*(1.0-aa);
    float glare=exp(-pow((uv.y+.32*uv.x-.15)*13.0,2.0))*(.052+.070*(1.0-uv.x));
    float corner=exp(-length((uv-vec2(.10,.095))*vec2(4.3,6.0)))*.14;
    vec3 reflected=glass_tint.rgb*(glare+corner);
    ALBEDO=mix(vec3(.014,.018,.023),picture*scan*(1.06-.105*dot(p,p))+reflected,edge);
}
