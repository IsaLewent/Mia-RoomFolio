#include "../includes/random2D.glsl"

varying vec3 vPosition;
varying vec3 vNormal;

uniform float uTime;

void main() {
    //? Model Position
    vec4 modelPosition = modelMatrix * vec4(position, 1.0);

    float wrappedTime = mod(uTime, 100.0);
    float glitchTime = uTime - modelPosition.y * 20.0;
    float glitchStrength = (sin(glitchTime) + sin(glitchTime * 3.45) + sin(glitchTime * 8.45)) * 0.5;
    glitchStrength = smoothstep(0.3, 1.0, glitchStrength) * 0.095;

    float glitchOffset = (random(modelPosition.xz + wrappedTime) - 0.5) * glitchStrength;
    modelPosition.x += glitchOffset;
    modelPosition.z += glitchOffset;

    //? Final Position
    gl_Position = projectionMatrix * viewMatrix * modelPosition;

    vPosition = modelPosition.xyz;
    vNormal = (modelMatrix * vec4(normal, 0.0)).xyz;
}
