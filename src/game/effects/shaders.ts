import * as THREE from 'three';

/**
 * Custom GLSL Shaders for volumetric light shafts, floating dust particles,
 * eerie mirror illusions, and flickering diya oil lamp flames.
 */

export function createDustShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color('#e8c98e') },
    },
    vertexShader: `
      uniform float uTime;
      attribute float aScale;
      attribute float aPhase;
      varying float vAlpha;

      void main() {
        vec3 p = position;
        p.y += sin(uTime * 0.45 + aPhase) * 0.35;
        p.x += cos(uTime * 0.3 + aPhase * 1.3) * 0.22;
        p.z += sin(uTime * 0.35 + aPhase * 0.7) * 0.22;

        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = clamp(aScale * (26.0 / max(1.0, -mvPosition.z)), 1.0, 7.5);
        vAlpha = 0.14 + 0.18 * sin(uTime * 1.2 + aPhase);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      varying float vAlpha;

      void main() {
        float dist = length(gl_PointCoord - vec2(0.5));
        if (dist > 0.5) discard;
        float glow = smoothstep(0.5, 0.1, dist);
        gl_FragColor = vec4(uColor, glow * max(0.04, vAlpha));
      }
    `,
  });
}

export function createMirrorShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uDistortion: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uDistortion;
      varying vec2 vUv;

      void main() {
        vec2 uv = vUv;
        float wave = sin(uv.y * 14.0 + uTime * 2.2) * (0.015 + uDistortion * 0.04);
        uv.x += wave;

        // Haunted silhouette appearing intermittently inside antique mirror
        float pulse = smoothstep(0.4, 0.95, sin(uTime * 0.55) * 0.5 + 0.5);
        vec2 center = vec2(0.5, 0.55);
        float head = smoothstep(0.16, 0.08, length((uv - vec2(0.5, 0.68)) * vec2(1.0, 0.85)));
        float torso = smoothstep(0.28, 0.12, length((uv - vec2(0.5, 0.36)) * vec2(0.85, 0.55)));
        float eyes = smoothstep(0.028, 0.008, length(uv - vec2(0.45, 0.69)))
                   + smoothstep(0.028, 0.008, length(uv - vec2(0.55, 0.69)));

        vec3 glass = mix(vec3(0.09, 0.11, 0.14), vec3(0.24, 0.27, 0.32), uv.y);
        float rim = smoothstep(0.0, 0.12, uv.x) * smoothstep(1.0, 0.88, uv.x)
                  * smoothstep(0.0, 0.12, uv.y) * smoothstep(1.0, 0.88, uv.y);
        glass *= rim;

        vec3 shadowCol = vec3(0.02, 0.01, 0.02);
        glass = mix(glass, shadowCol, (head + torso) * 0.55 * pulse);
        glass += vec3(0.85, 0.12, 0.15) * eyes * pulse;

        gl_FragColor = vec4(glass, 0.92);
      }
    `,
  });
}

export function createVolumetricShaftMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color('#7ca3d6') },
      uIntensity: { value: 0.16 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uIntensity;
      varying vec2 vUv;

      void main() {
        float fadeY = smoothstep(0.0, 0.85, vUv.y) * (1.0 - smoothstep(0.85, 1.0, vUv.y));
        float streak = 0.75 + 0.25 * sin(vUv.x * 18.0 + uTime * 0.6);
        float alpha = fadeY * streak * uIntensity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
}
