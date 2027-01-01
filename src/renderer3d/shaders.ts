import * as THREE from 'three';

/**
 * Instancing-Ready Animated Volumetric Light Cone Shader!
 * Supports BOTH standard meshes and THREE.InstancedMesh (1 draw call for all streetlamps!).
 * Features: Fresnel edge fade + vertical falloff + animated mist wisps (uTime) + camera-proximity fade.
 */
export function createVolumetricConeMaterial(
  colorHex: number | string,
  opacity = 0.24,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying float vWorldZ;
      void main() {
        vUv = uv;
        vec4 worldPos = vec4(position, 1.0);
        vec3 instNormal = normal;
        #ifdef USE_INSTANCING
          worldPos = instanceMatrix * worldPos;
          instNormal = mat3(instanceMatrix) * instNormal;
        #endif
        vec4 wp = modelMatrix * worldPos;
        vWorldZ = wp.z;
        vec4 mvPos = viewMatrix * wp;
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(mat3(viewMatrix) * mat3(modelMatrix) * instNormal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying float vWorldZ;
      void main() {
        vec3 viewDir = normalize(vViewPos);
        float rim = abs(dot(normalize(vNormalView), viewDir));
        float softEdge = pow(rim, 1.75);
        float verticalFade = smoothstep(0.0, 0.28, vUv.y) * smoothstep(1.0, 0.08, vUv.y);
        // Animated atmospheric mist wisps scrolling subtly inside beam
        float mist = 0.82 + 0.18 * sin(vUv.y * 12.0 - uTime * 1.8 + vWorldZ * 0.22);
        // Fade gracefully when camera flies directly through a cone
        float camFade = smoothstep(1.8, 8.5, length(vViewPos));
        float alpha = softEdge * verticalFade * mist * camFade * uOpacity;
        if (alpha < 0.005) discard;
        gl_FragColor = vec4(uColor * (1.15 + (1.0 - vUv.y) * 0.55), alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

export interface ColorGradingPreset {
  shadowTint: THREE.Color;
  highlightTint: THREE.Color;
  contrast: number;
  saturation: number;
  vignette: number;
  exposureBias: number;
}

export function getColorGradingPreset(themeId: 'pagi' | 'senja' | 'malam'): ColorGradingPreset {
  if (themeId === 'pagi') {
    return {
      shadowTint: new THREE.Color(0.94, 0.99, 1.04),
      highlightTint: new THREE.Color(1.04, 1.02, 0.96),
      contrast: 1.06,
      saturation: 1.16,
      vignette: 0.18,
      exposureBias: 0.02,
    };
  }
  if (themeId === 'senja') {
    // Golden Hour Orange-Teal split-tone
    return {
      shadowTint: new THREE.Color(0.88, 0.96, 1.08),
      highlightTint: new THREE.Color(1.12, 0.99, 0.86),
      contrast: 1.1,
      saturation: 1.22,
      vignette: 0.28,
      exposureBias: 0.0,
    };
  }
  // Cyber-Heritage Neon Noir
  return {
    shadowTint: new THREE.Color(0.86, 0.9, 1.1),
    highlightTint: new THREE.Color(1.08, 0.98, 1.06),
    contrast: 1.14,
    saturation: 1.26,
    vignette: 0.36,
    exposureBias: 0.02,
  };
}

/**
 * Combined 1-Pass ShaderPass:
 * - Selective Center-Masked Radial Motion Blur (keeps hero bike razor sharp!)
 * - Cinematic Split-Tone Color Grading (shadow/highlight tint, S-curve contrast, saturation, vignette)
 */
export function createColorGradingBlurShader(themeId: 'pagi' | 'senja' | 'malam') {
  const preset = getColorGradingPreset(themeId);
  return {
    uniforms: {
      tDiffuse: { value: null as THREE.Texture | null },
      uIntensity: { value: 0.0 },
      uCenter: { value: new THREE.Vector2(0.5, 0.38) },
      uChroma: { value: 0.0 },
      uShadowTint: { value: preset.shadowTint },
      uHighlightTint: { value: preset.highlightTint },
      uContrast: { value: preset.contrast },
      uSaturation: { value: preset.saturation },
      uVignette: { value: preset.vignette },
      uExposureBias: { value: preset.exposureBias },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse;
      uniform float uIntensity;
      uniform vec2 uCenter;
      uniform float uChroma;
      uniform vec3 uShadowTint;
      uniform vec3 uHighlightTint;
      uniform float uContrast;
      uniform float uSaturation;
      uniform float uVignette;
      uniform float uExposureBias;
      varying vec2 vUv;

      void main() {
        vec2 delta = vUv - uCenter;
        vec2 oval = vec2(delta.x * 0.9, delta.y * 1.15);
        float dist = length(oval);
        float mask = smoothstep(0.18, 0.56, dist);

        vec3 col;
        if (uIntensity < 0.004) {
          col = texture2D(tDiffuse, vUv).rgb;
        } else {
          float blurAmt = mask * uIntensity * 0.04;
          col = vec3(0.0);
          const int SAMPLES = 8;
          for (int i = 0; i < SAMPLES; i++) {
            float fi = float(i) / float(SAMPLES - 1);
            vec2 sampleUv = vUv - delta * (fi * blurAmt);
            col += texture2D(tDiffuse, clamp(sampleUv, 0.001, 0.999)).rgb;
          }
          col /= float(SAMPLES);

          if (uChroma > 0.001 && mask > 0.1) {
            vec2 caOffset = delta * mask * uChroma * 0.009;
            float r = texture2D(tDiffuse, clamp(vUv + caOffset, 0.001, 0.999)).r;
            float b = texture2D(tDiffuse, clamp(vUv - caOffset, 0.001, 0.999)).b;
            col.r = mix(col.r, r, 0.45);
            col.b = mix(col.b, b, 0.45);
          }
        }

        // Split-tone color grading (in linear HDR space before OutputPass tone mapping)
        float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
        vec3 gradedTint = mix(uShadowTint, uHighlightTint, smoothstep(0.05, 0.85, lum));
        col *= gradedTint;
        col *= exp2(uExposureBias);

        // Mild filmic contrast curve around mid-grey
        col = max(vec3(0.0), (col - 0.18) * uContrast + 0.18);

        // Saturation vibrance boost
        float l2 = dot(col, vec3(0.2126, 0.7152, 0.0722));
        col = max(vec3(0.0), mix(vec3(l2), col, uSaturation));

        // Subtle cinematic vignette
        float vig = 1.0 - smoothstep(0.38, 1.05, length((vUv - 0.5) * vec2(1.25, 1.15))) * uVignette;
        col *= vig;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  };
}

export interface WetAsphaltUniforms {
  uPlanarReflection: { value: THREE.Texture | null };
  uReflectionStrength: { value: number };
  uViewportSize: { value: THREE.Vector2 };
}

/**
 * Patches a 100% OPAQUE MeshStandardMaterial so wet puddles (low roughnessFactor)
 * reflect the real-time PlanarMirrorRenderer texture without ANY transparency sorting bugs
 * or floating mirror rectangles leaking onto sidewalks/grass!
 */
export function patchWetAsphaltWithPlanarReflection(
  material: THREE.MeshStandardMaterial,
  reflectionTex: THREE.Texture,
  strength: number,
): WetAsphaltUniforms {
  const uniforms: WetAsphaltUniforms = {
    uPlanarReflection: { value: reflectionTex },
    uReflectionStrength: { value: strength },
    uViewportSize: { value: new THREE.Vector2(1280, 720) },
  };

  material.onBeforeCompile = (shader) => {
    shader.uniforms['uPlanarReflection'] = uniforms.uPlanarReflection;
    shader.uniforms['uReflectionStrength'] = uniforms.uReflectionStrength;
    shader.uniforms['uViewportSize'] = uniforms.uViewportSize;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      /* glsl */ `
      #include <common>
      uniform sampler2D uPlanarReflection;
      uniform float uReflectionStrength;
      uniform vec2 uViewportSize;
      `,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      /* glsl */ `
      if (uReflectionStrength > 0.005) {
        vec2 refUv = vec2(gl_FragCoord.x / max(1.0, uViewportSize.x), 1.0 - gl_FragCoord.y / max(1.0, uViewportSize.y));
        // Subtle puddle ripple from perturbed surface normal
        vec2 ripple = normal.xz * 0.012;
        vec3 reflCol = texture2D(uPlanarReflection, clamp(refUv + ripple, 0.002, 0.998)).rgb;
        // Reflect strongly only where roughnessMap marks wet puddles (low roughness!)
        float wetness = clamp(1.0 - smoothstep(0.14, 0.68, roughnessFactor), 0.0, 1.0);
        float fresnel = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 2.2);
        float mixAmt = wetness * (0.25 + 0.75 * fresnel) * uReflectionStrength;
        outgoingLight = mix(outgoingLight, reflCol, clamp(mixAmt, 0.0, 0.72));
      }
      #include <opaque_fragment>
      `,
    );
  };
  material.needsUpdate = true;
  return uniforms;
}
