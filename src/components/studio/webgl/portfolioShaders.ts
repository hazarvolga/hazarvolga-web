export const monolithVertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uVelocity;
  uniform float uHover;
  uniform float uFocus;
  uniform float uPhase;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying float vBend;

  void main() {
    vUv = uv;
    vec3 pos = position;

    // Clamped velocity drives an architectural 3D arc/wave bend
    float vel = clamp(uVelocity, -1.6, 1.6);
    float normX = (uv.x - 0.5) * 2.0;
    float normY = (uv.y - 0.5) * 2.0;

    // Parabolic curvature + traveling ripple on scroll velocity
    float arcBend = (1.0 - normX * normX) * vel * 0.24;
    float waveBend = sin(uv.x * 3.14159 + uTime * 1.4 + uPhase) * vel * 0.08;
    float diagTwist = normX * normY * vel * 0.06;

    // Gentle idle breathing + tactile hover Z-lift
    float breathe = sin(uTime * 0.72 + uPhase + pos.x * 0.45) * 0.022;
    float hoverLift = uHover * (0.26 + 0.05 * (1.0 - dot(vec2(normX, normY), vec2(normX, normY)) * 0.35));
    float focusLift = uFocus * 0.14;

    pos.z += arcBend + waveBend + diagTwist + breathe + hoverLift + focusLift;
    pos.y += sin(uTime * 0.55 + uPhase) * 0.02;

    vBend = abs(vel);

    vec4 worldPosition = modelMatrix * vec4(pos, 1.0);
    vWorldPos = worldPosition.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

export const monolithFragmentShader = /* glsl */ `
  uniform sampler2D uTexture;
  uniform float uHasTexture;
  uniform float uTime;
  uniform float uVelocity;
  uniform float uHover;
  uniform float uFocus;
  uniform float uTone;
  uniform float uImageAspect;
  uniform float uPlaneAspect;
  uniform vec2 uPointer;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying float vBend;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  vec2 coverUv(vec2 uv, float imgAspect, float planeAspect) {
    vec2 centered = uv - 0.5;
    if (imgAspect > planeAspect) {
      centered.x *= planeAspect / max(imgAspect, 0.001);
    } else {
      centered.y *= imgAspect / max(planeAspect, 0.001);
    }
    return centered + 0.5;
  }

  void main() {
    // Sleek museum mat (warm archival paper for light print; obsidian bezel for dark digital)
    float matX = 0.032;
    float matY = 0.044;
    bool inFrame =
      vUv.x >= matX &&
      vUv.x <= (1.0 - matX) &&
      vUv.y >= matY &&
      vUv.y <= (1.0 - matY);

    vec3 paperMat = vec3(0.845, 0.825, 0.785);    // #d7d2c8 warm archival paper
    vec3 obsidianMat = vec3(0.086, 0.090, 0.078); // #161714 deep architectural bezel
    vec3 matColor = mix(obsidianMat, paperMat, uTone);

    vec3 brass = vec3(0.835, 0.678, 0.533);       // #d5ad88
    vec3 titanium = vec3(0.796, 0.835, 0.882);    // #cbd5e1

    vec3 color = matColor;

    if (inFrame) {
      vec2 innerUv = vec2(
        (vUv.x - matX) / (1.0 - 2.0 * matX),
        (vUv.y - matY) / (1.0 - 2.0 * matY)
      );

      // Subtle hover zoom-in inside the frame
      vec2 zoomedUv = (innerUv - 0.5) / (1.0 + uHover * 0.035) + 0.5;
      vec2 texUv = coverUv(zoomedUv, uImageAspect, uPlaneAspect);

      if (uHasTexture > 0.5) {
        // Restrained edge-only RGB dispersion on fast scroll (zero neon)
        float edgeMask = smoothstep(0.28, 0.95, length(innerUv - 0.5) * 1.45);
        float disp = clamp(uVelocity, -1.2, 1.2) * 0.0038 * edgeMask;

        float r = texture2D(uTexture, clamp(texUv + vec2(disp, 0.0), 0.002, 0.998)).r;
        float g = texture2D(uTexture, clamp(texUv, 0.002, 0.998)).g;
        float b = texture2D(uTexture, clamp(texUv - vec2(disp, 0.0), 0.002, 0.998)).b;
        color = vec3(r, g, b);
      } else {
        // Graceful non-flicker loading surface
        float pulse = 0.5 + 0.5 * sin(uTime * 2.0 + innerUv.x * 3.0);
        color = mix(matColor * 0.92, matColor * 1.04, pulse * 0.4);
      }

      // Inner hairline rule around artwork
      float innerBorder =
        step(innerUv.x, 0.004) +
        step(0.996, innerUv.x) +
        step(innerUv.y, 0.006) +
        step(0.994, innerUv.y);
      vec3 innerRuleColor = mix(vec3(0.24, 0.245, 0.22), vec3(0.72, 0.70, 0.65), uTone);
      color = mix(color, innerRuleColor, clamp(innerBorder, 0.0, 1.0) * 0.75);
    }

    // Outer hairline architectural bezel rim
    float outerBorder =
      step(vUv.x, 0.0045) +
      step(0.9955, vUv.x) +
      step(vUv.y, 0.0065) +
      step(0.9935, vUv.y);
    vec3 rimCol = mix(vec3(0.22, 0.22, 0.19), brass, clamp(uFocus * 0.55 + uHover * 0.65, 0.0, 1.0));
    color = mix(color, rimCol, clamp(outerBorder, 0.0, 1.0) * 0.85);

    // Optical focus hierarchy: active monolith is crisp & bright, distant monoliths gently recede
    float focusLum = mix(0.62, 1.03, smoothstep(0.0, 1.0, max(uFocus, uHover * 0.85)));
    float gray = dot(color, vec3(0.299, 0.587, 0.114));
    float desat = mix(0.22, 0.0, smoothstep(0.0, 1.0, max(uFocus, uHover)));
    color = mix(color, vec3(gray), desat) * focusLum;

    // Pointer-reactive warm-brass & titanium specular sheen
    vec2 lightPos = vec2(0.5 + uPointer.x * 0.38, 0.5 - uPointer.y * 0.32);
    float specDist = length(vUv - lightPos);
    float sheen = exp(-specDist * specDist * 5.2) * (0.045 + uHover * 0.095 + uFocus * 0.03);
    vec3 sheenCol = mix(titanium, brass, 0.58);
    color += sheenCol * sheen;

    // Subtle hairline Lidar scanline reveal on hover
    if (uHover > 0.01) {
      float scanY = fract(uTime * 0.42);
      float scanLine = exp(-abs(vUv.y - scanY) * 95.0) * uHover * 0.24;
      color += brass * scanLine;
    }

    // Subtle tactile film grain
    float grain = (hash12(vUv * 512.0 + fract(uTime * 0.1)) - 0.5) * 0.016;
    color += grain;

    gl_FragColor = vec4(color, 1.0);
  }
`;

export const floorVertexShader = /* glsl */ `
  varying vec3 vWorldPos;
  varying float vDist;

  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPosition.xyz;
    vec4 mvPosition = viewMatrix * worldPosition;
    vDist = -mvPosition.z;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

export const floorFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform vec3 uFogColor;
  uniform vec3 uGridColor;
  uniform vec3 uAccentColor;

  varying vec3 vWorldPos;
  varying float vDist;

  float gridLine(vec2 coord, float scale, float width) {
    vec2 scaled = coord * scale;
    vec2 deriv = max(fwidth(scaled), vec2(0.0001));
    vec2 grid = abs(fract(scaled - 0.5) - 0.5) / deriv;
    float line = min(grid.x, grid.y);
    return 1.0 - min(line / width, 1.0);
  }

  void main() {
    float minor = gridLine(vWorldPos.xz, 0.5, 1.05);
    float major = gridLine(vWorldPos.xz, 0.125, 1.35);

    // Subtle moving warm-brass architectural Lidar pulse along Z
    float pulseZ = mod(-uTime * 2.4, 72.0) - 56.0;
    float pulse = exp(-pow((vWorldPos.z - pulseZ) * 0.22, 2.0));

    float mask = max(minor * 0.26, major * 0.65);
    vec3 lineCol = mix(uGridColor, uAccentColor, pulse * 0.62);

    // Distance fade into atmospheric fog
    float distFade = 1.0 - smoothstep(10.0, 34.0, vDist);
    float radialFade = 1.0 - smoothstep(12.0, 30.0, abs(vWorldPos.x));
    float alpha = mask * distFade * radialFade * 0.42;

    vec3 col = mix(uFogColor, lineCol, alpha);
    gl_FragColor = vec4(col, alpha);
  }
`;
