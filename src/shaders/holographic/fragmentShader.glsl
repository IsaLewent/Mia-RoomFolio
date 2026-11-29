uniform float uTime;
uniform vec3 uColor;

varying vec3 vPosition;
varying vec3 vNormal;

void main() {
    //? Normalize Normal
    vec3 normal = normalize(vNormal);
    if (!gl_FrontFacing) {
        normal *= -1.0;
    }

    //? Stripes
    float stripes = fract((vPosition.y - mod(uTime * 0.01, 1.0)) * 100.0);
    stripes = stripes * stripes * stripes;

    //? Fresnel
    vec3 viewDirection = normalize(vPosition - cameraPosition);
    float fresnel = max(dot(viewDirection, normal) + 1.0, 0.0);
    fresnel = fresnel * fresnel;

    //? Falloff
    float falloff = smoothstep(0.8, 0.0, fresnel);

    //? Holographic
    float holographic = fresnel * (stripes + 1.25) * falloff;

    //? Final Color
    gl_FragColor = vec4(uColor, holographic);

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
}
