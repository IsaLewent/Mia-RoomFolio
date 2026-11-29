uniform sampler2D uMorningMap;
uniform sampler2D uNightMap;
uniform float uMix;

varying vec2 vUv;

void main() {
    vec4 finalColor;

    if (uMix <= 0.0001) {
        finalColor = texture2D(uMorningMap, vUv);
    } else if (uMix >= 0.9999) {
        finalColor = texture2D(uNightMap, vUv);
    } else {
        finalColor = mix(texture2D(uMorningMap, vUv), texture2D(uNightMap, vUv), uMix);
    }

    gl_FragColor = finalColor;

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
}
