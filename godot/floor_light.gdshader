shader_type spatial;
render_mode unshaded, blend_add, cull_disabled, depth_draw_never;
uniform vec4 light_color : source_color = vec4(1.0,.4,.2,1.0);
uniform float intensity = .30;
void fragment(){
    vec2 p=UV*2.0-1.0;
    float falloff=pow(max(0.0,1.0-dot(p,p)),2.5);
    ALBEDO=light_color.rgb;
    ALPHA=falloff*intensity;
}
